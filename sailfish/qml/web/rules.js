.pragma library
// Where InstaBan is and isn't allowed to go: the Sailfish twin of Rules.kt.
//
// QML imports this file, and the same text (minus the pragma line) is
// injected into the page, so the link wall in the page and the URL wall in
// QML always agree. Plain ES5: it has to run on Qt 5.6's JS engine.

var INBOX = "https://www.instagram.com/direct/inbox/";
var ACTIVITY = "https://www.instagram.com/accounts/activity/";

var IG_HOSTS = ["instagram.com", "www.instagram.com", "m.instagram.com"];

// Hosts needed for login, 2FA, and account checks.
var AUTH_HOSTS = [
    "accountscenter.instagram.com",
    "www.facebook.com", "m.facebook.com", "facebook.com",
    "auth.meta.com", "accounts.meta.com"
];

// The Instagram paths the main window may be on.
var ALLOWED_PREFIXES = [
    "/direct",
    "/accounts/activity", "/notifications",
    "/accounts/login", "/accounts/onetap", "/accounts/emailsignup",
    "/accounts/password", "/accounts/logout", "/accounts/suspended",
    "/accounts/two_factor", "/accounts/consent",
    "/challenge", "/two_factor", "/auth_platform",
    "/consent", "/session", "/oauth", "/legal", "/privacy"
];

// Things a friend can send you: a post, a reel, an IGTV video, a story or highlight.
var SHARED = /^\/(?:[^\/]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/;
var STORY = /^\/stories\/([^\/]+)\/([^\/]+)/;

function startsWith(s, prefix) {
    return s.substring(0, prefix.length) === prefix;
}

function parse(url) {
    var m = /^([a-zA-Z][a-zA-Z0-9+.\-]*):(?:\/\/([^\/?#]*))?([^?#]*)(\?[^#]*)?(#.*)?$/.exec(String(url || ""));
    if (!m) return { scheme: "", host: "", path: "", query: "" };
    var host = (m[2] || "").replace(/^.*@/, "").replace(/:\d*$/, "").toLowerCase();
    var path = m[3] || "";
    if (m[2] !== undefined && path === "") path = "/";
    return { scheme: m[1].toLowerCase(), host: host, path: path, query: m[4] ? m[4].substring(1) : "" };
}

function queryParam(query, name) {
    var parts = (query || "").split("&");
    for (var i = 0; i < parts.length; i++) {
        var eq = parts[i].indexOf("=");
        var key = eq < 0 ? parts[i] : parts[i].substring(0, eq);
        if (key === name) {
            try {
                return decodeURIComponent((eq < 0 ? "" : parts[i].substring(eq + 1)).replace(/\+/g, " "));
            } catch (e) {
                return "";
            }
        }
    }
    return "";
}

function isInstagramHost(host) {
    return IG_HOSTS.indexOf(host) >= 0 || /\.instagram\.com$/.test(host);
}

function isInstagram(url) {
    return isInstagramHost(parse(url).host);
}

function isAuthHost(url) {
    return AUTH_HOSTS.indexOf(parse(url).host) >= 0;
}

function isAllowedInstagram(url) {
    var u = parse(url);
    if (IG_HOSTS.indexOf(u.host) < 0) return false;
    for (var i = 0; i < ALLOWED_PREFIXES.length; i++) {
        if (startsWith(u.path, ALLOWED_PREFIXES[i])) return true;
    }
    return false;
}

/*
 * A stable key for one shared item ("reel/ABC123", "stories/name/987"),
 * or "" if the URL isn't a single shared item. /reel/X and /reels/X
 * count as the same item.
 */
function sharedKey(url) {
    var u = parse(url);
    if (!isInstagramHost(u.host)) return "";
    var m = SHARED.exec(u.path);
    if (m) return (m[1] === "reels" ? "reel" : m[1]) + "/" + m[2];
    m = STORY.exec(u.path);
    if (m) return "stories/" + m[1] + "/" + m[2];
    return "";
}

function isHub(url) {
    var u = parse(url);
    return isInstagramHost(u.host) && (startsWith(u.path, "/direct/inbox") ||
        startsWith(u.path, "/accounts/activity") || startsWith(u.path, "/notifications"));
}

/*
 * What to do with a URL the window is going to (or has just gone to).
 *   mode "main":   the chat window.
 *   mode "viewer": the locked single-item viewer, lockedKey is its item.
 * Returns { action, target } with action one of:
 *   allow, ignore (not a web address: never hand it to anything),
 *   inbox, viewer, blocked, external (target = the real link),
 *   close (viewer: back to the chat), doom (viewer: a different item).
 */
function route(url, mode, lockedKey) {
    var u = parse(url);
    if (u.scheme === "about" || u.scheme === "blob") return { action: "allow", target: "" };
    if (u.scheme !== "http" && u.scheme !== "https") return { action: "ignore", target: "" };

    // Links people send you in chats go through l.instagram.com.
    if (u.host === "l.instagram.com") {
        var target = queryParam(u.query, "u");
        var t = parse(target);
        if (t.scheme === "http" || t.scheme === "https") return { action: "external", target: target };
        return { action: "blocked", target: "" };
    }

    var shared = sharedKey(url);
    if (mode === "viewer") {
        // The sent item itself, but not its comments or "liked by" pages.
        if (shared !== "" && shared === lockedKey && !/\/(liked_by|comments)(\/|$)/.test(u.path)) {
            return { action: "allow", target: "" };
        }
        if (isAuthHost(url)) return { action: "allow", target: "" };
        if (isAllowedInstagram(url)) {
            return startsWith(u.path, "/direct") ? { action: "close", target: "" } : { action: "allow", target: "" };
        }
        if (isInstagramHost(u.host)) return { action: "doom", target: "" };
        return { action: "external", target: url };
    }

    if (isAllowedInstagram(url) || isAuthHost(url)) return { action: "allow", target: "" };
    if (shared !== "") return { action: "viewer", target: url };
    // Home, explore, reels feed, profiles: no. The bare root is where
    // Instagram lands after login, so that one goes to the inbox.
    if (isInstagramHost(u.host)) return { action: u.path === "/" ? "inbox" : "blocked", target: "" };
    return { action: "external", target: url };
}
