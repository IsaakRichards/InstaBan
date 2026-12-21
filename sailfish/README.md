# InstaBan for Sailfish OS

<img src="icons/256x256/harbour-instaban.png" width="96" align="right" alt="InstaBan icon">

The Commodore Callback 8020 port of InstaBan: Instagram Direct, and nothing
else. Same rules as the Android app, rebuilt on the Sailfish WebView, and
driven by the d-pad and keypad as well as touch.

- **The wall**: only Direct, notifications and the login/2FA pages load.
  The feed, explore, reels, profiles and the rest bounce you back with
  "Only messages live here". Links are checked as you tap them, and the
  window's address is watched for Instagram's in-page jumps.
- **Things friends send** open one at a time in a locked viewer (with a ✕
  bar at the top). The next reel, "more reels", someone else's story, likes
  and comments pages are all refused. Back returns to the chat.
- **Watch only**: the very same `inject.js` as Android hides the feed tabs,
  the like/comment/repost buttons and the comment box, and swallows
  double-tap likes.
- **Notifications**: the bar at the bottom of the inbox has Messages,
  Notifications and Reload.
- Links people send you open in the phone's browser.

## Keys

| Key | In a list or page | While typing |
| --- | --- | --- |
| d-pad | moves the blue highlight (scrolls at the end) | left/right move the cursor; up/down leave the box |
| OK / Enter | taps the highlight; on a text box, starts typing | sends as usual |
| Back / Backspace / Esc | closes a pop-up, else goes back (closes the viewer) | Backspace deletes; Esc leaves the box |
| 1 / 2 | inbox / notifications | typed as usual |

## Install

Every push to `main` that touches `sailfish/` (or the shared `inject.js`)
builds a release tagged `sailfish-v…`. Download the `.rpm` from
[Releases](../../releases) and open it on the phone (allow untrusted
software in Settings), or run:

```sh
devel-su pkcon install-local harbour-instaban-*.noarch.rpm
```

It's pure QML run by `sailfish-qml`, so one noarch package fits every phone.
The package asks only for what every Sailfish phone already has. The web
engine it shows Instagram in (Sailfish WebView) comes with the Sailfish
Browser and is far too big to bundle; if it's missing, the app says so.

## Layout

| Path | What |
| --- | --- |
| `qml/harbour-instaban.qml` | the window; sets a Firefox-for-Android user agent |
| `qml/pages/ChatPage.qml` | the main window and URL wall (`MainActivity.kt`) |
| `qml/pages/ViewerPage.qml` | the locked single-item viewer (`ViewerActivity.kt`) |
| `qml/web/rules.js` | where it may go (`Rules.kt`); used by QML and injected into the page |
| `qml/web/sailfish.js` | page side: the `InstaBan` bridge, link wall, d-pad |
| `qml/web/framescript.js` | carries page messages to QML |
| `../app/src/main/assets/inject.js` | the shared cosmetic layer, copied in by the package |
| `tests/` | page tests (jsdom) and a smoke test on stand-in Silica/WebView |

## Building by hand

```sh
rpmbuild -bb sailfish/rpm/harbour-instaban.spec --define "_srcdir $PWD/sailfish"
(cd sailfish/tests && npm install --no-save jsdom@24) && node --test sailfish/tests/page.test.js
pip install PyQt5 && QT_QPA_PLATFORM=offscreen python3 sailfish/tests/smoke.py
```

## Limits

- No push notifications, as on Android. Open the app to check messages.
- The tests run on stand-ins, not the real Gecko engine. If Instagram turns
  the WebView away as an old browser, change `userAgent` in
  `qml/harbour-instaban.qml`.
