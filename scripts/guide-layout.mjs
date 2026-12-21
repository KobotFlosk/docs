import assert from 'node:assert/strict';

// Match the start of a paragraph, keeping the advice itself in the shared Markdown.
const callouts = [
  ['In-world, **Shutdown**', 'caution', 'Shutting down'],
  ['**Hive is a broadcast.', 'caution', 'Who can hear Hive?'],
  ['If you only want to give someone access', 'caution', 'Choosing an access level'],
  ['**Flush** permanently', 'caution', 'Before you flush a reservoir'],
  ['Use `!widget remove', 'danger', 'Deleting a shared revision'],
  ['**Check who uses your widget', 'caution', 'Updating a shared widget'],
  ['Keep HUD launch links', 'caution', 'Protect your privacy'],
  ['Looking at readiness', 'tip', 'Check the reserve before booting'],
  ['**Helix users**', 'tip', 'Venting a Helix'],
  ['**Waiting for battery calibration**', 'note', 'Battery calibration'],
  ['An empty condition or a reading', 'note', 'Missing weather reports'],
  ['On a narrow screen', 'tip', 'Finding the navigation menu'],
  ['A **KOR Deploy** announcement', 'note', 'Service updates'],
];

// Starlight renders LinkCard labels as HTML. Only accept plain text in these fields.
function label(node) {
  assert.ok(node.children.length === 1 && node.children[0].type === 'text',
    'Review the guide layout for a formatted card label.');
  return node.children[0].value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
}

function taskGrid(table, guideUrl) {
  const cards = table.children.slice(1).map(({ children: cells }) => {
    const [task, guide] = cells;
    const [link] = guide.children;
    assert.ok(cells.length === 2 && guide.children.length === 1 && link.type === 'link',
      'Expected a task and one guide link per index row.');
    // The source table invites "I want to…". Standalone cards address the reader.
    // The shared index also covers features that have not shipped.
    let description = label(task).replace(/\bmy\b/g, 'your').replace(/([^.!?])$/, '$1.');
    if (link.url === 'devices-and-attachments.md' && label(task).startsWith('Manage an attachment')) {
      description = 'Use device controls, check a fluid container or review an object request.';
    }
    if (link.url === 'widgets.md') {
      description = 'Unreleased. Limited testing for notecard authors and users with access.';
    }
    return `  <LinkCard title="${label(link)}" href="${guideUrl(link.url)}" description="${description}" />`;
  });
  return ['<CardGrid>', ...cards, '</CardGrid>'].join('\n');
}

function relatedGuides(paragraph, guideUrl) {
  const buttons = paragraph.children.filter((node) => node.type === 'link').map((link) => {
    const home = link.url === 'README.md';
    const icon = home ? 'icon="left-arrow" iconPlacement="start"' : 'icon="right-caret"';
    return `  <LinkButton variant="minimal" href="${guideUrl(link.url)}" ${icon}>${home ? 'KOR home' : label(link)}</LinkButton>`;
  });
  return ['<nav class="related-guides" aria-label="Related guides" data-pagefind-ignore>', ...buttons, '</nav>'].join('\n');
}

export function formatGuide(source, blocks, guideUrl, isIndex) {
  const components = new Set();
  const content = blocks.map((block) => {
    const { start, end } = block.position;
    const raw = source.slice(start.offset, end.offset);
    if (block.type === 'code') return raw;
    if (isIndex && block.type === 'table') return taskGrid(block, guideUrl);
    if (block.type === 'paragraph' && block === blocks.at(-1) &&
        block.children.some((child) => child.url === 'README.md') &&
        block.children.every((child) => child.type === 'link' || child.value === ' · ')) {
      components.add('LinkButton');
      return relatedGuides(block, guideUrl);
    }

    const text = raw
      .replace('[Boot readiness](getting-started.md)', '[Boot readiness](controllers-and-power.md#read-the-boot-checks)')
      .replace(/\]\(([\w-]+\.md)(?=[#)])/g, (_, filename) => '](' + guideUrl(filename));
    if (block.type === 'list' && block.ordered) {
      components.add('Steps');
      return `<Steps>\n\n${text}\n\n</Steps>`;
    }
    if (block.type === 'paragraph') {
      const callout = callouts.find(([prefix]) => raw.startsWith(prefix));
      if (callout) {
        components.add('Aside');
        const [, type, title] = callout;
        return `<Aside type="${type}" title="${title}">\n\n${text}\n\n</Aside>`;
      }
    }
    return text;
  });
  if (components.size) {
    content.unshift(`import { ${[...components].sort().join(', ')} } from '@astrojs/starlight/components';`);
  }
  return content.join('\n\n');
}
