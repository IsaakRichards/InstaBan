# InstaBan

Instagram Direct, and nothing else. No feed, no stories, no reels, no explore, no profile browsing.

## How it works

InstaBan is a thin shell around Instagram's own website (`instagram.com/direct/inbox/`):

- **The wall (`MainActivity.kt`)**: every navigation is checked. Only `/direct/...`, the notifications page, and the login / 2FA / security-check pages are allowed. Tapping into the feed, reels, explore, a profile or a post gets bounced back with a "Only messages live here" toast. This also catches Instagram's in-page (pushState) navigation.
- **The curtain (`assets/inject.js`)**: hides the Home / Search / Reels / Create / Profile buttons and the "get the app" nags so you don't see the doors at all.
- **Notifications are allowed.** Tap the heart button on the inbox to see likes, comments, follows and mentions. Tapping one opens that single post in the locked viewer; profiles stay off-limits.
- **Things friends send you still work, but only one at a time.** Tap a shared reel, post or story and it opens alone in a locked viewer. Swiping to the next reel, "more reels", profiles, or a story auto-advancing to someone else's get bounced. Press back to return to the chat right where you were.
- **Watch only, no engagement.** In the viewer (and in-chat reel overlays) the like, comment and repost buttons, like counts, and comment box are hidden, double-tap-to-like is swallowed, and the comments/likes pages are blocked.
- If a reel opens inside the chat itself, a guard lets that one video play and pauses any other that starts (that's you swiping on), then closes the viewer if you keep trying.
- Links people send you in chats open in your normal browser.
- Photo sending, voice notes, downloads, and dark mode (follows the system) all work.

Because it uses the real website, you log in on Instagram's own page. InstaBan never sees your password and doesn't use any private API, which keeps the ban risk about as low as using Instagram in a browser.

## Sailfish OS (Commodore Callback 8020)

A port for Sailfish OS lives in [`sailfish/`](sailfish/), with the same wall and the same `inject.js`, plus d-pad and keypad control. It has its own pipeline: each push to `main` that touches it publishes a `sailfish-v…` release with a `.rpm`. See [sailfish/README.md](sailfish/README.md).

## Building

No Android Studio needed: every push to `main` builds the APK and publishes it under [Releases](../../releases). Grab the newest `InstaBan-*.apk`.

Locally: `gradle assembleRelease` with Gradle 8.14 and the Android SDK (API 35).

## Limits

- **No push notifications.** A web wrapper can't get Instagram's push. Open the app to check messages.
- Instagram changes its web markup often. If a feed button reappears, add a selector to the `HIDE` list in `inject.js`. The URL wall still stops it from working in the meantime.
