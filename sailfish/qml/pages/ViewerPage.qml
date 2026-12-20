import QtQuick 2.0
import Sailfish.Silica 1.0
import Sailfish.WebView 1.0
import "../components"
import "../web"
import "../web/rules.js" as Rules

// Shows exactly one thing a friend sent you: one reel, one post, one story.
// Swiping to the next reel, "more reels", profiles, or a story advancing to
// someone else's all get bounced. Back returns to the chat, untouched.
// The Sailfish twin of ViewerActivity.kt.
WebViewPage {
    id: page

    property string sharedUrl: ""
    readonly property string lockedKey: Rules.sharedKey(sharedUrl)
    property alias webView: web
    property alias toast: toast
    property bool closing: false
    readonly property string doomText: qsTr("Just the one your friend sent. No scrolling on.")

    allowedOrientations: Orientation.All

    function close() {
        if (closing) return
        closing = true
        pageStack.pop()
    }

    function inject() {
        if (Scripts.ready && lockedKey !== "") web.runJavaScript(Scripts.compose("viewer", lockedKey))
    }

    function handleUrl(url) {
        var r = Rules.route(url, "viewer", lockedKey)
        switch (r.action) {
        case "allow":
        case "ignore":
            return
        case "close":
            close()
            return
        case "external":
            Scripts.openExternal(r.target)
            break
        default:
            toast.show(doomText)
        }
        if (web.canGoBack) web.goBack()
        else web.load(sharedUrl)
    }

    function handleMessage(msg) {
        switch (msg.fn) {
        case "open":
            if (Rules.route(String(msg.url || ""), "viewer", lockedKey).action === "external") Scripts.openExternal(String(msg.url))
            break
        case "back":
        case "go":
            close()
            break
        default:
            // doom, blocked, and taps on any other shared item: stay put.
            toast.show(doomText)
        }
    }

    Rectangle {
        id: header
        anchors {
            top: parent.top
            left: parent.left
            right: parent.right
        }
        height: Theme.itemSizeSmall
        color: "black"

        IconButton {
            id: closeButton
            anchors.verticalCenter: parent.verticalCenter
            x: Theme.paddingMedium
            icon.source: "image://theme/icon-m-dismiss"
            onClicked: page.close()
        }
        Label {
            anchors {
                left: closeButton.right
                right: parent.right
                verticalCenter: parent.verticalCenter
                leftMargin: Theme.paddingMedium
                rightMargin: Theme.horizontalPageMargin
            }
            text: qsTr("Sent to you")
            color: "white"
            truncationMode: TruncationMode.Fade
        }
    }

    WebView {
        id: web
        anchors {
            top: header.bottom
            left: parent.left
            right: parent.right
            bottom: parent.bottom
        }
        url: page.lockedKey !== "" ? page.sharedUrl : "about:blank"
        focus: true

        onViewInitialized: {
            web.loadFrameScript(Qt.resolvedUrl("../web/framescript.js"))
            web.addMessageListener("instaban:msg")
        }
        onRecvAsyncMessage: if (message === "instaban:msg") page.handleMessage(Scripts.parseMessage(data))
        onUrlChanged: page.handleUrl(url.toString())
        onLoadProgressChanged: if (loadProgress > 30) page.inject()
        onLoadingChanged: if (!loading) page.inject()
    }

    Connections {
        target: Scripts
        onReadyChanged: page.inject()
    }

    Toast { id: toast }
}
