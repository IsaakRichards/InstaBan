/*
 * Runs in the WebView's content process. Passes the page's messages
 * (sailfish.js sends them as an "instaban:msg" DOM event) on to QML.
 * The last argument lets events raised by page script through.
 */
addEventListener("instaban:msg", function (e) {
    var detail = e.detail;
    if (typeof detail !== "string" || detail.length > 4096) return;
    sendAsyncMessage("instaban:msg", { json: detail });
}, true, true);
