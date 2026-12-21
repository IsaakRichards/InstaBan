import QtQuick 2.0
import Sailfish.Silica 1.0
import Sailfish.WebView 1.0
import Sailfish.WebEngine 1.0
import "../components"
import "../web"
import "../web/rules.js" as Rules

// The main window: Instagram Direct and nothing else. The Sailfish twin of
// MainActivity.kt.
WebViewPage {
    id: page

    property alias webView: web
    property alias toast: toast
    property string lastViewerKey: ""
    property double lastViewerAt: 0
    readonly property bool onHub: Rules.isHub(web.url.toString())
    readonly property string blockedText: qsTr("Only messages live here")
    readonly property string doomText: qsTr("Just the one your friend sent. No scrolling on.")

    allowedOrientations: Orientation.All

    // Instagram only serves its full mobile site (and Direct) to browsers it
    // knows, so the WebView introduces itself as Firefox for Android.
    readonly property string userAgent:
        "Mozilla/5.0 (Android 14; Mobile; rv:128.0) Gecko/128.0 Firefox/128.0"

    Component.onCompleted: {
        WebEngineSettings.setPreference("general.useragent.override", userAgent,
                                        WebEngineSettings.StringPref)
    }

    function inject() {
        if (Scripts.ready) web.runJavaScript(Scripts.compose("main", ""))
    }

    function goBackOrInbox() {
        if (web.canGoBack) web.goBack()
        else web.load(Rules.INBOX)
    }

    // A friend sent a reel/post/story: show just that one, in the locked viewer.
    function openViewer(url) {
        var key = Rules.sharedKey(url)
        if (key === "") return
        var now = Date.now()
        if (key === lastViewerKey && now - lastViewerAt < 1500) return
        lastViewerKey = key
        lastViewerAt = now
        pageStack.push(Qt.resolvedUrl("ViewerPage.qml"), { sharedUrl: url })
    }

    // The URL wall. Instagram is a single-page app, so this also sees the
    // in-page jumps a tap on a tab makes, and bounces them back.
    function handleUrl(url) {
        var r = Rules.route(url, "main", "")
        switch (r.action) {
        case "allow":
        case "ignore":
            return
        case "inbox":
            web.load(Rules.INBOX)
            return
        case "viewer":
            openViewer(url)
            goBackOrInbox()
            return
        case "external":
            Scripts.openExternal(r.target)
            goBackOrInbox()
            return
        default:
            toast.show(blockedText)
            goBackOrInbox()
        }
    }

    function handleMessage(msg) {
        switch (msg.fn) {
        case "doom":
            toast.show(doomText)
            break
        case "openShared":
            openViewer(String(msg.url || ""))
            break
        case "open":
            if (Rules.route(String(msg.url || ""), "main", "").action === "external") Scripts.openExternal(String(msg.url))
            break
        case "blocked":
            toast.show(blockedText)
            break
        case "back":
            if (web.canGoBack) web.goBack()
            break
        case "go":
            web.load(msg.where === "activity" ? Rules.ACTIVITY : Rules.INBOX)
            break
        }
    }

    WebView {
        id: web
        anchors {
            top: parent.top
            left: parent.left
            right: parent.right
            bottom: bar.visible ? bar.top : parent.bottom
        }
        url: Rules.INBOX
        focus: true

        onViewInitialized: {
            web.loadFrameScript(Qt.resolvedUrl("../web/framescript.js"))
            web.addMessageListener("instaban:msg")
        }
        onRecvAsyncMessage: if (message === "instaban:msg") page.handleMessage(Scripts.parseMessage(data))
        onUrlChanged: page.handleUrl(url.toString())
        // Inject early too, so the feed tabs never flash on screen.
        onLoadProgressChanged: if (loadProgress > 30) page.inject()
        onLoadingChanged: if (!loading) page.inject()
    }

    Connections {
        target: Scripts
        onReadyChanged: page.inject()
    }

    // Instagram keeps its heart button on the (banned) home feed, so the
    // inbox gets its own bar. Hidden inside a chat, where the composer is.
    Rectangle {
        id: bar
        visible: page.onHub
        anchors {
            left: parent.left
            right: parent.right
            bottom: parent.bottom
        }
        height: Theme.itemSizeSmall
        color: Qt.rgba(0.11, 0.08, 0.16, 0.95)

        Row {
            anchors.centerIn: parent
            spacing: Theme.paddingLarge * 2

            IconButton {
                icon.source: "image://theme/icon-m-message"
                highlighted: web.url.toString().indexOf("/direct/") >= 0
                onClicked: web.load(Rules.INBOX)
            }
            IconButton {
                icon.source: "image://theme/icon-m-favorite"
                highlighted: web.url.toString().indexOf("/direct/") < 0
                onClicked: web.load(Rules.ACTIVITY)
            }
            IconButton {
                icon.source: "image://theme/icon-m-refresh"
                onClicked: web.reload()
            }
        }
    }

    Toast { id: toast }
}
