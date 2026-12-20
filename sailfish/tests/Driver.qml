import QtQuick 2.0
import Sailfish.Silica 1.0
import Sailfish.WebEngine 1.0
import "web"
import "web/rules.js" as Rules

// Drives InstaBan's pages on the stub toolkit: the URL wall, the locked
// viewer and the page-to-QML messages. Run by tests/smoke.py.
Item {
    property int step: 0
    property var chat: null
    property var viewer: null
    property var opened: []

    function check(ok, what) { tester.check(!!ok, what) }
    function ig(path) { return "https://www.instagram.com" + path }
    function say(view, msg) { view.recvAsyncMessage("instaban:msg", { json: JSON.stringify(msg) }) }
    function top() { return PageStackStub.currentPage() }

    Connections {
        target: Scripts
        onExternalRequested: opened.push(url)
    }

    Timer {
        interval: 120
        repeat: true
        running: true
        onTriggered: {
            var S = PageStackStub
            switch (step++) {
            case 0:
                Scripts.openForReal = false
                chat = top()
                check(chat && chat.webView, "chat page is up")
                check(chat.webView.url.toString() === Rules.INBOX, "starts on the inbox")
                check(chat.webView.frameScripts.length === 1 && chat.webView.frameScripts[0].indexOf("framescript.js") > 0, "frame script loaded")
                check(chat.webView.listeners.indexOf("instaban:msg") >= 0, "listening for page messages")
                check(String(WebEngineSettings.prefs["general.useragent.override"]).indexOf("Firefox") > 0, "user agent set")
                check(chat.onHub, "button bar shows on the inbox")
                tester.grab("01-inbox")
                break
            case 1:
                check(Scripts.ready, "scripts loaded")
                var injected = chat.webView.scripts.length ? chat.webView.scripts[chat.webView.scripts.length - 1] : ""
                check(injected.indexOf('window.__instabanMode="main"') > 0, "main mode injected")
                check(injected.indexOf("function route(") > 0, "rules injected")
                check(injected.indexOf("instaban:msg") > 0, "bridge injected")
                check(injected.indexOf("instaban-style") > 0, "shared inject.js injected")
                check(injected.indexOf(".pragma") < 0, "pragma stripped")
                chat.webView.navigate(ig("/"))
                break
            case 2:
                check(chat.webView.url.toString() === Rules.INBOX, "home feed sends you to the inbox")
                check(!chat.toast.shown, "no toast for the root")
                chat.webView.navigate(ig("/explore/"))
                break
            case 3:
                check(chat.toast.shown && chat.toast.text === chat.blockedText, "explore is blocked with a toast")
                check(chat.webView.url.toString() === Rules.INBOX, "bounced back from explore")
                tester.grab("02-blocked")
                chat.webView.navigate(ig("/direct/t/1234/"))
                chat.webView.navigate(ig("/someone/"))
                break
            case 4:
                check(chat.webView.url.toString() === ig("/direct/t/1234/"), "profile bounced back to the chat")
                check(!chat.onHub, "button bar hidden inside a chat")
                chat.webView.navigate(ig("/reel/ABC123/?igsh=x"))
                break
            case 5:
                check(S.depth === 2, "shared reel opens the viewer")
                viewer = top()
                check(viewer.lockedKey === "reel/ABC123", "viewer locked to the reel")
                check(chat.webView.url.toString() === ig("/direct/t/1234/"), "chat stays where it was")
                check(viewer.webView.frameScripts.length === 1, "viewer frame script loaded")
                tester.grab("03-viewer")
                viewer.webView.navigate(ig("/reels/XYZ789/"))
                break
            case 6:
                check(viewer.toast.shown && viewer.toast.text === viewer.doomText, "next reel is doom")
                check(Rules.sharedKey(viewer.webView.url.toString()) === "reel/ABC123", "snapped back to the sent reel")
                var vinjected = viewer.webView.scripts.length ? viewer.webView.scripts[viewer.webView.scripts.length - 1] : ""
                check(vinjected.indexOf('window.__instabanLocked="reel/ABC123"') > 0, "viewer mode injected with its item")
                viewer.webView.navigate(ig("/reels/ABC123/"))
                viewer.webView.navigate(ig("/reel/ABC123/liked_by/"))
                break
            case 7:
                check(viewer.webView.url.toString() === ig("/reels/ABC123/"), "same reel allowed, likes page bounced")
                say(viewer.webView, { fn: "back" })
                break
            case 8:
                check(S.depth === 1, "back closes the viewer")
                say(chat.webView, { fn: "openShared", url: ig("/p/POST1/") })
                say(chat.webView, { fn: "openShared", url: ig("/p/POST1/") })
                break
            case 9:
                check(S.depth === 2, "shared post opens once")
                viewer = top()
                viewer.webView.navigate(ig("/direct/inbox/"))
                break
            case 10:
                check(S.depth === 1, "going to Direct from the viewer closes it")
                say(chat.webView, { fn: "openShared", url: ig("/explore/") })
                say(chat.webView, { fn: "open", url: "https://example.com/page" })
                say(chat.webView, { fn: "open", url: ig("/explore/") })
                say(chat.webView, { fn: "open", url: "intent://evil" })
                break
            case 11:
                check(S.depth === 1, "a non-shared link never opens the viewer")
                check(opened.length === 1 && opened[0] === "https://example.com/page", "only real outside links open in the browser")
                chat.webView.navigate("https://l.instagram.com/?u=https%3A%2F%2Fexample.org%2Fa%3Fb%3D1&e=AT0")
                break
            case 12:
                check(opened[opened.length - 1] === "https://example.org/a?b=1", "link shim unwrapped to the browser")
                check(chat.webView.url.toString() === ig("/direct/t/1234/"), "and the chat stays put")
                say(chat.webView, { fn: "go", where: "activity" })
                break
            case 13:
                check(chat.webView.url.toString() === Rules.ACTIVITY, "notifications page opens")
                check(chat.onHub, "button bar on notifications")
                tester.grab("04-activity")
                say(chat.webView, { fn: "back" })
                break
            case 14:
                check(chat.webView.url.toString() === ig("/direct/t/1234/"), "back walks the history")
                say(chat.webView, { fn: "blocked" })
                check(chat.toast.shown && chat.toast.text === chat.blockedText, "blocked message shows the toast")
                chat.webView.navigate("https://www.facebook.com/login/")
                break
            case 15:
                check(chat.webView.url.toString() === "https://www.facebook.com/login/", "Meta login pages allowed")
                chat.webView.navigate("https://news.example.net/")
                break
            case 16:
                check(opened[opened.length - 1] === "https://news.example.net/", "other sites go to the browser")
                check(chat.webView.url.toString() === "https://www.facebook.com/login/", "and the window goes back")
                tester.done()
                break
            }
        }
    }
}
