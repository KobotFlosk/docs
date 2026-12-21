// Keep IDs stable. Public help links and older bookmarks point to individual rows.
// Each entry is one action. Alternate spellings share a row.
export type Entry = {
  id: string;
  syntax: string[];
  aliases?: string[];
  link?: [string, string];
  effect: string;
  note?: string;
};

export type Section = {
  id: string;
  name: string;
  aliases?: string[];
  context: string;
  unreleased?: boolean;
  guide?: [string, string];
  entries: Entry[];
};

export const sections: Section[] = [
  {
    id: 'system-commands', name: 'Power and menus', aliases: ['open-a-menu-or-change-power'],
    context: 'The wearer can touch the controller for its menu. Boot works offline. Start the unit before opening a submenu.',
    guide: ['Boot checks', '/general-information/controllers-and-power/#read-the-boot-checks'],
    entries: [
      { id: 'menu', syntax: ['!menu'], effect: 'Open the main menu for the current power state. When redirection is off, use /1234 menu with your own serial suffix.' },
      { id: 'help', syntax: ['!help'], effect: 'Open KOR help from the controller.', link: ['Help and updates', '/overview/need-help/'] },
      { id: 'boot', syntax: ['!boot'], effect: 'Attempt to start an offline unit. Check readiness first. A failed transfer can spend the auxiliary reserve.' },
      { id: 'boot-silent', syntax: ['!boot silent', '!boot quiet'], effect: 'Boot from Offline. A successful boot saves the preference for fewer state-change notices.' },
      { id: 'boot-verbose', syntax: ['!boot verbose'], effect: 'Boot from Offline and save the detailed notice preference on success.' },
      { id: 'shutdown', syntax: ['!shutdown'], effect: 'Take a running unit offline immediately. Only the dashboard asks for confirmation.' },
      { id: 'restart', syntax: ['!restart'], effect: 'Restart the controller from chat (soft reset).' },
      { id: 'menu-profile', syntax: ['!menu profile'], effect: 'Open Manage for the active profile. Use the singular form to edit its settings.' },
      { id: 'menu-profiles', syntax: ['!menu profiles'], effect: 'Create or activate a profile on the same controller. Check the active name and operators after switching.' },
      { id: 'menu-users', syntax: ['!menu users'], effect: 'Review who can operate the unit. Menu options depend on your access.' },
      { id: 'menu-mind', syntax: ['!menu mind'], effect: 'Open Core for personas, filters and QT History.' },
      { id: 'menu-subsys', syntax: ['!menu subsys'], effect: 'Open Subsystem for movement, communications, optics and other switches.' },
      { id: 'menu-devices', syntax: ['!menu devices'], effect: 'Open the device list for equipment, HUD controls and power sources.' },
      { id: 'menu-attach', syntax: ['!menu attach'], effect: 'Open the profile’s attachment menu. The catalog is not available to users yet. Use !menu devices for connected equipment.', note: 'Catalog unreleased', link: ['Managed attachments', '/getting-started/menu-structure/devices/#managed-attachments'] },
      { id: 'items', syntax: ['!items'], effect: 'Open the item dialog. Choose a discovered container to see its available actions.' },
    ],
  },
  {
    id: 'recovery', name: 'Release and recovery', aliases: ['check-or-recover-a-feature'],
    context: 'Wearer commands. If commands appear in ordinary chat, stop typing. Use the serial route where shown or open the controller menu. Keep personal safewords private.',
    guide: ['Regaining control', '/getting-started/rlv-ownership-functions/#regaining-control'],
    entries: [
      { id: 'go-rogue', link: ['Leave a Master assignment', '/getting-started/rlv-ownership-functions/#assign-or-leave-a-master'], syntax: ['!go-rogue', '/1234 go-rogue'], effect: 'As the wearer, confirm to end the Master assignment. KOR notifies the former Master and removes their separate Owner grant if they had one. Check Settings → Operators and verify teleport tethers.' },
      { id: 'relay-red', link: ['Safeword and saved permissions', '/getting-started/menu-structure/manage/rlv-relay/#release-relay-restrictions'], syntax: ['!relay RED', '/1234 relay RED', '!relay <safeword>', '/1234 relay <safeword>'], effect: 'Release active relay rules. RED is the default safeword. Use your exact word, including capitalization. In Settings → RLV, refresh Active restrictions and check Permissions.' },
      { id: 'releasechat', syntax: ['!releasechat', '!freechat'], effect: 'Turn chat redirection off. Local chat can then be heard normally. To switch it back on, use the serial route or the dashboard.' },
      { id: 'grabchat', syntax: ['/1234 grabchat', '/1234 procurechat'], effect: 'Restore chat redirection as the wearer. Use your own serial suffix. Wait for confirmation and test with !menu before sending anything private.', link: ['Check routing', '/getting-started/menu-structure/manage/rlv-relay/#chat-redirect-commands'] },
      { id: 'redirect-off', syntax: ['!redirect off', '!enable-redirect off'], effect: 'Turn off chat routing while your redirected input still reaches KOR. The next line may be public.' },
      { id: 'redirect-on', syntax: ['!grabchat', '!procurechat', '!redirect on', '!enable-redirect on'], effect: 'Request routing through a working command input. Once redirection is off, these prefixes go to ordinary chat. Restore it with /1234 grabchat or Settings → RLV.', note: 'Requires active routing' },
      { id: 'charger-release', aliases: ['charger-command'], syntax: ['!charger release'], effect: 'Use this failsafe if RLV leaves you stuck on a charger. It ends the ACS charger connection and releases its servo hold. A seat, relay or other restriction can still hold you.', link: ['Charger recovery', '/secondary-systems-optional/hero-combat-system/#check-a-charger-or-movement-restriction'] },
      { id: 'unfollow', link: ['Follow menu', '/getting-started/menu-structure/follow/'], syntax: ['!unfollow'], effect: 'Request a stop. If a target is still listed, choose Follow → Unfollow in-world. Separate operator grants and movement holds remain in place.' },
      { id: 'clear', syntax: ['!clear'], effect: 'The offline command requests release of KOR viewer rules, then asks the viewer to remove the controller. To release an object’s relay restrictions, use the relay safeword.', note: 'Unreleased', link: ['Relay safeword', '/getting-started/menu-structure/manage/rlv-relay/#release-relay-restrictions'] },
    ],
  },
  {
    id: 'communication', name: 'Speech and Hive', aliases: ['speak-through-the-unit'],
    context: 'For speech, start the unit, turn Core on and check for cortex interference. Ordinary speech can use filters and the persona’s talk sound. Hive is a broadcast. Leave private details out.',
    guide: ['Speech setup', '/getting-started/menu-structure/core/'],
    entries: [
      { id: 'say-local', syntax: ['!say <text>'], effect: 'Speak through the unit at normal range. Example — !say Ready for departure.' },
      { id: 'whisper', aliases: ['whisper-legacy'], syntax: ['!whisper <text>', '!w <text>', '!whisp <text>'], effect: 'Whisper through the unit in local chat. People close by can hear you. Example — !whisper All clear.' },
      { id: 'shout', syntax: ['!s <text>', '!shout <text>'], effect: 'Shout over a wider local range. Example — !s Stand clear!' },
      { id: 'persona', syntax: ['.ready'], effect: 'Speak the line assigned to this exact shortcut in the active persona. Include the dot and match case. Persona lines skip word replacement.' },
      { id: 'hive', syntax: ['!hive <message>'], effect: 'Broadcast to the Hive (Collective) when enabled. The first 300 bytes can reach listeners beyond nearby chat. Delivery depends on the service.' },
      { id: 'mood', syntax: ['!mood <text>'], effect: 'Save a mood on the controller. KOR trims it to 40 bytes. Include the [mood] tag in a compatible overhead title to display it.' },
      { id: 'mute-passive', syntax: ['!mute passive', '!unmute passive'], effect: 'Silence or restore passive sounds for the profile, including Nexus ticking. The browser sound switch is separate.' },
    ],
  },
  {
    id: 'navigation--movement', name: 'Travel and movement',
    context: 'Use !warp to review a destination. The head shortcuts request a teleport immediately. Travel requires available power and permission from your viewer.',
    guide: ['Travel history', '/general-information/tesseracts/#travel-from-second-life'],
    entries: [
      { id: 'warp', syntax: ['!warp'], effect: 'Open QT History to see your account’s teleport arrivals. Check the region, date and position before selecting Tesseract.', link: ['Travel history', '/general-information/tesseracts/'] },
      { id: 'warp-head', syntax: ['!warp head'], effect: 'Return to the most recent arrival in QT History. It can differ from your current location.' },
      { id: 'warp-head-1', syntax: ['!warp head^'], effect: 'Return to the second most recent arrival. The two latest visits can be in the same region.' },
      { id: 'warp-head-2', syntax: ['!warp head~#'], effect: 'Replace # with one or two digits. The newest arrival is 0, so !warp head~2 requests the third most recent arrival.' },
      { id: 'servos', link: ['Movement levels', '/getting-started/menu-structure/subsystems/#choose-a-movement-level'], syntax: ['!servos full', '!servos half', '!servos halt'], effect: 'Full (60 W) allows normal movement. Half (30 W) allows walking but blocks running, jumping and flying. Halt (0 W) restricts movement. Other restrictions can still apply.' },
      { id: 'qtt', link: ['Travel checks', '/general-information/tesseracts/#if-you-stay-where-you-are'], syntax: ['!qtt on', '!qtt off'], effect: 'Turn QTT on to allow teleporting or off to restrict it. Check Subsystem → QTT if travel is still blocked.' },
      { id: 'audio', link: ['Communication settings', '/getting-started/menu-structure/subsystems/#communication-settings'], syntax: ['!audio on', '!audio off'], effect: 'Turn outgoing local chat and IMs on or off. If you still cannot send messages with Audio on, check Subsystem → Unit Comm. → IMs Trns.' },
      { id: 'bolts', link: ['Detachment settings', '/getting-started/menu-structure/subsystems/#bolts-and-detachment'], syntax: ['!bolts on', '!bolts off'], effect: 'Turn Bolts on to prevent detaching the controller or off to release that lock. Your active profile can restrict this control.' },
    ],
  },
  {
    id: 'customization--ui', name: 'Colors, profiles and HUD',
    context: 'Check the active profile before changing settings. The HUD buttons and the browser window have separate controls.',
    guide: ['HUD and dashboard', '/general-information/kor-hud/'],
    entries: [
      { id: 'color', link: ['Color slots', '/getting-started/menu-structure/manage/colors/'], syntax: ['!color <slot> <value>'], effect: 'Set a profile color. Choose a, b, c, d or all first. Examples — !color a red, !color b #54e4fa and !color c <255, 0, 0>. Parts vary by controller.' },
      { id: 'prsxyz', syntax: ['!prsxyz'], effect: 'Save the local position and rotation after fitting the controller. A compatible battery can recenter. Housing support varies.' },
      { id: 'hide-hud', syntax: ['!hide hud', '!hud hide'], effect: 'Hide the HUD controls without shutting down the unit.' },
      { id: 'show-hud', syntax: ['!show hud', '!hud show'], effect: 'Restore the HUD display while running. Use the reset command for a displaced browser.' },
      { id: 'reset-ui', syntax: ['!reset ui', '!reset interface', '!hud reset ui', '!hud reset interface'], effect: 'Recenter the HUD browser window. Use Customize for a missing dashboard panel.' },
      { id: 'hud-menu', syntax: ['!hud menu'], effect: 'Open media controls, including scaling on supported HUD versions. Open the browser surface first.' },
      { id: 'generate-profile', link: ['Name a controller copy', '/general-information/profiles-cold-swapping/#cold-swapping'], syntax: ['!generate profile <name>'], effect: 'Give a controller copy a profile name for Cold-Swapping. Enter a single word for <name>. Save the key from owner chat. Enter it manually on the separate copy before booting it.', note: 'Cold-Swapping only' },
    ],
  },
  {
    id: 'power--hardware', name: 'Devices and power',
    context: 'Check power source, capacity and receiver support before transferring energy. Sending energy can lower your own charge even if the other device cannot use it.',
    guide: ['Power by controller', '/general-information/controllers-and-power/#which-power-source-do-i-need'],
    entries: [
      { id: 'probe', syntax: ['!probe'], effect: 'Ask nearby Light Bus devices to respond. Wait for charge and calibration reports before relying on an external battery.' },
      { id: 'jolt', syntax: ['!jolt', '!jolt <amount>'], effect: 'Broadcast a charge to nearby compatible units. The default is 0.25% of your source capacity. If you enter an amount in whole kJ, KOR caps it at your source limit, then divides it by four.', link: ['Charge examples', '/general-information/light-bus/#send-a-charge'] },
      { id: 'jolt-uuid', aliases: ['jolt-less-than-uuid-greater-than'], syntax: ['!jolt <UUID>', '!jolt <UUID> <amount>', '!jolt <amount> <UUID>'], effect: 'Send a charge to one unit using the wearer’s avatar UUID. Enter whole kJ before or after the UUID. Omit the amount to send the source limit, which defaults to 1% of your capacity. Check both readings.', link: ['Charge examples', '/general-information/light-bus/#send-a-charge'] },
      { id: 'zap', syntax: ['!zap', '!zap <amount>', '!zap <UUID>', '!zap <UUID> <amount>', '!zap <amount> <UUID>'], effect: 'Use !zap in place of !jolt. With the wearer’s avatar UUID, send a direct charge (default 1%). Without a UUID, broadcast a quarter of the limited amount (default 0.25%). Both use your unit’s energy.', link: ['Charge examples', '/general-information/light-bus/#send-a-charge'] },
      { id: 'device', syntax: ['!device <command>', '!device <command> <arguments>'], effect: 'Send a command registered by a connected accessory. Match the exact name and capitalization. Add arguments only if the maker specifies them.' },
      { id: 'attach', aliases: ['detach'], syntax: ['!attach <identifier>', '!detach <identifier>'], effect: 'Add or remove an accessory from a profile using its catalog identifier. These commands do not put it on or take it off. An offline detach request can target the controller even with an identifier.', note: 'Unreleased', link: ['Managed attachments', '/getting-started/menu-structure/devices/#managed-attachments'] },
      { id: 'name-command', aliases: ['less-than-controller_name-greater-than-less-than-command-greater-than'], link: ['Controller models', '/kor-controllers/overview/'], syntax: ['!<name> <command>'], effect: 'Run a function offered by the named controller. Use its actual command name. Check the model guide for supported actions.' },
      { id: 'name-resize', aliases: ['less-than-controller_name-greater-than-resize', 'older-spellings'], syntax: ['!<name> resize'], effect: 'Save the controller’s current dimensions after resizing it. Replace <name> with the controller’s command name. For Helix, use !helix size.', link: ['Saving size and position', '/kor-controllers/overview/#position-saving'] },
      { id: 'helix-vent', syntax: ['!helix vent'], effect: 'Vent a running Helix. Heat can affect nearby KOR units within 5 m. Check your temperature and wait for the vents to close before repeating.', note: 'Helix only', link: ['Venting and heat', '/kor-controllers/helix/#vent-heat'] },
      { id: 'size', syntax: ['!helix size'], effect: 'Save the Helix controller’s current dimensions after resizing it.', note: 'Helix only', link: ['Helix fitting instructions', '/kor-controllers/helix/#save-the-new-size'] },
      { id: 'spark', syntax: ['!spark'], effect: 'Trigger a spark effect on a compatible controller. The appearance and sound depend on the model.' },
    ],
  },
  {
    id: 'ownermaster-commands', name: 'Serial channel and operators',
    context: 'The wearer can use the unit’s serial channel. For another resident, KOR checks the active profile’s Master assignment or a current Owner grant. A Basic or Power grant alone is insufficient. Button permissions still apply. The serial channel only reaches a subset of chat commands.',
    guide: ['Permissions and recovery', '/getting-started/rlv-ownership-functions/'],
    entries: [
      { id: 'serial-menu', syntax: ['/1234 menu'], effect: 'Open the unit menu without redirected chat. Substitute the unit’s actual serial suffix. A running unit also accepts the menu subcommands above.' },
      { id: 'serial-boot', syntax: ['/1234 boot', '/1234 boot quiet', '/1234 boot silent', '/1234 boot verbose'], effect: 'Attempt boot from Offline using the same power checks as !boot. Choose quiet or silent for fewer notices, or verbose for detailed notices.' },
      { id: 'say', syntax: ['/1234 say <text>'], effect: 'Speak through the running unit at normal local range. Core and speech restrictions still apply.' },
      { id: 'whisp', syntax: ['/1234 whisp <text>', '/1234 w <text>'], effect: 'Use the unit’s whisper range. Anyone nearby can hear the output.' },
      { id: 'shout-owner', aliases: ['shout-1'], syntax: ['/1234 shout <text>', '/1234 s <text>'], effect: 'Make the unit speak over the wider shout range.' },
      { id: 'relay', syntax: ['/1234 relay'], effect: 'An authorized operator can open the guarded control dialog. A wearer typing a safeword after relay is requesting release instead.' },
      { id: 'shutdown-owner', aliases: ['shutdown-1'], syntax: ['/1234 shutdown'], effect: 'Ask a running unit to shut down immediately. Coordinate with the wearer before doing this.' },
    ],
  },
  {
    id: 'technical--advanced', name: 'Diagnostics and updates',
    context: 'Use a private display when checking sensitive details. Stop a live monitor when finished. A device message can change equipment settings.',
    guide: ['Help and updates', '/overview/need-help/#update-a-controller'],
    entries: [
      { id: 'id', syntax: ['!id'], effect: 'Show the controller ID in owner chat. Your account serial is on Profile.' },
      { id: 'status', link: ['Report fields', '/getting-started/menu-structure/report/'], syntax: ['!status'], effect: 'Whisper the report nearby, including weather, available power information and connected device names. For a private check use Diagnostics.' },
      { id: 'update', link: ['Update instructions', '/general-information/updating-the-system/#lsl-script-updates'], syntax: ['!update', '!update force'], effect: 'At the KOR Main Store in the Koishuma region, search for the update satellite. Force repeats the request on a current unit. Wait for the list of updated scripts.' },
      { id: 'watch-lightbus', syntax: ['!watch lightbus', '!watch bus', '!watch light'], effect: 'Show live device messages in owner chat. Try one action and look for the device response.' },
      { id: 'unwatch-lightbus', syntax: ['!unwatch lightbus', '!unwatch bus', '!unwatch light'], effect: 'Stop the live device traffic display.' },
      { id: 'watch-acs', syntax: ['!watch acs', '!unwatch acs'], effect: 'Start or stop live ACS messages in owner chat. Repeat the action once between these commands.' },
      { id: 'lightbus-stats', syntax: ['!lightbus stats', '!light stats', '!bus stats'], effect: 'Announce the combined message count from the owner and public listeners in nearby chat. For a private traffic check, use Diagnostics → History → Input activity.' },
      { id: 'lightbus', syntax: ['!lightbus <message>', '!bus <message>', '!light <message>'], effect: 'Process and forward a device message on the private Light Bus. Supply the equipment’s actual payload. The word lightbus alone sends nothing.' },
      { id: 'lightbus-pub', syntax: ['!lightbus pub <message>', '!lightbus public <message>', '!light pub <message>', '!light public <message>', '!bus pub <message>', '!bus public <message>'], effect: 'Send a supported device message on the public bus. Other equipment may receive it. Keep private values out of the payload.' },
      { id: 'set-account', syntax: ['!set account <key> <value>', '!set user <key> <value>'], effect: 'Store a user-defined account value. Use a single word for the key. This replaces any value at that key. A feature must read it for it to have a visible effect.', note: 'Advanced' },
      { id: 'load-config', syntax: ['!load config'], effect: 'Replace the saved controller configuration with the config notecard. The Loaded notice counts parsed settings as lines. Blank lines and # comments are skipped. The last value for a repeated key wins. Running services may need reinitialization.', note: 'Advanced' },
    ],
  },
  {
    id: 'fluids', name: 'Reservoirs and components',
    context: 'Fluid simulation requires both the service and the active profile to enable fluids. The controller owns the reservoirs. The active profile owns the components. Stored readings can appear with simulation off.',
    guide: ['Coolant and lubricant', '/general-information/fluid-processing/'],
    entries: [
      { id: 'reservoir-list', syntax: ['!reservoir list', '!reservoirs list'], effect: 'List tanks and readings in owner chat. Appending --output local shares the results nearby.' },
      { id: 'component-list', syntax: ['!component list', '!components list'], effect: 'List profile components with IDs, types, capacity and rates in owner chat. Appending --output local shares those details nearby.' },
      { id: 'component-fluids', syntax: ['!component fluids'], effect: 'Show the fluids in each component of your active profile. The owner chat report gives amounts in mL and leaves fluid levels unchanged.', link: ['Check components', '/general-information/fluid-processing/#add-a-component-or-change-the-rate'] },
    ],
  },
  {
    id: 'widgets', name: 'Widgets', unreleased: true,
    context: 'Limited testing only. Use revision IDs. You can manage installs offline. A widget runs after boot. Check the active profile and the creator before installing.',
    guide: ['Notecard widgets', '/general-information/widgets/'],
    entries: [
      { id: 'weathercheck', syntax: ['!weathercheck'], effect: 'Print the ambient temperature and increment the example widget’s counter. Requires the Weather Monitor example installed and running.', note: 'Example widget', link: ['Install the example', '/development-docs/example-scripts/#write-a-weather-widget'] },
      { id: 'widget-list', syntax: ['!widget list'], effect: 'List revisions installed on this profile and check which can run.' },
      { id: 'widget-install', syntax: ['!widget install <id>'], effect: 'Install a published revision on the current profile.' },
      { id: 'widget-uninstall', syntax: ['!widget uninstall <id>'], effect: 'Stop using that revision on this profile. Other installs stay in place.' },
      { id: 'widget-load', syntax: ['!widget load <name>'], effect: 'Upload and install your draft. For widget.Weather Monitor type !widget load Weather Monitor with no quotes. A new draft can move existing installs and pause them for other people.', note: 'Creator' },
      { id: 'widget-mine', syntax: ['!widget mine'], effect: 'List your uploads across profiles.' },
      { id: 'widget-users', syntax: ['!widget users <id>'], effect: 'See which profiles have installed your revision. Keep owner information private.', note: 'Creator' },
      { id: 'widget-draft', syntax: ['!widget status <id> draft', '!widget status <id> review'], effect: 'Keep a revision available to the creator only. Draft warnings include additional testing detail.', note: 'Creator' },
      { id: 'widget-publish', syntax: ['!widget status <id> publish'], effect: 'Make this revision available to other testers with widget access. Share the published ID.', note: 'Creator' },
      { id: 'widget-disable', syntax: ['!widget status <id> disable'], effect: 'Pause the revision for everyone while retaining installs.', note: 'Creator' },
      { id: 'widget-remove', syntax: ['!widget remove <id>'], effect: 'Delete the revision and all installs for everyone. To remove just your own install use uninstall.', note: 'Deletes for everyone' },
    ],
  },
];
