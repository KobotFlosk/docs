---
audience: end-user
summary: Name your unit, change its colors and pronouns, switch profiles and load speech notecards.
---

# Your account and profiles

Your **account** follows your Second Life avatar. Its serial stays the same when you change profiles. A **profile** gives the unit its current name, appearance, [trusted users](access-and-follow.md), [fluid components](fluid-processing.md) and [installed widgets](widgets.md). You can use different profiles on the same controller.

## Change the unit's identity

In the [browser](dashboard.md), select your avatar beside the bell to open the **Account menu**, then choose **Profile**. This edits the active profile. To work on another identity, [switch profiles](#create-or-switch-profiles) first. Check **Account** and **Serial** on the preview card before editing.

1. Enter both **Name** (up to 45 characters) and **Label** (up to 64). The name identifies the profile in the selection list. The label takes priority as the unit's designation. For example, a profile named *Sable* with the label *Hangar 3* shows **Hangar 3** on the controller's main menu.
2. Choose **Gender**. KOR uses **Male** (he), **Female** (she), **Inanimate** (it) or **Neuter** (they) in speech that includes pronoun placeholders.
3. Under **Unit colors**, use a picker or enter a value like `#54e4fa` for each of the four colors. The browser previews changes as you edit. Controller models can use different color slots. The dashboard adjusts contrast so labels and charts stay readable.
4. Choose **Save changes** and look for **Profile updated**. **Reset** discards unsaved edits. If the form says **Read only**, check the active profile's [Master](access-and-follow.md) and your browser connection.

In Second Life, open **Manage → Designation** to change **Name** or **Label** separately. To return to the automatic designation, enter a single space for **Label**. KOR then shows the name followed by the serial, or *KOR Unit* with the serial if there is no name. **Manage → Color** changes one slot at a time. **Manage → Gender** changes the pronouns.

## Create or switch profiles

With the unit running and [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat) active, type `!menu profiles` in local chat. The plural matters. `!menu profile` opens settings for the current profile.

- Choose **Create** and enter a distinct name to create and activate a profile. Give it a name you haven't used before, even if you renamed the earlier profile.
- To switch back, choose the number for another profile, check its name and key, then choose **Activate**. The current profile shows **(Active)** and has no Activate button.
- Reopen **Profile** to check the current identity before editing. Review the operator list when switching. The controller's reservoirs stay with the controller, while the components that feed them can change.

## Choose a persona or speech filter

A **persona** gives you named lines of speech. A **filter** changes words in ordinary redirected speech. Both selections apply across profiles on your account. Loading another card of the same kind replaces the earlier selection.

For example, place a notecard named `persona.Dock` in the controller's inventory with these two lines.

```text
.ready|Ready for departure.
.status|All systems online.
```

1. In the browser, open **Controller → Storage → Refresh Storage** and look for the full name `persona.Dock`.
2. Choose **Settings → Personas**. Look for **Dock** and choose **Load** beside it. If the list is out of date, choose **Refresh Personas**. You can also select **Core → Personas → Dock** on the running controller.
3. **Persona requested** means the request was sent. Wait for the in-world activation message, then type `.ready` with chat redirection active. Include the dot and match the spelling exactly. KOR speaks the line in local chat.

For a filter, use a separate card named `filter.Dock` containing `hello|Greetings`. Select **Core → Filters → Dock**. Saying *hello crew* through KOR now produces *Greetings crew*. Persona shortcuts use their own text and skip word replacement. If speech stops, check that the unit is running, [Core and the speech controls](systems.md#filters-and-personas) are on and chat redirection is active.

[Getting started](getting-started.md) · [Operator access](access-and-follow.md) · [Player handbook](README.md)
