---
audience: end-user
summary: Install a published widget or load a notecard, check which revision your profile uses, and stop or share it.
---

# Use notecard widgets

A widget adds a reaction to your KOR unit. For example, a weather monitor might warn you when conditions turn wet. Other widgets can change power or integrity and send messages to [connected devices](light-bus.md). Choose a creator you trust.

Open **Account menu → Profile** in the [browser](dashboard.md) to check which profile you are using. Go to **Settings → RLV → Viewer RLV** and check [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat). Once KOR is routing chat, type `!widget list` in Second Life local chat to see installed revisions. You can also use `|` in place of `!`.

The browser's **Controller → Storage** lists notecards, including uninstalled ones. Use chat to install or manage widgets. **Settings → Personas → Load** is only for speech cards.

## Someone gave me a widget ID

1. Check that you're using the intended profile. Ask the creator for the **published revision ID** if you only know its name.
2. Type `!widget install <id>`. Replace `<id>` with the identifier, leaving off any brackets. Each revision has its own ID.
3. Type `!widget list` and check the name, ID and status. Installing the same ID twice leaves it in its original position.
4. Try the action the widget responds to. KOR picks up changes on its next run. You can manage your installs while KOR is offline, but you need to boot it before widgets respond.

To stop using the widget on this profile, type **`!widget uninstall <id>`**. You can install it again later if it is still available.

## I have a notecard

1. Put the notecard in the KOR object's inventory. For this example its name is `widget.Weather Monitor`.
2. Choose **Controller → Storage → Refresh Storage** and check for `widget.Weather Monitor`. Type `!widget load Weather Monitor`. Match the capitalization and spaces. Leave off the `widget.` prefix and any quotation marks.
3. Look for the confirmation with a new or existing ID. Loading saves a copy as **your draft** and installs it on this profile. You can try it privately before sharing it.
4. If you edit the notecard, send the load command again. Until then, KOR keeps using the saved copy. If you have already shared it, [check who will be affected](#share-or-pause-a-revision) first. If KOR rejects the card during validation, the previous copy stays unchanged.

Use `!widget mine` to see your uploads across profiles. Use `!widget users <id>` to see which profiles have an ID installed. This list can include the profile label and owner key, even if the widget is currently inactive.

## Share or pause a revision

Only the person who uploaded a revision can change its status. Replace `<id>` with the ID from `!widget mine`.

| Command | Who can run this revision? |
|---|---|
| `!widget status <id> draft` | Only you. Warnings include extra detail to help you test changes. |
| `!widget status <id> review` | Only you. Other residents cannot install it yet. |
| `!widget status <id> publish` | Anyone who installs it. Share this ID with other players. |
| `!widget status <id> disable` | Nobody. Installs remain in place so you can turn it back on later. |

**Check who uses your widget before you load an update.** Reloading an existing draft keeps its ID. If you have no draft for that card, loading it creates a new draft and moves every install of the latest revision to the new ID. Other residents keep their place in the list but the widget stops running for them until you publish the new draft. To test separately, use a different notecard name.

Use `!widget remove <id>` only if you want to **delete that revision for everyone**. It also clears every install of that ID. Use `uninstall` to stop it on just your profile.

## A widget is quiet or shows a warning

| What you see | What to check |
|---|---|
| No widgets respond | Check that your unit has booted and that `!widget list` shows installs for the active profile. |
| `(not running)` after the status | This revision's status prevents you from running it. If a published widget changed to Draft or In Review, ask the creator about the update. |
| The same name appears twice | KOR tries eligible widgets in list order. Only the first one it selects under that name gets to respond. Uninstall the ID you no longer want. |
| A widget is listed but never responds | Check which event triggers it. Large widgets can leave too little room for a later one. Try uninstalling unused widgets. |
| An install fails | Check the ID and status with the creator. Each profile can have up to 32 installs. |
| A load or execution warning appears | Save the widget name, ID, warning and what you were doing. Pass those to the creator. A single failed action usually leaves other widgets running. A combined limit warning means KOR skipped the remaining widget work for that run. |

[Player handbook](README.md)
