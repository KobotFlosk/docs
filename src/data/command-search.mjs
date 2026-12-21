// Pagefind matches every word, including user-supplied messages and identifiers.
// For commands with variable arguments, search just the fixed part of the syntax.
const variableCommands = new Set([
  'jolt', 'zap', 'attach', 'detach', 'device', 'color', 'say', 'whisper', 'shout', 'hive', 'mood',
  'set account', 'set user', 'generate profile', 'widget install', 'widget uninstall',
  'widget load', 'widget users', 'widget status', 'widget remove',
]);
const referenceCommands = new Set([
  'menu', 'help', 'probe', 'boot', 'shutdown', 'id', 'status', 'update', 'warp', 'servos',
  'qtt', 'audio', 'bolts', 'clear', 'go-rogue', 'charger', 'component',
]);

/** @param {string} value */
export function siteSearchTerm(value) {
  const term = value.trim();
  // The two separate words favor the Nexus Key controller.
  if (/^profile\s+keys?$/i.test(term)) return '"profile key"';

  const serial = /^\/(?:\d+|#+)\s+/.test(term);
  if (!serial && !/^[!|]/.test(term)) return term;
  const command = commandTerm(term);
  const [verb, arg] = command.split(' ');
  if (verb === 'relay' && arg) return serial ? '1234 relay safeword' : 'relay safeword';
  if (serial) return '1234 ' + (['say', 's', 'shout', 'w', 'whisp'].includes(verb) ? verb : command);

  const reference = 'command reference ';
  if (verb === 'w' || verb === 'whisp') return reference + 'whisper';
  if (verb === 's') return reference + 'shout';
  if (variableCommands.has(verb)) return reference + verb;
  if (variableCommands.has(verb + ' ' + arg)) return reference + verb + ' ' + arg;
  if (['lightbus', 'light', 'bus'].includes(verb)) {
    return reference + 'lightbus' + (['stats', 'public', 'pub'].includes(arg) ? ' ' + arg : '');
  }
  if (arg === 'resize') return reference + 'controller resize';
  if (verb === '<name>') return reference + 'controller';
  if (referenceCommands.has(verb)) return reference + command;
  // Preserve model-specific matches such as !helix vent.
  return term.replace(/^\|(?=\w)/, '!');
}

/** @param {string} value */
export function commandTerm(value) {
  return value.trim().toLowerCase().replace(/^\/(?:\d+|#+)?\s*/, '')
    .replace(/^[!|]/, '').replace(/\s+/g, ' ');
}

/** @param {string} value @param {string[]} variants @param {string} description */
export function matchesCommand(value, variants, description) {
  const input = value.trim();
  // A widget ID without a chosen status should show all four available choices.
  const query = commandTerm(input).replace(/^widget status \S+(?: <status>)?$/, 'widget status <id>');
  const prefix = input.startsWith('/') ? '/' : /^[!|]/.test(input) ? '!' : '';
  if (!prefix && description.includes(query)) return true;
  return variants.some(syntax => {
    if (prefix && !syntax.startsWith(prefix)) return false;
    const text = commandTerm(syntax);
    const needle = text === 'warp head~#' ? query.replace(/^warp head~\d+$/, 'warp head~#') : query;
    if (!prefix) return text.includes(needle);
    if (text.startsWith(needle)) return true;
    // A pasted command may contain concrete arguments instead of placeholders.
    const words = query.split(' ');
    const pattern = text.split(' ');
    // These reserved Light Bus words select a separate action before message handling.
    if (/^(?:lightbus|bus|light) <message>$/.test(text) && /^(?:stats|pub|public)$/.test(words[1])) return false;
    // A lone amount broadcasts. A UUID, with or without an amount, targets one wearer.
    if (pattern[0] === 'jolt' || pattern[0] === 'zap') {
      return words.length === pattern.length && pattern.every((part, i) => {
        if (part === '<amount>') return /^\d+$/.test(words[i]) || words[i] === part;
        if (part === '<uuid>') return !/^\d+$/.test(words[i]) && words[i] !== '<amount>';
        return part === words[i];
      });
    }
    return words.length >= pattern.length && pattern.some(part => part.startsWith('<')) &&
      pattern.every((part, i) => part.startsWith('<') || part === words[i]) &&
      // A generic !<name> <command> should not match every two-word search.
      pattern.some(part => !part.startsWith('<'));
  });
}
