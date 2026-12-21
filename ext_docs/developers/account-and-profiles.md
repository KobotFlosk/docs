---
audience: developer
summary: Resolve the active profile, trace browser and controller identity changes, and follow account-wide speech settings.
---

# Account identity, profiles and speech

The account identifies the Second Life agent and owns the serial. The controller supplies the active profile key. [ProfileRepositoryImpl::fetchProfileByKey()](../../src/classes/repos/ProfileRepositoryImpl.php) looks up the pair `(account, key)`, backed by a unique constraint on `kor_profiles(p_account_id, p_key)`. The numeric profile ID, agent UUID and controller ID serve different purposes.

## Choose the UI path

| Task | Browser | In-world entry point |
| --- | --- | --- |
| Edit the active identity | **Account menu → Profile → Save changes** at `/profile` | Touch the running controller → **Manage** → **Designation**, **Color** or **Gender**. |
| Activate another identity | Verify the new identity under **Profile** after the switch. | `!menu profiles` → profile number → **Activate**. The singular `!menu profile` opens **Manage**. |
| Use a speech card | **Controller → Storage** shows the full name. **Settings → Personas → Load** removes the prefix for display only. | **Core → Personas** or **Core → Filters**. Filters have no browser load action. |

## Resolve or activate a profile

| Entry point | Effect |
| --- | --- |
| [OfflineState::on_account_created()](../../src/classes/states/OfflineState.php) | Generates the serial and adds a default profile. The last numeric serial segment is the command channel. |
| [ProfileHelper::fetchProfile()](../../src/classes/helpers/ProfileHelper.php) | Reads a supplied key or the controller's `VersionHelper` detail `key`, falling back to `toProfileKey('default')`. A miss returns `null`. |
| [AccountHelper::getProfile()](../../src/classes/helpers/AccountHelper.php) | Resolves that key, creates a missing profile transactionally and adds a `component.consumer` retainer on this creation path. Use the lookup above for reads that must avoid creation. |
| [ManageProfilesDialog](../../src/classes/prefabs/dialogs/ManageProfilesDialog.php) | `menu profiles` lists names by key. **Create** sets a key from the submitted name and activates immediately. **Activate** updates the object detail and pushes a description change to `system.main`. The active entry omits that button. **Remove** is absent from the rendered menu. |

`ProfileHelper::createProfile()` sets the initial key, primary color and both gender fields to their defaults, including `gender.neuter`. The account-created and explicit dialog paths call this factory directly and do not add a retainer. Keys derive from `dechex(crc32(name))`. Renaming leaves the key intact. Reusing an original creation name can conflict with the account's unique key even when its display name has changed.

Profile state includes `p_owner_key`, [trust rows](access-and-follow.md), components, fluid definitions, colors, profile settings and widget installs. [Reservoirs](fluid-processing.md) stay on the controller. Persona and filter mappings live in account settings.

## Read and edit the active identity

[InterfaceService](../../src/classes/services/InterfaceService.php) routes `interface-service` requests. A GET with `segments=account,profile` returns agent UUID, name, creation time and `details.{serial,designation}` under `account`. The `profile` object contains `id`, `name`, `label`, `owner`, `gender`, primary `color` and four ordered hex `colors`. The designation prefers the label, falling back to the profile name or `KOR Unit` followed by the serial in parentheses.

The browser's `src/app/profile/page.tsx` sends the full profile edit with `affect=settings` and then refreshes identity. This example sets a two-tone palette.

```json
{
  "profile": {
    "name": "Sable",
    "label": "Hangar 3",
    "gender": "gender.neuter",
    "colors": ["#153249", "#54e4fa", "#153249", "#54e4fa"]
  }
}
```

The browser requires trimmed, nonempty name and label with maxima of 45 and 64 characters. [ManageProfileDialog](../../src/classes/prefabs/dialogs/ManageProfileDialog.php) offers separate fields and accepts a space to clear the label. Both paths change the external gender. `ProfileHelper` maps its four enum cases to subject, object, possessive, absolute and reflexive pronouns.

`ProfileHelper::setColors()` maps array index 0 to the profile color and indices 1–3 to `colors.color-2` through `colors.color-4`. Secondary slots resolve profile setting → account setting → primary color. Both edit paths call `LightBusService::commandColor()` and `ControllerHelper::updateColors()`. The UI's `src/utils/profile-theme.ts` derives contrasting accents and chart traces without overwriting the stored values.

## Load speech notecards

[ManageMindDialog](../../src/classes/prefabs/dialogs/ManageMindDialog.php) lists `persona.` and `filter.` inventory separately, using the last dotted segment as the button label. Its **QT History** action opens the travel history dialog. The browser lists personas through `segments=storage&includes=persona.` and requests a load via POST with `segments=storage`, `action=persona` and the full `notecard` name. `InterfaceService::on_api_p()` delegates the segment response to `on_api_g()` with the original POST event. [StorageHelper](../../src/classes/helpers/StorageHelper.php) then queues the inventory read. The browser notification confirms the request. The in-world callback announces activation.

Each returned line supplies a trimmed key and value separated by `|`. The parser reads the first two fields, and later string keys overwrite prior values. Loading replaces the account's `notecard.persona` or `notecard.filter` map. This path differs from both general configuration parsing and [widget source](widgets.md).

[AbstractKorState](../../src/classes/states/AbstractKorState.php) looks up a complete, case-sensitive dot shortcut in the persona map. An optional `talk` entry supplies the voice sound. See [filters and personas](systems.md#filters-and-personas) for pronoun expansion, filter matching, interference and power use.

For a manual check, load the [sample cards](../players/account-and-profiles.md#choose-a-persona-or-speech-filter). Verify a dot shortcut, ordinary filtered text and the same mappings after a profile switch. Compare the new profile's widget list, trusts and identity separately from the account serial.

[Dashboard](dashboard.md) · [RLV and relay](rlv-and-relay.md) · [Developer reference](README.md)
