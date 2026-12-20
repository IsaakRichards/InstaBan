pragma Singleton
import QtQuick 2.12
QtObject {
    property var host: null
    property var pages: []
    property var depth: 0
    function push(page, props) {
        var c = typeof page === "string" || page.toString().indexOf("file:") === 0 ? Qt.createComponent(page) : page
        if (c.status === Component.Error) { console.error("STUBERROR", c.errorString()); return null }
        var o = c.createObject(host, props || {})
        if (!o) { console.error("STUBERROR could not create", page); return null }
        for (var i = 0; i < pages.length; i++) pages[i].visible = false
        pages.push(o); depth = pages.length
        return o
    }
    function replace(page, props) { pop(); return push(page, props) }
    function pop() { var o = pages.pop(); if (o) o.destroy(); if (pages.length) pages[pages.length-1].visible = true; depth = pages.length }
    function currentPage() { return pages[pages.length - 1] }
}
