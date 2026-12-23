import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'parse5';
import { matchesCommand } from '../src/data/command-search.mjs';

const root = process.argv[2] || 'dist';
const read = file => readFileSync(file, 'utf8');
const coverage = JSON.parse(read('scripts/reference-coverage.json'));
const sidebar = JSON.parse(read('src/sidebar.json')).flatMap(item => item.items ?? [item]);
const routes = sidebar.map(({ slug }) => slug ? '/' + slug + '/' : '/');
const base = new URL(process.env.SITE_URL || process.env.URL || 'http://127.0.0.1:4323');
// Preserve the public protocols and controls while leaving internal test commands out.
const excludedCommands = [
  // Player examples use the four-digit serial suffix and the singular component report.
  /\/\d{5,}\s+(?:menu|grabchat|relay|go-rogue)\b/i,
  /[!|]components\s+fluids\b/i,
  /[!|](?:help|interference|fluids|hvac\s+set\s+temp|hive\s+enabled|setting\s+prsxyz|power\s+(?:on|off))\b/i,
  /[!|](?:components?\s+(?:insert|remove)|(?:components?|reservoirs?)\s+fluids\s+adjust)\b/i,
  /[!|]charger?\s+(?!release\b)\S+|[!|]charge\s+release\b/i,
];
const errors = new Set();
const check = (ok, message) => { if (!ok) errors.add(message); };
const attr = (node, name) => node?.attrs?.find(a => a.name === name)?.value;
const cls = (node, name) => attr(node, 'class')?.split(' ').includes(name);
const text = node => node?.value ?? (node?.childNodes ?? []).map(text).join('');
function* tree(node) {
  if (!node) return;
  yield node;
  for (const child of node.childNodes ?? []) yield* tree(child);
}
const select = (node, tag) => Array.from(tree(node)).filter(el => el.tagName === tag);
const byClass = (nodes, name) => nodes.find(el => cls(el, name));
const internal = href => new URL(href, base).origin === base.origin;
const files = readdirSync(root, { recursive: true }).filter(file => file.endsWith('.html'));
const pages = new Map();
const incoming = new Set();
let links = 0, fragments = 0, copies = 0, samples = 0, illustrations = 0, syntaxCount = 0;
const json = [];
const widgetSource = read('ext_docs/developers/widget-api.md');
const eventsStart = widgetSource.indexOf('## Values and snapshots');
const functionsStart = widgetSource.indexOf('## Host functions');
assert.ok(eventsStart > 0 && functionsStart > eventsStart, 'Check widget reference structure');
const widgetTables = new Map([
  ['/development-docs/widget-api/', widgetSource.slice(0, eventsStart) + widgetSource.slice(functionsStart)],
  ['/development-docs/widget-events/', widgetSource.slice(eventsStart, functionsStart)],
]);
let widgetValues = 0;

for (const file of files) {
  const route = '/' + file.replace(/(^|\/)index\.html$/, '$1');
  const html = read(join(root, file));
  const nodes = Array.from(tree(parse(html)));
  const ids = new Map();
  for (const node of nodes) {
    const id = attr(node, 'id');
    if (!id) continue;
    check(!ids.has(id), route + ' duplicate #' + id);
    ids.set(id, node);
  }
  const body = byClass(nodes, 'sl-markdown-content');
  check(!pages.has(route), 'Duplicate route ' + route);
  pages.set(route, { nodes, ids, html, body });
}
assert.equal(new Set(routes).size, routes.length, 'A sidebar page was listed twice');
assert.deepEqual([...pages.keys()].filter(path => !['/404.html', '/command-reference.html', '/development/release-notes/'].includes(path)).sort(),
  routes.slice().sort(), 'Built pages differ from the sidebar');
for (const [route, { nodes, ids, body, html }] of pages) {
  for (const node of nodes) {
    const href = attr(node, 'href') ?? attr(node, 'src');
    if (!href) continue;
    const url = new URL(href, new URL(route, base));
    if (!internal(url)) continue;
    links++;
    const path = decodeURIComponent(url.pathname);
    const dest = pages.get(path) ?? pages.get(path + '/');
    check(dest || statSync(join(root, path), { throwIfNoEntry: false })?.isFile(), route + ' missing ' + href);
    if (dest && url.hash) {
      fragments++;
      check(dest.ids.has(decodeURIComponent(url.hash.slice(1))), route + ' broken ' + href);
    }
  }
  if (!routes.includes(route)) continue;
  check(nodes.filter(el => el.tagName === 'h1').length === 1, route + ' needs one title');
  check(Boolean(body), route + ' missing article body');
  const menu = select(byClass(nodes, 'sidebar-content'), 'a').filter(a => internal(attr(a, 'href')));
  const destinations = menu.map(a => attr(a, 'href')).filter(link => routes.includes(link));
  check(destinations.join() === routes.join(), route + ' sidebar order or links');
  check(menu.filter(a => attr(a, 'aria-current') === 'page').map(a => attr(a, 'href')).join() === route,
    route + ' missing current sidebar item');
  const idx = routes.indexOf(route);
  for (const [rel, expected] of [['prev', routes[idx - 1]], ['next', routes[idx + 1]]]) {
    const links = nodes.filter(el => el.tagName === 'a' && attr(el, 'rel') === rel);
    check(links.length === Number(!!expected) && attr(links[0], 'href') === expected, route + ' wrong ' + rel);
  }
  for (const a of select(body, 'a')) {
    const url = new URL(attr(a, 'href'), new URL(route, base));
    if (internal(url) && url.pathname !== route) incoming.add(url.pathname);
  }
  let level = 1;
  for (const el of tree(body)) {
    if (!/^h[2-6]$/.test(el.tagName)) continue;
    const next = Number(el.tagName[1]);
    check(next <= level + 1, route + ' skipped heading at ' + attr(el, 'id'));
    level = next;
  }
  // Keep separate elements apart, e.g. the last word of a command and the first word of its description.
  const articleText = Array.from(tree(body)).filter(node => node.nodeName === '#text').map(node => node.value).join(' ');
  check(!excludedCommands.some(pattern => pattern.test(articleText)),
    route + ' contains an excluded command. Check the user-facing command list.');
  if (route === '/overview/what-is-kor/') {
    check(!/log retention|server logs|wipes? logs|logs? after (five|5) days/i.test(articleText),
      'Keep the public introduction focused on user controls and avoid log retention claims');
  }
  if (route === '/getting-started/rlv-ownership-functions/') {
    const warning = articleText.indexOf('Permanent grants Owner access');
    check(warning >= 0 && warning < articleText.indexOf('When a prompt appears'),
      'Describe the privileges of Permanent access before the prompt options');
    check(articleText.includes('active Owner grant') && articleText.includes('Doll Key') &&
      articleText.includes('Pose → Stop'), 'Distinguish a teleport tether from a Nexus holder control');
    check(articleText.includes('removes that grant too') && articleText.includes('Revoke'),
      'Verify the Master release and immediate revocation instructions');
  }
  if (route === '/kor-controllers/nexus-key/') {
    check(ids.has('start-or-stop-a-pose') && articleText.includes('Doll Key') &&
      articleText.includes('Stop') && articleText.includes('Back'), 'Keep Nexus pose controls searchable by both names');
  }
  if (route === '/getting-started/menu-structure/manage/rlv-relay/') {
    check(!articleText.includes('ends temporary approvals') && articleText.includes('active relay rules') &&
      articleText.includes('Permissions'), 'Keep relay recovery focused on active rules and checking permissions');
  }
  check(!/\/\d{5,}\s+(?:menu|grabchat)\b/i.test(articleText), route + ' should use the serial suffix for recovery');
  const images = select(body, 'img');
  for (const img of images) check(attr(img, 'alt')?.trim(), route + ' missing alt for ' + attr(img, 'src'));
  illustrations += images.length;
  for (const source of coverage.images[route] ?? []) {
    check(images.some(img => attr(img, 'src') === source), route + ' missing illustration ' + source);
  }
  const blocks = select(body, 'pre');
  const payloads = select(body, 'button').map(button => attr(button, 'data-code')).filter(v => v != null);
  check(blocks.length === payloads.length, route + ' missing copy button');
  for (const [i, block] of blocks.entries()) {
    const content = Array.from(tree(block)).filter(n => cls(n, 'ec-line'))
      .map(line => text(line) === '\n' ? '' : text(line)).join('\n');
    const copied = payloads[i]?.replaceAll('\x7f', '\n');
    check(!!content && copied === content, route + ' copy text differs in block ' + (i + 1));
    copies++;
    if (attr(block, 'data-language') === 'json') {
      const sample = JSON.parse(content);
      json.push(sample);
      if (typeof sample.data === 'string') JSON.parse(sample.data);
      samples++;
    }
  }
  if (widgetTables.has(route)) {
    // Keep signatures, property names and examples intact, including PHP union types.
    const cells = new Set(select(body, 'td').flatMap(td => select(td, 'code').map(text)));
    for (const row of widgetTables.get(route).split('\n').filter(line => line.startsWith('| '))) {
      for (const match of row.matchAll(/\x60([^\x60]+)\x60/g)) {
        const value = match[1].replaceAll('\\|', '|');
        check(cells.has(value), route + ' missing widget table value ' + value);
        widgetValues++;
      }
    }
  }
  check(!/KOR64/i.test(html), route + ' contains the obsolete KOR module label');
  if (['/', '/kor-controllers/overview/', '/kor-controllers/byoc/', '/getting-started/ready-to-begin/',
    '/development-docs/current-progress/', '/overview/faq/', '/overview/our-features/',
    '/general-information/controllers-and-power/'].includes(route)) {
    check(/BYOC controllers\s+stop working after\s+December 21, 2026/.test(articleText),
      route + ' must show the BYOC service pause and cutoff');
  }
  if (['/kor-controllers/cassette-tape-module/', '/general-information/controllers-and-power/'].includes(route)) {
    check(/Play\s*.{0,20}boots an offline unit/is.test(articleText) && /Eject.{0,50}drops the cassette/is.test(articleText),
      route + ' must describe CTM boot and ejection behavior');
  }
  if (['/getting-started/ready-to-begin/', '/kor-controllers/overview/', '/kor-controllers/trailblazer/'].includes(route)) {
    check(text(body).includes('Spine') && text(body).includes('Chest') && text(body).includes('RC-2'),
      route + ' must distinguish current controller fit from external battery placement');
  }
  if (['/getting-started/ready-to-begin/', '/overview/what-is-kor/', '/general-information/kor-hud/',
    '/secondary-systems-optional/kor-overhead/'].includes(route)) {
    check(['Every KOR controller purchase includes', 'HUD', 'Overhead Titler', 'Wearing the titler is optional.']
      .every(phrase => text(body).includes(phrase)), route + ' must identify both included attachments');
  }
  if (['/getting-started/ready-to-begin/', '/general-information/updating-the-system/',
    '/general-information/kor-hud/', '/secondary-systems-optional/kor-overhead/'].includes(route)) {
    check(text(body).includes('26.02.14 or later') && text(body).includes('automatically requests a replacement'),
      route + ' must include the minimum attachment version and replacement request');
  }
  if (['/overview/need-help/', '/overview/faq/', '/general-information/updating-the-system/',
    '/getting-started/command-reference/', '/getting-started/ready-to-begin/'].includes(route)) {
    check(text(body).includes('KOR Main Store in the Koishuma region') && !html.includes('/Sailzane/'),
      route + ' must point controller updates to the current store');
  }
  if (route === '/overview/need-help/') {
    const support = select(body, 'a').map(a => attr(a, 'href'));
    const discord = support.indexOf('https://discord.gg/ReCV36N8h8');
    check(discord >= 0 && support.indexOf('https://my.secondlife.com/darx.snowpaw') > discord
      && text(body).includes('Start with KOR Discord Help'), 'Keep Discord Help first, followed by the in-world contact');
  }
  if (['/getting-started/ready-to-begin/', '/general-information/controllers-and-power/'].includes(route)) {
    check(text(body).includes('Use 10% only if your kit specifies legacy recovery.'),
      route + ' must limit legacy HERO recovery to kits with those instructions');
  }
  if (route === '/getting-started/menu-structure/follow/') {
    check(['15 m', '20 m', 'Refresh Sensory', '!unfollow', 'Follow → Unfollow', 'Stop following']
      .every(phrase => text(body).includes(phrase)), 'Keep both Follow ranges and the in-world stop check');
  }
  if (route === '/secondary-systems-optional/kor-display-case/') {
    check(['[SAVE]', 'same KOR profile', 'same animation UUID', 'K_Content'].every(phrase => text(body).includes(phrase)),
      'Explain what a Hex1 pose adjustment needs to follow the wearer');
  }
  if (route === '/secondary-systems-optional/hero-combat-system/') {
    check(['Recovery at 20% integrity', 'Legacy recovery at 10% integrity', 'Only for kits whose instructions specify 10% recovery.', 'Boot minimum', 'Repairing!']
      .every(phrase => text(body).includes(phrase)), 'Distinguish current and legacy HERO recovery');
    const rows = select(body, 'tr').map(tr => select(tr, 'td').map(text));
    for (const [original, estimate] of [['436','5.45'], ['412','5.15'], ['400','5.00'], ['388','4.85']]) {
      check(rows.some(row => row[2] === original && row[3] === estimate), 'HERO diagram total ' + original + ' needs its pre-shield estimate');
    }
  }
  if (route === '/general-information/profiles-cold-swapping/') {
    check(['same controller', 'Every separate controller copy needs manual setup', '!generate profile Echo',
      'without booting', 'system.main', 'Description'].every(phrase => text(body).includes(phrase))
      && ids.has('manual-setup-for-older-copies'), 'Distinguish Activate from setting up a separate copy before boot');
  }
  if (route === '/general-information/model-numbers-serials/') {
    check(text(body).includes('0000, 0001, 0002 and 5526 are reserved'), 'Keep all four reserved serial suffixes');
  }
  if (route === '/kor-controllers/byoc/') {
    const steps = byClass(Array.from(tree(body)), 'sl-steps');
    const items = steps?.childNodes.filter(n => n.tagName === 'li') ?? [];
    const token = attr(select(items[4], 'button').find(b => attr(b, 'data-code')), 'data-code');
    check(ids.has('encrypted-date-stamp') && ids.has('service-pause') && text(body).includes('Keep your build intact'),
      'Keep the BYOC pause and direct date stamp link available');
    check(items.length === 6 && text(items[4]).includes('system.main') && text(items[4]).includes('Description')
      && token?.endsWith('=') && createHash('sha256').update(token).digest('hex') === coverage.stampSHA256,
      'Check the exact BYOC stamp and step 5 instructions');
  }
  if (route === '/kor-controllers/echo/' || route === '/kor-controllers/prisma/') {
    const preset = route.endsWith('/echo/') ? 'one day (24 hours)' : 'three days (72 hours)';
    check(text(body).includes(preset) && /actual runtime depends/i.test(text(body)),
      route + ' must distinguish factory capacity from actual runtime');
  }
  if (route === '/kor-controllers/helix/') {
    check(text(body).includes('within 5 m') && text(body).includes('100 °C') && text(body).includes('10 seconds'),
      'Keep the shipped Helix vent radius and ambient report together');
  }
  if (['/general-information/kor-hud/', '/general-information/kor-hud/user-interface/',
    '/overview/faq/', '/getting-started/ready-to-begin/'].includes(route)) {
    check(articleText.includes('only inside Second Life through') && !articleText.includes('browser choice'),
      route + ' must explain that the dashboard is HUD only');
  }
  if (['/kor-controllers/wau-flower/', '/kor-controllers/overview/', '/getting-started/ready-to-begin/',
    '/general-information/controllers-and-power/'].includes(route)) {
    check(/WAU Flower.{0,80}existing owners only/is.test(text(body)),
      route + ' must explain limited WAU Flower availability');
  }
  if (['/kor-controllers/rk1/', '/kor-controllers/overview/', '/getting-started/ready-to-begin/',
    '/general-information/controllers-and-power/'].includes(route)) {
    check(/RK1.{0,50}retired/is.test(text(body)), route + ' must label the RK1 as retired');
  }
  if (route === '/development-docs/current-progress/') {
    for (const [guide, expected] of [
      ['/development-docs/thermal-system/', 'Released'],
      ['/development-docs/fluid-processing/', 'Released'],
      ['/secondary-systems-optional/arousal-system/', 'Released'],
      ['/secondary-systems-optional/synthetic-womb/', 'Released'],
      ['/general-information/widgets/', 'Unreleased'],
      ['/general-information/controller-history/', 'Released'],
      ['/general-information/kor-hud/user-interface/', 'HUD only'],
      ['/kor-controllers/wau-flower/', 'Limited distribution'],
      ['/kor-controllers/rk1/', 'Retired'],
      ['/kor-controllers/byoc/', 'Service pause'],
      ['/kor-controllers/trailblazer/', 'Current'],
      ['/kor-controllers/trailblazer/#legacy-beta-and-rc-1', 'Legacy'],
      ['/getting-started/menu-structure/devices/#managed-attachments', 'Unreleased'],
    ]) {
      const row = select(body, 'tr').find(tr => attr(select(tr, 'a')[0], 'href') === guide);
      check(row && text(select(row, 'td')[1]).trim() === expected, 'Check feature status for ' + guide);
    }
  }
  if (/^\/(?:general-information|development-docs)\/(?:thermal-system|fluid-processing)\/$/.test(route)) {
    check(/\breleased\b/i.test(articleText) && !/\b(unreleased|work in progress)\b/i.test(articleText),
      route + ' should describe released functionality and its enablement requirements');
  }
  if (['/general-information/widgets/', '/development-docs/widget-api/', '/development-docs/widget-events/',
    '/development-docs/example-scripts/'].includes(route)) {
    check(articleText.includes('Unreleased · Limited testing') && !articleText.includes('Anyone who installs it.'),
      route + ' must distinguish widget test access from a published revision');
  }
  if (route === '/general-information/services/') {
    const services = select(body, 'tr').map(text);
    check(services.some(row => row.includes('WidgetService') && row.includes('Unreleased') && row.includes('testers')) &&
      services.some(row => row.includes('AttachmentService') && row.includes('catalog') && row.includes('unreleased')),
      'Keep service notices separate from access to widgets and the attachment catalog');
    const controls = select(body, 'table').find(table => text(table).includes('HvacService'));
    check(controls && select(controls, 'th').map(text).join('|') === 'Service or feature|Browser|Second Life',
      'Keep both the HUD and in-world controls labeled in the services table');
  }
  if (route === '/development-docs/kor-api/') {
    check(articleText.includes('same-prim command interface') &&
      select(body, 'tr').some(row => ['-757982', '-757981', 'positive 757982']
        .every(value => text(row).includes(value))) &&
      payloads.some(code => code.includes('llMessageLinked(LINK_THIS, 1001, "boot", NULL_KEY);') &&
        code.includes('if (num == 1000)') && code.includes('llOwnerSay("KOR Event: " + str);')),
      'Document supported same-prim commands and events alongside the distinct Kori helper numbers');
  }
  if (route === '/development-docs/example-scripts/') {
    const button = payloads.find(code => code.includes('kor delegate '));
    check(articleText.includes('Historical examples only') &&
      button?.includes('LINK_ROOT') && button.includes(' authorize shutdown') &&
      button.includes(' + " shutdown"') && !/ll(?:MessageLinked|Whisper)\s*\(/.test(button),
      'Keep both historical shutdown routes as display-only examples');
    const example = read('src/examples/KOR.read.lsl').trimEnd();
    const link = select(body, 'a').find(a => attr(a, 'download') === 'KOR.read.lsl');
    check(link && read(join(root, attr(link, 'href'))).trimEnd() === example &&
      payloads.some(code => code.replaceAll('\x7f', '\n') === example), 'LSL download, source and example must match');
  }
  if (route === '/getting-started/menu-structure/devices/') {
    const preview = select(body, 'details').find(el => text(el).includes('!menu attach'));
    check(text(body).includes('Catalog unreleased') && preview && select(preview, 'li').length >= 4,
      'Show the catalog status and keep the management steps in the preview');
  }
  if (route === '/getting-started/command-reference/') {
    const syntax = select(body, 'code').filter(el => attr(el, 'data-syntax'));
    const keys = syntax.map(code => attr(code, 'data-syntax'));
    syntaxCount = keys.length;
    check(new Set(keys).size === keys.length, 'Repeated command syntax');
    for (const [id, group] of [
      ['restart', 'system-commands'], ['whisper', 'communication'],
      ['name-resize', 'power--hardware'], ['size', 'power--hardware'],
    ]) {
      const section = ids.get(group)?.parentNode;
      check(select(section, 'div').includes(ids.get(id)), '#' + id + ' must appear under #' + group);
    }
    check(select(ids.get('whisper'), 'span').includes(ids.get('whisper-legacy')), 'Keep the previous whisper bookmark');
    check(select(ids.get('name-resize'), 'span').includes(ids.get('older-spellings')), 'Keep the previous resize bookmark');
    check(!keys.includes('!<name> size') && select(ids.get('size'), 'span').some(n => text(n) === 'Helix only'),
      'The size command is specific to Helix');
    const movementRows = select(ids.get('navigation--movement')?.parentNode, 'div');
    for (const id of coverage.travelAndMovement) {
      const row = ids.get(id);
      check(movementRows.includes(row), '#' + id + ' must appear under Travel and movement');
    }
    for (const id of [...coverage.travelAndMovement, 'jolt', 'jolt-uuid', 'zap']) {
      const row = ids.get(id);
      check(row && !select(row, 'span').some(tag => text(tag) === 'Check version'),
        'Confirmed command #' + id + ' must be listed without a version warning');
    }
    check(text(ids.get('helix-vent')).includes('5 m') && !/\b5\s*m\b/.test(text(ids.get('jolt'))),
      'The 5 m radius applies to Helix venting only');
    check(text(ids.get('jolt')).includes('0.25%') && text(ids.get('jolt-uuid')).includes('avatar UUID'),
      'Jolt must distinguish the default broadcast from direct charging by avatar UUID');
    const widgetRows = Object.keys(coverage.commands).filter(id => id === 'weathercheck' || id.startsWith('widget-'));
    for (const id of ['menu-attach', 'attach', 'clear', ...widgetRows]) {
      check(select(ids.get(id), 'span').some(tag => /unreleased/i.test(text(tag))),
        'Keep the unreleased status on #' + id);
    }
    check(!keys.includes('!detach') && select(ids.get('attach'), 'span').includes(ids.get('detach')),
      'Keep the detach bookmark on the catalog warning without advertising standalone !detach');
    check(!select(ids.get('spark'), 'span').some(tag => cls(tag, 'tag')),
      'Keep !spark active without a fixed model label');
    const help = ids.get('try-a-command');
    check(help?.tagName === 'details' && text(help).includes('/1234 grabchat') &&
      text(help).includes('!menu') && !select(help, 'kor-command-list').length,
      'Keep chat and serial help available without hiding the command list');
    check(text(ids.get('go-rogue')).includes('Owner grant') && text(ids.get('go-rogue')).includes('former Master'),
      'Explain the separate Owner grant on the Master release entry');
    const chargerForms = keys.filter(key => /^!charger?\b/.test(key));
    check(chargerForms.length === 1 && chargerForms[0] === '!charger release' &&
      select(ids.get('charger-release'), 'span').includes(ids.get('charger-command')),
      'Only list the RLV charger failsafe and preserve the previous station bookmark');
    const transferForms = id => select(ids.get(id), 'code').map(text);
    const zap = transferForms('zap');
    const jolt = [...transferForms('jolt'), ...transferForms('jolt-uuid')];
    check(zap.length === jolt.length && jolt.every(form => zap.includes(form.replace('!jolt', '!zap'))),
      'Keep all broadcast and targeted spellings of !zap aligned with !jolt');
    for (const [key, forms] of Object.entries(coverage.commands)) {
      const row = ids.get(key);
      const displayed = select(row, 'code').map(text);
      check(cls(row, 'command') && select(row, 'dd').some(n => text(n).trim().length > 15), 'No explanation for ' + key);
      for (const form of forms) {
        check(displayed.includes(form), 'Missing ' + form + ' at #' + key);
        check(matchesCommand(form, displayed, ''), 'Filter cannot find ' + form);
        if (form.startsWith('!')) check(matchesCommand('|' + form.slice(1), displayed, ''), 'Bar prefix failed for ' + form);
      }
    }
    for (const code of syntax) {
      const value = attr(code, 'data-syntax');
      check(text(code) === value, 'Displayed command does not match copy text for ' + value);
      const buttons = select(code.parentNode, 'button');
      check(buttons.length === 1 && attr(buttons[0], 'aria-label') === 'Copy ' + value,
        'Unexpected copy control for ' + value);
    }
    // New commands can first appear in a model, recovery or widget guide.
    const playerFiles = readdirSync('ext_docs/players').filter(name => name.endsWith('.md')).map(name => 'players/' + name);
    for (const name of [...playerFiles, 'developers/light-bus.md', 'developers/devices-and-attachments.md',
      'developers/integrity-and-acs.md', 'developers/widgets.md']) {
      for (const match of read('ext_docs/' + name).matchAll(/\x60((?:[!|.]|\/\d{4} )[a-z][^\x60\n]*)\x60/gi)) {
        const input = match[1].replace(/^!menu …$/, '!menu');
        if (name === 'developers/integrity-and-acs.md' && /^!interference\b/.test(input)) continue;
        // The shared guide can name the shorter alias. The public failsafe uses !charger release only.
        if (name === 'players/command-line-tooling.md' && input === '!charge release') continue;
        // The shared guide mentions offline removal as a warning, not a supported shortcut.
        if (name === 'players/devices-and-attachments.md' && input === '!detach') continue;
        check(matchesCommand(input, keys, ''), name + ' command missing from reference ' + input);
      }
    }
    const old = Array.from(tree(parse(read('archive/command-reference.html'))));
    for (const heading of old.filter(n => /^h[1-6]$/.test(n.tagName) && attr(n, 'id'))) {
      check(ids.has(attr(heading, 'id')), 'Missing standalone command bookmark ' + attr(heading, 'id'));
    }
  }
  check(html.includes('data-pagefind-body') === (route !== '/development-docs/release-notes/'), route + ' indexing flag');
}
for (const [route, anchors] of Object.entries(coverage.bookmarks)) {
  check(pages.has(route), 'Missing original route ' + route);
  for (const id of anchors) check(pages.get(route)?.ids.has(id), 'Missing bookmark ' + route + '#' + id);
}
for (const route of routes) check(incoming.has(route), 'No body link to ' + route);
check(pages.get('/404.html')?.html.includes('Page not found') && pages.get('/404.html')?.html.includes('noindex'), 'Custom 404 page missing');
check(pages.get('/command-reference.html')?.html.includes('location.hash'), 'Old command URL must preserve the bookmark');
check(pages.get('/development/release-notes/')?.html.includes('/development-docs/release-notes/'), 'Release alias missing');

// Model delivery of the documented three-part message. Transport order is not guaranteed.
const parts = json.find(item => Array.isArray(item) && item[0]?.handle === 'palette-02');
const slots = new Map();
for (const part of [parts[2], parts[0], parts[0], parts[1]]) {
  assert.equal(part.size, 3);
  assert.equal(part.status, part.part < part.size ? 206 : 200);
  assert.ok(Buffer.from(part.data).toString('base64').length <= 48);
  slots.set(part.part, part.data);
  if (part.part !== 2) assert.ok(slots.size < part.size);
}
const assembled = JSON.parse([1, 2, 3].map(i => slots.get(i)).join(''));
assert.deepEqual(assembled, json.find(item => item.colors && item.identify), 'Check Kori multipart data');
const map = join(root, 'sitemap-0.xml');
if (statSync(map, { throwIfNoEntry: false })) {
  const locs = Array.from(read(map).matchAll(/<loc>(.*?)<\/loc>/g), m => new URL(m[1]).pathname);
  assert.deepEqual(locs.sort(), routes.slice().sort(), 'Sitemap does not match the documentation');
}
if (errors.size) throw Error([...errors].join('\n'));
console.log('Verified ' + routes.length + ' articles and ' + files.length + ' HTML files, ' + links + ' internal references, ' +
  fragments + ' fragments, ' + Object.values(coverage.bookmarks).flat().length + ' previous targets, ' + illustrations +
  ' image placements, ' + syntaxCount + ' command forms, ' + widgetValues + ' widget table values, ' + copies + ' copy blocks and ' + samples + ' JSON examples.');
