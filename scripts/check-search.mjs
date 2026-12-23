// Exercise the real local Pagefind index without fetching remote resources.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { matchesCommand, siteSearchTerm } from '../src/data/command-search.mjs';

const directory = pathToFileURL(resolve(process.argv[2] || 'dist', 'pagefind') + '/');
const search = await import(new URL('pagefind.js', directory));
const entries = JSON.parse(readFileSync(new URL('pagefind-entry.json', directory)));
const sidebar = JSON.parse(readFileSync('src/sidebar.json'));
const pages = sidebar.flatMap(item => item.items ?? [item]).map(item => item.slug ? '/' + item.slug + '/' : '/');
const all = new Set(pages);
assert.equal(entries.languages.en.page_count, pages.length, 'Every sidebar article should be searchable');
globalThis.fetch = async value => {
  const url = new URL(value, directory);
  assert.ok(url.href.startsWith(directory.href), 'Index file must be local');
  return new Response(readFileSync(url), { status: 200 });
};
await search.options({ basePath: directory.href, baseUrl: '/', language: 'en' });
await search.init();

const command = '/getting-started/command-reference/';
const profiles = '/general-information/profiles-cold-swapping/';
const releases = '/development-docs/release-notes/';
const targets = new Map([
  ['Command Reference', command], ['chat commands', command], ['|menu', command], ['!menu', command],
  ['!grabchat', command], ['!warp head~2', command], ['!jolt', command], ['!restart', command],
  ['!jolt 40', command], ['|jolt <UUID> 40', command], ['!jolt 40 <UUID>', command], ['|zap 40', command],
  ['!clear', command], ['|clear', command], ['!attach', command], ['!detach', command], ['!menu attach', command],
  ['|attach <identifier>', command], ['|detach <identifier>', command],
  ['!go-rogue', command], ['|go-rogue', command], ['!charger release', command], ['|charger release', command],
  ['!generate profile Echo', command], ['|generate profile <name>', command],
  ['!<name> <command>', command], ['|<name> <command>', command],
  ['!<name> resize', command], ['|model resize', command],
  ['!hive Good morning', command], ['|mood Ready to explore', command],
  ['!say Ready for departure.', command], ['!w All clear.', command], ['|s Stand clear!', command],
  ['!id', command], ['!color secondary blue', command], ['!set account mode sample', command],
  ['!widget load Weather Monitor', command], ['|widget install 42', command],
  ['!lightbus public ping', command], ['!bus ping', command],
  ['/0157 whisp All clear.', command], ['!warp head~38', command],
  ['!relay example', '/getting-started/menu-structure/manage/rlv-relay/'],
  ['/0157 relay example', '/getting-started/menu-structure/manage/rlv-relay/'],
  ['!widget status 123', command], ['|widget status <id> <status>', command],
  ['!probe', command], ['|boot silent', command], ['!whisper', command],
  ['|restart', command], ['|whisper', command],
  ['Cold-Swapping', profiles], ['cold swapping', profiles], ['profile key', profiles],
  ['profile keys', profiles], ['separate controller copy', profiles],
  ['Koishuma', '/general-information/updating-the-system/'],
  ['update satellite', '/general-information/updating-the-system/'],
  ['KOR Main Store', '/general-information/updating-the-system/'],
  ['Help and updates', '/overview/need-help/'], ['Discord Help', '/overview/need-help/'], ['Darx Snowpaw', '/overview/need-help/'],
  ['reserved serial numbers', '/general-information/model-numbers-serials/'],
  ['5526', '/general-information/model-numbers-serials/'],
  ['!update', command], ['!update force', command],
  ['Hex1', '/secondary-systems-optional/kor-display-case/'],
  ['pose adjustment', '/secondary-systems-optional/kor-display-case/'],
  ['HERO', '/secondary-systems-optional/hero-combat-system/'],
  ['RLV Ownership Functions', '/getting-started/rlv-ownership-functions/'],
  ['RLV requirements', '/getting-started/ready-to-begin/'],
  ['teleport tether', '/getting-started/rlv-ownership-functions/'],
  ['Doll Key', '/kor-controllers/nexus-key/'], ['Nexus key', '/kor-controllers/nexus-key/'],
  ['feature availability', '/development-docs/current-progress/'],
  ['QT History', '/general-information/tesseracts/'], ['teleport history', '/general-information/tesseracts/'],
  ['controller history', '/general-information/controller-history/'],
  ['diagnostics history', '/general-information/controller-history/'],
  ['temperature history', '/general-information/controller-history/'],
  ['widget testing', '/general-information/widgets/'],
  ['HVAC', '/general-information/thermal-system/'],
  ['Synthetic Womb', '/secondary-systems-optional/synthetic-womb/'],
  ['Project Arousal', '/secondary-systems-optional/arousal-system/'],
  ['WAU Flower', '/kor-controllers/wau-flower/'], ['wauf', '/kor-controllers/wau-flower/'],
  ['RK1', '/kor-controllers/rk1/'], ['Trailblazer', '/kor-controllers/trailblazer/'],
  ['Echo', '/kor-controllers/echo/'], ['Prisma', '/kor-controllers/prisma/'], ['Helix', '/kor-controllers/helix/'],
  ['KOR Cassette Tape Module', '/kor-controllers/cassette-tape-module/'],
  ['KOR Floppy Disk Module', '/kor-controllers/floppy-disk-module/'], ['FDM', '/kor-controllers/floppy-disk-module/'],
  ['CTM', '/kor-controllers/cassette-tape-module/'], ['BYOC', '/kor-controllers/byoc/'],
  ['68.6%', '/development-docs/what-is-efficacy/'], ['charge efficacy', '/development-docs/what-is-efficacy/'],
  ['capacitive charger', '/secondary-systems-optional/kor-capacitive-charger/'],
  ['install', '/getting-started/ready-to-begin/'], ['first time', '/getting-started/ready-to-begin/'],
  ['KOR kit', '/getting-started/ready-to-begin/'], ['install HUD', '/getting-started/ready-to-begin/'],
  ['Overhead Titler', '/secondary-systems-optional/kor-overhead/'],
  ['RC-2', '/kor-controllers/trailblazer/'], ['BYOC pause', '/kor-controllers/byoc/'],
  ['current controllers', '/kor-controllers/overview/'], ['Cassette buttons', '/kor-controllers/cassette-tape-module/'],
  ['power source', '/general-information/controllers-and-power/'],
  ['FAQ', '/overview/faq/'], ['encrypted token', '/kor-controllers/byoc/'],
  ['!helix vent', '/kor-controllers/helix/'], ['!spark', command], ['|spark', command],
  ['safeword', '/getting-started/menu-structure/manage/rlv-relay/'],
  ['release notes', releases], ['KOR Controller & UI Update', releases], ['26.12.20.1', releases],
  ['mandatory controller update', releases], ['2026/12/23', releases],
  ['KOR API', '/development-docs/kor-api/'], ['Fetch segments', '/development-docs/fetch-segments/'],
  ['1000', '/development-docs/kor-api/'], ['1001', '/development-docs/kor-api/'],
  ['same-prim', '/development-docs/kor-api/'], ['link messages', '/development-docs/kor-api/'],
  ['physical shutdown button', '/development-docs/example-scripts/'],
  ['Widget API', '/development-docs/widget-api/'], ['Widget event fields', '/development-docs/widget-events/'],
  ['Light Bus protocol', '/development-docs/light-bus/'],
  ['KOR HUD', '/general-information/kor-hud/'], ['Menu Structure', '/getting-started/menu-structure/'],
]);
for (const term of ['Services and controls', 'Find a KOR service', 'HvacService', 'LoggingService', 'KoriService',
  'AttachmentService', 'PowerService', 'LightBusService', 'WidgetService']) {
  targets.set(term, '/general-information/services/');
}
const { commands: rows, travelAndMovement } = JSON.parse(readFileSync('scripts/reference-coverage.json'));
for (const id of [...travelAndMovement, 'jolt', 'jolt-uuid', 'zap', 'device', 'lightbus-stats', 'component-fluids']) {
  for (const form of rows[id]) {
    targets.set(form, command);
    targets.set('|' + form.slice(1), command);
  }
}
const queries = new Set([...targets.keys(),
  'Welcome to KOR', 'RLV', 'safe word', 'safe-word', '!relay RED', '!relay', 'resize', '!helix size',
  '!boot', 'boot silent', '!boot quiet', '!whisp', '!releasechat', '!color', '!shutdown',
  '!unfollow', 'go-rogue', '!show hud', '!widget install', 'profile', 'owner', 'master',
  'Display case', 'Legacy', 'beta', 'Nanite', 'Kori',
  'charging', 'efficacy', 'ACS', 'Help', 'Thermal system', 'serial number', 'Light Bus', 'dashboard',
  'redirection', 'follow', 'HUD', 'coolant', 'WIP', 'device calibration',
  'matrix connected', '/2705 grabchat', '|relay RED', 'KOR.read.lsl',
  'ACS interference', 'on_environment_changed', 'on_light_bus', 'widget load', 'example scripts', 'encrypted date stamp'
]);
// Some model and recovery guides rank first. Keep the main list within easy reach too.
const commandQueries = new Set();
for (const form of Object.values(rows).flat()) {
  commandQueries.add(form);
  if (form.startsWith('!')) commandQueries.add('|' + form.slice(1));
  if (form.startsWith('/1234 ')) commandQueries.add(form.replace('/1234 ', '/0157 '));
}
for (const input of commandQueries) queries.add(input);
const failures = [];
for (const query of queries) {
  const { results } = await search.search(siteSearchTerm(query));
  const first = await results[0]?.data();
  if (commandQueries.has(query) && first?.url !== command) {
    const related = await Promise.all(results.slice(1, 6).map(result => result.data()));
    if (!related.some(result => result.url === command)) failures.push('Command Reference missing from first six for ' + query);
  }
  if (!first || !all.has(first.url)) failures.push('No local hit for ' + query);
  else if (targets.has(query) && targets.get(query) !== first.url) failures.push(query + ' ranked ' + first.url + ' first');
}
for (const [value, expected] of [
  ['!restart', 'restart'], ['!whisper All clear.', 'whisper'], ['|whisper All clear.', 'whisper'],
  ['!whisp All clear.', 'whisper'], ['!w All clear.', 'whisper'],
  ['/2705 grabchat', 'grabchat'], ['/#### relay', 'relay'], ['!widget install 123', 'widget-install'],
  ['|warp head^', 'warp-head-1'], ['!warp head~2', 'warp-head-2'], ['!menu subsys', 'menu-subsys'], ['!color a red', 'color'],
  ['|servos half', 'servos'], ['!qtt on', 'qtt'], ['|audio off', 'audio'], ['!bolts on', 'bolts'],
  ['|weathercheck', 'weathercheck'], ['!jolt 25', 'jolt'],
  ['!device inspect', 'device'], ['|device inspect sample', 'device'],
  ['!model resize', 'name-resize'], ['|model resize', 'name-resize'], ['!helix size', 'size'],
  ['/2705 relay RED', 'relay-red'], ['!go-rogue', 'go-rogue']
]) assert.ok(matchesCommand(value, rows[expected], ''), 'Cannot filter for ' + value);
for (const id of ['widget-draft', 'widget-publish', 'widget-disable']) {
  assert.ok(matchesCommand('!widget status <id> <status>', rows[id], '') &&
    matchesCommand('|widget status 123', rows[id], ''), 'All status choices must remain discoverable for ' + id);
  assert.equal(matchesCommand('!widget status 123 publish', rows[id], ''), id === 'widget-publish');
}
for (const verb of ['lightbus', 'light', 'bus']) {
  for (const [input, id] of [['stats', 'lightbus-stats'], ['pub ping', 'lightbus-pub'], ['public ping', 'lightbus-pub']]) {
    for (const prefix of ['!', '|']) {
      const value = prefix + verb + ' ' + input;
      assert.ok(matchesCommand(value, rows[id], '') && !matchesCommand(value, rows.lightbus, ''),
        'Reserved Light Bus input matched the private message shortcut for ' + value);
    }
  }
  assert.ok(matchesCommand('!' + verb + ' ping', rows.lightbus, ''), 'Private message filter failed for ' + verb);
}
const avatar = '00000000-0000-4000-8000-000000000001';
for (const value of ['!jolt ' + avatar, '|jolt ' + avatar + ' 40', '!jolt 40 ' + avatar]) {
  assert.ok(matchesCommand(value.replace('jolt', 'zap'), rows.zap, ''), 'Cannot filter !zap with a target');
  assert.ok(matchesCommand(value, rows['jolt-uuid'], '') && !matchesCommand(value, rows.jolt, ''),
    'Targeted charge should only match the avatar row for ' + value);
}
assert.ok(!matchesCommand('!jolt 40', rows['jolt-uuid'], ''), 'An amount alone is a broadcast');
assert.ok(!matchesCommand('!model size', rows.size, ''), 'Do not offer Helix size for other models');
assert.ok(!matchesCommand('!say', rows.say, '') && !matchesCommand('/1234 say', rows['say-local'], ''));
if (failures.length) throw Error(failures.join('\n'));
console.log('Verified ' + queries.size + ' Pagefind queries with the site search settings, ' +
  targets.size + ' first results and command filtering by prefix, serial and arguments.');
