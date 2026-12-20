import QtQuick 2.12
import QtQuick.Window 2.2
import Sailfish.Silica 1.0
Window {
    id: win
    width: 720; height: 1600; visible: true; color: "#14233a"
    property var initialPage
    property var cover
    property int defaultAllowedOrientations: 0
    property int allowedOrientations: 0
    property alias content: area
    Item { id: area; anchors.fill: parent }
    Component.onCompleted: { PageStackStub.host = area; PageStackStub.push(initialPage) }
}
