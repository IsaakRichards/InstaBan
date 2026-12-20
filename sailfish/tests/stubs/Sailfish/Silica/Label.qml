import QtQuick 2.12
import Sailfish.Silica 1.0
Text {
    property int truncationMode: 0
    color: Theme.primaryColor
    font.pixelSize: Theme.fontSizeMedium
    elide: truncationMode ? Text.ElideRight : Text.ElideNone
}
