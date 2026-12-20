#!/usr/bin/env python3
"""Runs InstaBan's Sailfish QML on stand-in Silica and WebView types.

    pip install PyQt5 && python3 sailfish/tests/smoke.py [SCREENSHOT_DIR]

The stand-ins (tests/stubs) only mimic the types the app uses, so this
catches QML errors, broken bindings and wrong URL-wall decisions, not
Silica styling or the real Gecko engine.
"""
import os
import re
import shutil
import sys
import tempfile

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
os.environ.setdefault("QT_QUICK_BACKEND", "software")

from PyQt5.QtCore import QObject, QTimer, QUrl, pyqtSlot, qInstallMessageHandler  # noqa: E402
from PyQt5.QtGui import QGuiApplication  # noqa: E402
from PyQt5.QtQml import QQmlApplicationEngine  # noqa: E402
from PyQt5.QtQuick import QQuickWindow  # noqa: E402,F401

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
INJECT = os.path.join(os.path.dirname(ROOT), "app", "src", "main", "assets", "inject.js")
failures = []
messages = []

# Silica enums the stand-ins cannot declare.
ENUMS = {
    "TruncationMode.Fade": "1",
    "Orientation.All": "0",
    "WebEngineSettings.StringPref": "0",
}


class Tester(QObject):
    def __init__(self, shots):
        super().__init__()
        self.shots = shots
        self.window = None
        self.checks = 0
        self.finished = False

    @pyqtSlot(bool, str)
    def check(self, ok, what):
        self.checks += 1
        if not ok:
            failures.append(what)

    @pyqtSlot(str)
    def grab(self, name):
        if self.shots and self.window:
            self.window.grabWindow().save(os.path.join(self.shots, name + ".png"))

    @pyqtSlot()
    def done(self):
        self.finished = True
        QTimer.singleShot(0, QGuiApplication.instance().quit)


def on_message(mode, context, text):
    messages.append(text)


def main():
    shots = sys.argv[1] if len(sys.argv) > 1 else None
    if shots:
        os.makedirs(shots, exist_ok=True)
    work = tempfile.mkdtemp()
    qml = os.path.join(work, "qml")
    shutil.copytree(os.path.join(ROOT, "qml"), qml)
    shutil.copy(INJECT, os.path.join(qml, "web", "inject.js"))
    shutil.copy(os.path.join(HERE, "Driver.qml"), qml)
    for dirpath, _, files in os.walk(qml):
        for f in files:
            if f.endswith(".qml"):
                p = os.path.join(dirpath, f)
                s = open(p, encoding="utf-8").read()
                for k, v in ENUMS.items():
                    s = s.replace(k, v)
                open(p, "w", encoding="utf-8").write(s)

    if not os.environ.get("RAW"):
        qInstallMessageHandler(on_message)
    app = QGuiApplication(sys.argv)
    engine = QQmlApplicationEngine()
    engine.addImportPath(os.path.join(HERE, "stubs"))
    tester = Tester(shots)
    engine.rootContext().setContextProperty("tester", tester)
    engine.load(QUrl.fromLocalFile(os.path.join(qml, "harbour-instaban.qml")))
    if not engine.rootObjects():
        print("\n".join(messages))
        sys.exit("main QML failed to load")
    tester.window = engine.rootObjects()[0]
    engine.load(QUrl.fromLocalFile(os.path.join(qml, "Driver.qml")))
    QTimer.singleShot(30000, app.quit)
    app.exec_()

    # The stand-ins have no Sailfish theme icons or installed app icon.
    messages[:] = [m for m in messages if "image://theme" not in m and "XDG_RUNTIME_DIR" not in m
                   and "harbour-instaban.png" not in m]
    problems = [m for m in messages if re.search(r"error|ReferenceError|TypeError|Unable|is not|Cannot|undefined|STUBERROR|could not read", m, re.I)]
    for m in messages:
        print("qml:", m)
    print("%d checks, %d failed, %d QML problems" % (tester.checks, len(failures), len(problems)))
    for f in failures:
        print("FAIL:", f)
    if not tester.finished:
        print("FAIL: the driver did not finish")
    if failures or problems or not tester.finished or tester.checks < 40:
        sys.exit(1)


if __name__ == "__main__":
    main()
