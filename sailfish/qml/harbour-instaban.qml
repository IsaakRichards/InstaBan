import QtQuick 2.0
import Sailfish.Silica 1.0

ApplicationWindow {
    // The chat page needs the phone's web engine (Sailfish WebView). It is
    // loaded by hand so that, if the engine is missing, the app can say so
    // instead of failing to open.
    property var chatComponent: Qt.createComponent(Qt.resolvedUrl("pages/ChatPage.qml"))

    initialPage: chatComponent.status === Component.Error
                 ? Qt.resolvedUrl("pages/MissingPage.qml") : chatComponent
    cover: Qt.resolvedUrl("cover/CoverPage.qml")
    allowedOrientations: defaultAllowedOrientations

    Component.onCompleted: {
        if (chatComponent.status === Component.Error)
            console.warn("InstaBan: " + chatComponent.errorString())
    }
}
