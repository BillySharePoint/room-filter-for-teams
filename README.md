# Room Filter for Microsoft Teams

Not affiliated with or endorsed by Microsoft. Microsoft Teams is a trademark of Microsoft.

A small Edge/Chrome extension for shared room computers that all use one Teams account.
Each computer shows its own room channel and hides the teams, channels and parts of the
Teams screen it doesn't need.

- Works with Microsoft Teams on the web: `teams.cloud.microsoft` and `teams.microsoft.com`.
- Choices are saved in the browser on that computer (`chrome.storage.local`), so they stay after
  the browser is closed or the computer restarts. Nothing is sent anywhere.
- Only permission: `storage`. No network access, no background script, no code inside the
  Teams page itself (it only adds a style sheet).
- It does not handle notifications. The room computers don't use Teams notifications.

## Install

From the Chrome Web Store (link to follow), or for testing:

### Load unpacked

1. Open `edge://extensions`.
2. Turn on **Developer mode** (bottom left).
3. Click **Load unpacked** and choose this `teams-room-filter` folder.
4. Pin the extension to the toolbar (puzzle-piece icon › pin).

After changing any file, click **Reload** on the extension card, then reload the Teams tab.

## Set up a room

1. Open Teams in Edge and sign in. Use **one** Teams tab.
2. Go to **Chat** and expand **Teams and channels** and every team, so the extension can read the
   whole list.
3. Click the extension icon. Every team and channel it found is listed.
4. Click **Set as room** next to the computer's channel. That channel and its team are always
   shown; every other channel in the same team is hidden.
5. Switch off anything else the computer shouldn't show. A switch that is on means shown; off
   means hidden. **Show all** and **Hide all** work per team.
6. Under **Simplify Teams**, switch off the parts of the screen the room doesn't need:
   "See all your teams", Communities, Quick views, Copilot, Favorites, Chats, the filter buttons,
   the left app bar, and in the channel header the extra tabs (Page, Notes, …), "Add a tab (+)"
   and "Meet now". Conversation and Shared always stay. **Hide all** there is the usual choice for a room computer.
7. **Show everything** undoes all of it.

## Limits

- This is about what's on screen, **not** access control. Hidden channels still appear in
  search and links, and every room's account can still open every channel.
- If Microsoft changes the Teams web page, an item may stop being hidden. Nothing breaks; it
  just shows again. The selectors were checked against the Teams web page on 17 Dec 2026
  (`src/hide.js`).
- The "Download the new Teams desktop app" banner isn't hidden; close it with its X.
- Anyone at the computer can change the choices, and the test install needs Developer mode
  (see Deployment).

## Deployment (many computers)

Developer mode lets anyone on the computer load any extension into the browser that holds the
shared Microsoft 365 session. For the real rollout:

1. Publish the extension to the Chrome Web Store or Edge Add-ons as an **unlisted** item.
2. On each computer, set Edge policies (registry `HKLM\SOFTWARE\Policies\Microsoft\Edge`):
   - `ExtensionInstallForcelist`: this extension, so staff can't turn it off or remove it.
   - `ExtensionDeveloperModeSettings` = 1 (developer mode not allowed).
3. Until then, keep the folder where staff can't edit it (for example under `C:\Program Files`).

Rollback: remove those policy values and the extension.

## Tests

```
node --test test/hide.test.js
```

## Privacy

See [docs/privacy](docs/privacy/index.html). The extension collects and sends nothing.

## Licence

MIT, see [LICENSE](LICENSE).
