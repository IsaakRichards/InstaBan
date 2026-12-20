import QtQuick 2.0
import Sailfish.Silica 1.0

// A short message at the bottom of the screen, like Android's toast.
Rectangle {
    id: toast

    property string text: ""
    property bool shown: false
    property double shownAt: 0

    function show(message) {
        var now = Date.now()
        if (shown && message === text && now - shownAt < 2000) return
        text = message
        shownAt = now
        shown = true
        hideTimer.restart()
    }

    anchors.horizontalCenter: parent.horizontalCenter
    anchors.bottom: parent.bottom
    anchors.bottomMargin: Theme.itemSizeLarge
    width: Math.min(parent.width - 2 * Theme.horizontalPageMargin, label.implicitWidth + 2 * Theme.paddingLarge)
    height: label.height + 2 * Theme.paddingMedium
    radius: Theme.paddingMedium
    color: Qt.rgba(0, 0, 0, 0.85)
    z: 100
    opacity: shown ? 1 : 0
    visible: opacity > 0
    Behavior on opacity { NumberAnimation { duration: 200 } }

    Label {
        id: label
        anchors.centerIn: parent
        width: Math.min(implicitWidth, toast.parent.width - 2 * Theme.horizontalPageMargin - 2 * Theme.paddingLarge)
        text: toast.text
        color: "white"
        font.pixelSize: Theme.fontSizeSmall
        wrapMode: Text.Wrap
        horizontalAlignment: Text.AlignHCenter
    }

    Timer {
        id: hideTimer
        interval: 2200
        onTriggered: toast.shown = false
    }
}
