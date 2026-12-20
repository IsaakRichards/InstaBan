pragma Singleton
import QtQuick 2.12
QtObject {
    property var prefs: ({})
    function setPreference(key, value, type) { var p = prefs; p[key] = value; prefs = p }
}
