---
audience: end-user
summary: Decide who can operate your unit, manage a Master, review teleport tethers and start or stop following someone.
---

# Operators, ownership and following

An **operator** can use controls on the active [profile](account-and-profiles.md). **Follow** moves the unit after a chosen resident. You can follow someone without making them an operator. An **Owner** grant can also let the viewer automatically accept that resident's teleport offers.

## Choose an access level

| Choice | What it grants |
| --- | --- |
| **Basic** | Ordinary unit menus, including controls that change the unit. A **Revoke** button can appear when the user accesses it. |
| **Power** | Ordinary menu access. KOR also uses this level for its **15 Minute** approval. A Power grant you add yourself can be permanent. |
| **Owner** | Can manage the user list and use the serial channel. With RLV, KOR can add a teleport tether for this operator. |
| **Master** | Transfers control of the active profile to one person. You give up your usual owner access. The browser can become read-only for you. |

If you only want to give someone access to ordinary controls, start with **Basic**. Assign **Master** only if you intend to hand over control.

## Add, change or remove an operator

In the browser, go to **Settings → Operators**. If you already have operators, their portraits on **Dashboard → Operators** also open this page. Use the full **Trusted operators** list to check levels and expiration times.

1. Select **Add nearby**. The scan covers 20 m and skips people already on the list.
2. Check **Nearby user**, choose **Access level** and optionally set a future expiration in your local time. Leaving the field blank grants access without an expiration.
3. Select **Add operator**, review the list and choose **Save changes**. Wait for **Operators updated**. **Reset** discards pending edits.
4. To change an existing level, use the selector next to the name. To withdraw access, select the trash icon. Save and reopen **Operators** to verify the list. To replace an expiration, remove and save the entry first, then add the resident again.

In Second Life, use **Manage → Users → Add User** to choose a resident within 15 m. **Manage → Users → List Users** shows only entries without an expiration. Selecting a name there removes it. **Report** inside that list announces those entries in nearby chat. **Clear Users** targets the whole list, so check the saved list again after using it.

Expiration checks vary by control. If access needs to end now, remove the entry explicitly. For an Owner, also check [the tether](#check-teleport-tethers).

## Respond to an access prompt

**Manage → Users → Consent** controls who can ask for access. With consent **on**, a new visitor can prompt you unless blacklisted. With it **off**, only whitelisted visitors can prompt you. These lists apply across your account. Existing grants are separate.

When a prompt appears, check the resident's identity. You have 20 seconds to respond.

- **One Time** lets the current request proceed. Use **Revoke** when offered to end that access. It can last beyond a single button press.
- **15 Minute** adds a temporary Power entry. **Permanent** grants **Owner** access.
- **Blacklist** denies the request and adds the resident to the blacklist. **Whitelist** lets the current request proceed and allows future prompts under the whitelist policy.

Open **Blacklist** or **Whitelist** under **Users** and select an entry to remove it.

## Assign or leave a Master

When no other Master is assigned, the wearer can choose **Manage → Users → Add User**, select a resident and choose **Master**. Read the confirmation and check the name before accepting. This changes who controls the profile. Adding an **Owner** instead keeps your own control.

To end the assignment as the wearer, use `!go-rogue` with [chat redirection](rlv-and-relay.md#check-the-viewer-and-chat) active and confirm. KOR clears the Master assignment and sends the former Master an instant message. Check **Operators** separately for any remaining grants.

## Check teleport tethers

With [RLV](rlv-and-relay.md) active, KOR asks the viewer to accept teleport offers automatically from current **Owner** operators. After changing that list, reconnect the HUD so it can recheck the tethers. In **Settings → RLV → Active restrictions**, look for `@accepttp` with the resident's ID. Removing an operator and stopping Follow are separate actions.

## Follow someone nearby

1. In the [browser](dashboard.md), choose **Controller → Sensory → Refresh Sensory**. The scan covers 20 m. Check the resident’s name and ID before choosing **Follow**.
2. Look for the **Following** row. It keeps the target's ID even if the name drops out of range.
3. Choose **Stop following** and check that the row disappears. If the in-world **Follow** menu still shows a target instead of nearby names, choose **Unfollow** there and reopen the menu.

In-world, choose **Follow** on the running unit's main menu and select someone within 15 m. KOR tells that resident you are following. Reopen **Follow → Unfollow** to stop before choosing another target.

[Account and profiles](account-and-profiles.md) · [Subsystems](systems.md) · [Player handbook](README.md)
