import QtQuick 2.12
MouseArea {
    width: 64; height: 64
    property alias icon: img
    property bool highlighted: false
    Rectangle { anchors.fill: parent; radius: 32; color: parent.highlighted ? "#557" : "#335" }
    Image { id: img }
}
