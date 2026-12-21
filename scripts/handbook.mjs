import { createMarkdownProcessor, parseFrontmatter } from '@astrojs/markdown-remark';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { formatGuide } from './guide-layout.mjs';

// Keep existing Starlight URLs even when the upstream guide has a different name.
const routes = {
  README: '',
  'getting-started': 'getting-started/ready-to-begin',
  dashboard: 'general-information/kor-hud/user-interface',
  'account-and-profiles': 'general-information/profiles-cold-swapping',
  'command-line-tooling': 'getting-started/command-reference',
  'access-and-follow': 'getting-started/rlv-ownership-functions',
  'rlv-and-relay': 'getting-started/menu-structure/manage/rlv-relay',
  systems: 'getting-started/menu-structure/subsystems',
  tesseracts: 'general-information/tesseracts',
  'controllers-and-power': 'general-information/controllers-and-power',
  'thermal-system': 'general-information/thermal-system',
  'fluid-processing': 'general-information/fluid-processing',
  environment: 'general-information/environment',
  'integrity-and-acs': 'secondary-systems-optional/hero-combat-system',
  'controller-history': 'general-information/controller-history',
  'devices-and-attachments': 'getting-started/menu-structure/devices',
  'light-bus': 'general-information/light-bus',
  services: 'general-information/services',
  widgets: 'general-information/widgets',
  'help-and-support': 'overview/need-help',
  glossary: 'general-information/glossary',
};

const source = 'ext_docs/players';
const files = readdirSync(source).filter((name) => name.endsWith('.md'));
assert.deepEqual(files.sort(), Object.keys(routes).map((name) => name + '.md').sort(),
  'Update the handbook routes and sidebar when adding or retiring a player guide.');

for (const filename of readdirSync('scripts/supplements').filter(name => name.endsWith('.mdx'))) {
  const name = filename.slice(0, -4);
  assert.ok(Object.hasOwn(routes, name), `Orphaned guide supplement: ${filename}`);
  assert.notEqual(name, 'command-line-tooling', 'Use scripts/command-reference.mdx for the command guide.');
}

const sidebar = JSON.parse(readFileSync('src/sidebar.json', 'utf8'));
const slugs = sidebar.flatMap((entry) => entry.items ?? [entry]).map((entry) => entry.slug);
for (const slug of Object.values(routes)) {
  assert.equal(slugs.filter((item) => item === slug).length, 1, `Check sidebar entry for /${slug}`);
}

function guideUrl(filename) {
  const [file, anchor] = filename.split('#');
  const target = file.replace(/\.md$/, '');
  assert.ok(Object.hasOwn(routes, target), `Unknown player guide ${filename}`);
  return (routes[target] ? `/${routes[target]}/` : '/') + (anchor ? '#' + anchor : '');
}

const welcome = parseFrontmatter(readFileSync('scripts/welcome.mdx', 'utf8'));
// The shared guides cover the test build. Keep equipment and profile workflows usable
// without widget access and keep the raw Markdown intact.
function qualifyWidgets(guide) {
  return guide
    .replace('compatible repair equipment or a [widget](/general-information/widgets/) that provides repair while running.',
      'compatible repair equipment. Testers with access to [unreleased widgets](/general-information/widgets/) can also run a repair widget.')
    .replace('and [installed widgets](/general-information/widgets/)', 'and, for testers, [installed widgets](/general-information/widgets/)')
    .replace('fluid components and widgets.', 'fluid components and, for testers, widgets.')
    .replace('| A widget responds to unit events.', '| **Unreleased.** A widget responds to unit events during limited testing.')
    .replace('or follow the [widget instructions]', 'or, for testers, follow the [widget instructions]')
    .replace('For a [widget](/general-information/widgets/), use chat.', 'Testers can use chat for [widgets](/general-information/widgets/).')
    .replace('| A widget stopped after an update |', '| A test widget stopped after an update |')
    .replace('A widget or accessory command also needs its corresponding widget or device.',
      'Accessory commands require the corresponding device. Widget commands require test access.')
    .replace('For example, to load the notecard `widget.Weather Monitor`, type',
      'Testers can load the notecard `widget.Weather Monitor` by typing')
    .replace('Anyone who installs it. Share this ID with other players.',
      'Share the revision ID with other testers who have widget access.')
    .replace('>Notecard widgets</LinkButton>', '>Widgets (testing)</LinkButton>');
}

// Keep the raw Markdown portable. Insert the wiki's product references and recovery
// steps at named boundaries in the generated guide.
function supplement(name, guide) {
  const file = `scripts/supplements/${name}.mdx`;
  if (name === 'services') {
    const matrix = /^\| Service or feature \| Browser \| Second Life \|\n(?:\|[^\n]+\n)+/m;
    assert.match(guide, matrix, 'Review the service table headings and phone layout.');
    guide = guide.replace(matrix, table => '<div class="service-locations">\n\n' + table + '\n</div>\n')
      .replace('Use the **browser** column after opening the', 'Find **Browser** controls in the')
      .replace('The **Second Life** column starts at', 'For **Second Life** controls, start at');
    guide = guide.replace('**WidgetService** | **Controller', '**WidgetService** | Unreleased. For testers, **Controller');
    const row = /^\| \*\*AttachmentService\*\* \| .*$/m;
    assert.match(guide, row, 'Review AttachmentService release status.');
    guide = guide.replace(row, '| **AttachmentService** | The [managed attachment catalog](/getting-started/menu-structure/devices/#managed-attachments) is unreleased. Wear and remove accessories in your viewer. |');
  }
  if (name === 'rlv-and-relay') {
    guide = guide.replace('Check the [command channel](', 'Check the [serial command examples](');
  }
  if (!existsSync(file)) return { guide };
  let { frontmatter, content } = parseFrontmatter(readFileSync(file, 'utf8'));
  if (name === 'help-and-support') {
    const location = 'visit a satellite location.';
    assert.ok(guide.includes(location), 'Check the current controller update destination.');
    guide = guide.replace(location, 'go to the **KOR Main Store in the Koishuma region**.');
  }
  if (name === 'getting-started') {
    const integrity = 'to at least **20%**.';
    assert.ok(guide.includes(integrity), 'Review the HERO setup threshold.');
    guide = guide.replace(integrity, 'to **20%**. Use 10% only if your kit specifies legacy recovery.');
    // Explain the hardware with the kit contents, before installation.
    const intro = /^Your \*\*controller\*\* runs [^\n]+\n\n/m;
    assert.match(guide, intro, 'Review the kit introduction.');
    assert.ok(content.includes('<!-- controller and HUD -->'), 'Missing kit introduction slot.');
    content = content.replace('<!-- controller and HUD -->', () => guide.match(intro)[0].trim());
    guide = guide.replace(intro, '');
  }
  if (name === 'controllers-and-power') {
    const integrity = '[HERO integrity](/secondary-systems-optional/hero-combat-system/) to at least 20% if enabled.';
    assert.ok(guide.includes(integrity), 'Review the HERO boot check.');
    guide = guide.replace(integrity,
      '[HERO integrity](/secondary-systems-optional/hero-combat-system/#get-back-online) to **20%** if enabled. Use 10% only if your kit specifies legacy recovery.');
    // Some guide revisions include the model code after the product name.
    const gauge = 'touch the HUD battery gauge.';
    assert.ok(guide.includes(gauge) && guide.includes('Nearby residents can hear the reading.'),
      'Review the HUD charge disclosure.');
    guide = guide.replace(gauge, 'touch the [HUD battery gauge](/general-information/kor-hud/#features).');
    const flower = /WAU Flower( \(`wauf`\))? \|/;
    assert.match(guide, flower, 'Check the WAU Flower power table and distribution notice.');
    const rk1 = /RK1( \(`rk1`\))?(?=,| \|)/;
    assert.match(guide, rk1, 'Check the RK1 power table and retirement notice.');
    guide = guide
      .replace(flower, '[WAU Flower](/kor-controllers/wau-flower/)$1 (existing owners only) |')
      .replace(rk1, '[RK1](/kor-controllers/rk1/)$1 (retired)')
      .replace(/Generic( \(`generic`\))?(?=,| \|)/, '[Generic BYOC](/kor-controllers/byoc/)$1 (service pause)')
      .replace('Touch the controller for standard **Boot** or **Shutdown** controls. Startup and shutdown sounds depend on configuration.',
        'During the [service pause](/kor-controllers/byoc/), keep the build intact. The original menu had **Boot** and **Shutdown** with configurable sounds.')
      .replace('KOR64 Floppy Drive', 'KOR Floppy Disk Module')
      .replace('KOR64 Cassette Tape', 'KOR Cassette Tape Module')
      .replace('Earlier Trailblazer releases', 'Trailblazer BETA and RC-1 (legacy)')
      .replace('Internal battery on RC-2, external on earlier releases', 'Built-in battery on RC-2 (current), external on BETA and RC-1 (legacy)');
    // The shipped CTM can boot from Play even on a unit that is offline.
    const buttons = /(?:On a running cassette controller, |Touch the physical buttons while running\. )\*\*Stop\*\* halts the servos, \*\*Play\*\* releases that halt and \*\*Eject\*\* shuts down(?: the unit)?\./;
    assert.match(guide, buttons, 'Check the CTM button instructions.');
    guide = guide.replace(buttons, 'On the [cassette module](/kor-controllers/cassette-tape-module/#cassette-buttons), **Play** boots an offline unit or resumes movement. **Stop** halts the servos. **Eject** shuts down the unit and drops the cassette.');
  }
  if (name === 'rlv-and-relay') {
    // Only active rule release is confirmed across shipped relay versions.
    const release = /^Choose \*\*Refresh\*\* and check \*\*Active restrictions\*\*\. The safeword ends temporary approvals [^\n]+\n\n/m;
    assert.match(guide, release, 'Review relay release and permission guidance against the current player guide.');
    guide = guide.replace(release, '');
  }
  if (name === 'devices-and-attachments') {
    // Keep the original catalog steps inside the unreleased feature preview.
    const intro = guide.indexOf('Use **Devices**');
    const first = guide.indexOf('## Open a device');
    const catalog = guide.indexOf('## Managed attachments');
    const steps = guide.indexOf('</Steps>', catalog);
    const nav = guide.indexOf('<nav class="related-guides"');
    assert.ok(intro > 0 && first > intro && catalog > first && steps > catalog && nav > steps &&
      content.includes('<!-- catalog controls -->'), 'Review the device guide and attachment catalog preview.');
    const afterSteps = steps + '</Steps>'.length;
    // Only the introduction and the old empty-catalog advice are superseded.
    assert.ok(!guide.slice(intro, first).trim().includes('\n\n') &&
      /^If the catalog is empty, .+$/.test(guide.slice(afterSteps, nav).trim()),
      'Check for additional device guidance before updating the catalog preview.');
    const controls = guide.slice(catalog + '## Managed attachments'.length, afterSteps).trim();
    content = content.replace('<!-- catalog controls -->', controls);
    guide = guide.slice(0, intro) + guide.slice(first, catalog) + guide.slice(nav);
    guide = guide.replace('An earlier Trailblazer uses', 'A legacy Trailblazer (BETA or RC-1) uses');
    // Keep the menu names from the shared guide and link them to the full equipment pages.
    for (const [device, page] of [['Project Arousal 1/2', 'arousal-system'], ['Synth Womb', 'synthetic-womb']]) {
      const cell = '| ' + device + ' |';
      assert.ok(guide.includes(cell), 'Review the device link for ' + device);
      guide = guide.replace(cell, '| [' + device + '](/secondary-systems-optional/' + page + '/) |');
    }
  }
  const [prefix, ...pieces] = content.split(/^<!-- (start|end|(?:before|after) ##+ .+) -->$/m);
  assert.ok(!prefix.trim() && pieces.length, `Missing insertion point in ${file}`);
  while (pieces.length) {
    const position = pieces.shift();
    const extra = pieces.shift().trim();
    const target = position === 'end' ? '<nav class="related-guides"' : position.replace(/^(?:before|after) /, '') + '\n';
    const offset = position === 'start' ? guide.search(/^(?!import |\s)\S/m) : guide.indexOf(target);
    assert.ok(offset >= 0 && extra, `Review ${position} in ${file}`);
    if (position !== 'start') assert.equal(guide.lastIndexOf(target), offset, `Ambiguous ${position} in ${file}`);
    const insert = position.startsWith('after ') ? offset + target.length : offset;
    const prefix = position.startsWith('after ') ? '\n' : '';
    guide = guide.slice(0, insert) + prefix + extra + '\n\n' + guide.slice(insert).trimStart();
  }
  return { guide, title: frontmatter.title, description: frontmatter.description };
}

// The reference has one row per action, including the older command spellings.
// Keep the introduction and return links from the shared chat guide.
const commands = readFileSync('scripts/command-reference.mdx', 'utf8').trim();
const markdown = await createMarkdownProcessor({
  syntaxHighlight: false,
  // Use the parser's block boundaries so code examples stay untouched.
  remarkPlugins: [() => (tree, file) => { file.data.astro.frontmatter.blocks = tree.children; }],
});
const sections = new Map();
const links = [];
const pages = new Map();
for (const [name, slug] of Object.entries(routes)) {
  const input = `${source}/${name}.md`;
  const { frontmatter, content } = parseFrontmatter(readFileSync(input, 'utf8'));
  assert.equal(frontmatter.audience, 'end-user', input);
  assert.ok(frontmatter.summary?.trim(), `Missing summary in ${input}`);
  const [heading, ...lines] = content.trim().split(/\r?\n/);
  assert.match(heading, /^# \S/, input);
  const body = lines.join('\n').trim();
  const { metadata, code } = await markdown.render(body);
  assert.ok(metadata.headings.every((h) => h.depth > 1), `Extra title in ${input}`);
  sections.set(name, new Set(metadata.headings.map((h) => h.slug)));
  for (const [, href] of code.matchAll(/<a [^>]*href="([^"]+)"/g)) {
    if (/^(https?:|mailto:)/.test(href)) continue;
    const [file, anchor] = href.split('#');
    const target = file ? file.replace(/\.md$/, '') : name;
    assert.ok((!file || file.endsWith('.md')) && Object.hasOwn(routes, target),
      `${input} links outside the handbook to ${href}`);
    links.push({ name, target, anchor });
  }

  const formatted = formatGuide(body, metadata.frontmatter.blocks, guideUrl, !slug);
  let { guide, title, description } = supplement(name, formatted);
  if (name === 'command-line-tooling') {
    const start = formatted.indexOf('## Open a menu or change power');
    const end = formatted.indexOf('<nav class="related-guides"');
    const jump = formatted.indexOf('[Power and menus]');
    const attempt = formatted.indexOf('## Try a command');
    assert.ok(jump > 0 && jump < attempt && attempt < start, 'Check new intro');
    assert.ok(start > 0 && end > start, 'Review the revised command guide and check the reference rows.');
    title = 'Command Reference';
    const intro = formatted.search(/^(?!import |\s)\S/m);
    assert.ok(intro > 0 && intro < start && commands.includes('<!-- chat intro -->'),
      'Keep the chat instructions in the command guide.');
    const help = commands.replace('<!-- chat intro -->', () => (formatted.slice(intro, jump) + formatted.slice(attempt + '## Try a command'.length, start)).replace(/^\*\*Without redirection\*\*, .+\n\n/m, '').trim());
    guide = formatted.slice(0, intro) + help + '\n\n' + formatted.slice(end);
  }
  guide = qualifyWidgets(guide);
  // A retained wiki supplement may need a component absent from the new source.
  if (slug) {
    guide = guide.replace(/import \{ ([\w, ]+) \} from '@astrojs\/starlight\/components';/, (_, used) => {
      const names = new Set(used.split(', '));
      for (const widget of ['Aside', 'Steps','LinkButton']) if (guide.includes('<' + widget)) names.add(widget);
      return "import { " + [...names].sort().join(', ') + " } from '@astrojs/starlight/components';";
    });
  }
  const header = [
    '---',
    `title: ${JSON.stringify(title ?? (slug ? heading.slice(2) : welcome.frontmatter.title))}`,
    `description: ${JSON.stringify(description ?? frontmatter.summary)}`,
    `# Source: ${input} (npm run sync:handbook)`,
  ];
  if (name === 'command-line-tooling') header.push('tableOfContents: false');
  const text = slug ? guide : `${welcome.content.trim()}\n\n${guide}`;
  const path = `src/content/docs/${slug || 'index'}.mdx`;
  assert.ok(!pages.has(path), `Duplicate handbook output ${path}`);
  pages.set(path, [...header, '---', '', text, ''].join('\n'));
}

// Validate the whole collection before overwriting any of the mapped pages.
const index = new Set(links.filter(({ name }) => name === 'README').map(({ target }) => target));
for (const name of sections.keys()) {
  assert.ok(name === 'README' || index.has(name), `Missing handbook index link to ${name}.md`);
}
for (const { name, target, anchor } of links) {
  assert.ok(!anchor || sections.get(target).has(anchor), `${name}.md links to missing ${target}.md#${anchor}`);
}

const write = process.argv.includes('--write');
for (const [path, text] of pages) {
  if (write) writeFileSync(path, text);
  else assert.ok(readFileSync(path, 'utf8') === text, `Handbook out of sync at ${path}`);
}
console.log(`${write ? 'Updated' : 'Verified'} ${pages.size} player pages and ${links.length} handbook links.`);
