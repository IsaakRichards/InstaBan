import QtQuick 2.0
import Sailfish.Silica 1.0

// Shown when the phone has no Sailfish WebView, the web engine InstaBan
// runs Instagram in. It comes with the Sailfish Browser.
Page {
    allowedOrientations: Orientation.All

    Column {
        anchors.centerIn: parent
        width: parent.width - 2 * Theme.horizontalPageMargin
        spacing: Theme.paddingLarge

        Label {
            width: parent.width
            text: qsTr("The web engine is missing")
            color: Theme.highlightColor
            font.pixelSize: Theme.fontSizeLarge
            wrapMode: Text.Wrap
            horizontalAlignment: Text.AlignHCenter
        }
        Label {
            width: parent.width
            text: qsTr("InstaBan shows Instagram with the phone's own web engine, which comes with the Sailfish Browser. Install the Browser from the Jolla Store, or run:\n\ndevel-su pkcon install sailfish-components-webview-qt5")
            color: Theme.secondaryColor
            font.pixelSize: Theme.fontSizeSmall
            wrapMode: Text.Wrap
            horizontalAlignment: Text.AlignHCenter
        }
    }
}
