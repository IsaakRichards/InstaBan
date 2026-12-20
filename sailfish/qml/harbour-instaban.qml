import QtQuick 2.0
import Sailfish.Silica 1.0
import Sailfish.WebEngine 1.0
import "pages"

ApplicationWindow {
    // Instagram only serves its full mobile site (and Direct) to browsers it
    // knows, so the WebView introduces itself as Firefox for Android.
    readonly property string userAgent:
        "Mozilla/5.0 (Android 14; Mobile; rv:128.0) Gecko/128.0 Firefox/128.0"

    initialPage: Component { ChatPage { } }
    cover: Qt.resolvedUrl("cover/CoverPage.qml")
    allowedOrientations: defaultAllowedOrientations

    Component.onCompleted: {
        WebEngineSettings.setPreference("general.useragent.override", userAgent,
                                        WebEngineSettings.StringPref)
    }
}
