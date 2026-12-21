---
audience: end-user
summary: Check viewer support, configure chat and object permissions, identify active restrictions and release relay controls.
---

# Viewer RLV and the object relay

Open **Settings → RLV** in the [browser](dashboard.md). **Viewer RLV** shows whether your viewer can act on KOR's instructions. **RLV relay** lets other in-world objects send instructions through KOR. You can use KOR's own viewer features with the object relay off.

## Release relay restrictions

- In **Configuration**, turn off **Enable relay** and select **Save changes**. In-world, use **Manage → RLV** on a running unit and switch **Relay** off. This also stops new relay requests.
- To release current relay restrictions while leaving the relay enabled, use your **relay safeword**. With chat redirection active, type `!relay RED` if your word is still the default. Replace `RED` with your exact word, including capitalization.
- With redirection off, the wearer can use the unit's serial channel. For a serial ending in `-1234`, the example is `/1234 relay RED`. Check your own serial in **Profile**. Avoid typing the word into ordinary public chat.

Choose **Refresh** and check **Active restrictions**. The safeword ends temporary approvals and releases relay controls. It leaves saved decisions and KOR's own subsystem rules in place. A saved Allow or Public mode can permit new requests.

## Check the viewer and chat

| Status | What to check |
| --- | --- |
| **Detected** | The viewer answered KOR's version check. Check **RLV relay** separately to see whether objects can make requests. |
| **Unavailable** or **Waiting for RLV** | Allow time after login. If the status persists, enable RLV in a compatible viewer and reconnect the HUD. |
| **Stale** | The browser is showing an earlier reading. Select **Retry** before relying on it. |
| **Basic settings only** | This connection supports relay configuration but lacks the detailed restrictions, permissions and history views. |

In **Settings → RLV → Viewer RLV**, turn on **Chat redirection**. The switch takes effect immediately without **Save changes**. Wait for **KOR is routing chat and emotes** before trying [commands](command-line-tooling.md) or [persona shortcuts](account-and-profiles.md). If you see **Basic settings only**, this switch is unavailable. Check the [command channel](command-line-tooling.md#try-a-command) for an alternative. The relay's on/off setting is independent.

## Choose how objects ask

In **Settings → RLV → Configuration**, choose **Enable relay**, set **Access mode** and enter a **Relay safeword** made of letters A–Z or a–z, digits or underscores. Select **Save changes**. **Reset** discards unsaved edits. You can also change **Access** and **Safeword** under **Manage → RLV** in-world.

| Mode | When an object has no matching decision |
| --- | --- |
| **Simple** | Ask about that object. This is the default mode. |
| **Advanced** | Ask, then let you choose whether the decision covers an object, name, region, owner or creator when that information is available. |
| **Public** | Skip the prompt and allow the request. Matching denials still take priority. |

For a prompt, check the object name, ID and owner. Choose **Approve** or **Decline**, then **Temporary** or **Permanent**. In Advanced mode choose the scope as well. Complete the prompt within 60 seconds. To try a single charging dock, choose **Approve → Temporary → By Object** in Advanced mode. **By Owner** could cover other objects belonging to the same person.

Only the active profile's effective owner can edit the browser relay settings. A trusted operator with the **Owner** level can differ from the [Master](access-and-follow.md) who controls that profile.

## Find what is still affecting you

1. Open **Settings → RLV → Active restrictions**. The first five rules are visible. Choose **Show all** if there are more. Select an object's name or ID to filter the relay's **History**. **HUD** means KOR has no relay object listed for the rule.
2. Search **RLV relay → History** by object, owner or command. Expand an entry for its IDs. Use **Show more** to see older matches. The list shows up to 200 recent commands in UTC, newest first. It includes denied requests, so check the active list to see what actually took effect.
3. In **Permissions**, search saved decisions by name or ID. **Allow** and **Deny** change future requests immediately. The trash icon and **Remove permission** erase the decision so other permissions and your access mode apply. Removing a decision leaves existing restrictions in place.

In Second Life, touch the running controller and choose **Manage → RLV → Permissions** or **History**. The relay dialog displays your safeword, so keep it out of shared screenshots.

For example, if flight is still restricted after releasing a dock, check **Servos**. An offline unit also limits movement, vision, messaging and teleporting. [Boot the unit](getting-started.md) and check its [subsystem settings](systems.md). For automatic teleport acceptance, review [Owner tethers](access-and-follow.md#check-teleport-tethers).

[Player handbook](README.md)
