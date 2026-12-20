pragma Singleton
import QtQuick 2.0

// Loads the scripts injected into Instagram's page and puts them together.
// inject.js is the very same file the Android build uses; the package copies
// it in from app/src/main/assets.
QtObject {
    id: scripts

    property string rules: ""
    property string sailfish: ""
    property string inject: ""
    readonly property bool ready: rules !== "" && sailfish !== "" && inject !== ""

    // Off in the tests, so nothing is handed to the system.
    property bool openForReal: true
    signal externalRequested(string url)

    function openExternal(url) {
        externalRequested(url)
        if (openForReal) Qt.openUrlExternally(url)
    }

    // One self-contained script per page load. The marker on <html> keeps it
    // to one copy per document, whichever way the WebView evaluates it.
    function compose(mode, lockedKey) {
        return "(function(){var r=document.documentElement;" +
               "if(!r||r.getAttribute('data-instaban'))return;r.setAttribute('data-instaban','1');" +
               "window.__instabanMode=" + JSON.stringify(mode) + ";" +
               "window.__instabanLocked=" + JSON.stringify(lockedKey || "") + ";\n" +
               rules + "\n" + sailfish + "\n" + inject + "\n})();"
    }

    function parseMessage(data) {
        try {
            var msg = JSON.parse(data && data.json ? data.json : "{}")
            return msg && typeof msg === "object" ? msg : {}
        } catch (e) {
            return {}
        }
    }

    function read(file, done) {
        var xhr = new XMLHttpRequest()
        xhr.onreadystatechange = function () {
            if (xhr.readyState === XMLHttpRequest.DONE) {
                if (xhr.responseText) done(xhr.responseText)
                else console.warn("InstaBan: could not read " + file)
            }
        }
        xhr.open("GET", Qt.resolvedUrl(file))
        xhr.send()
    }

    Component.onCompleted: {
        read("rules.js", function (text) { rules = text.replace(/^\.pragma library.*$/m, "") })
        read("sailfish.js", function (text) { sailfish = text })
        read("inject.js", function (text) { inject = text })
    }
}
