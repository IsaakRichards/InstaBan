import QtQuick 2.12

// Stand-in for Sailfish.WebView: keeps a history list and records what the
// app asks of it, so the tests can drive the URL wall and the message bridge.
Rectangle {
    id: view
    color: "#222"
    property url url
    property var history: []
    property int index: -1
    readonly property bool canGoBack: index > 0
    property bool loading: false
    property int loadProgress: 0
    property var scripts: []
    property var frameScripts: []
    property var listeners: []
    property int reloads: 0

    signal viewInitialized()
    signal recvAsyncMessage(string message, var data)

    function load(u) {
        history = history.slice(0, index + 1).concat([String(u)])
        index = history.length - 1
        url = u
    }
    // Instagram changing the address in-page (pushState).
    function navigate(u) { load(u) }
    function goBack() {
        if (index <= 0) return
        index--
        url = history[index]
    }
    function reload() { reloads++ }
    function runJavaScript(script) { scripts.push(script) }
    function loadFrameScript(f) { frameScripts.push(String(f)) }
    function addMessageListener(name) { listeners.push(name) }

    Component.onCompleted: {
        if (String(url) !== "") { history = [String(url)]; index = 0 }
        viewInitialized()
        loadProgress = 100
    }
}
