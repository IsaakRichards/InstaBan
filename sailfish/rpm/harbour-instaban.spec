# Built from the sailfish/ folder of the InstaBan repository:
#   rpmbuild -bb --define "_srcdir $PWD/sailfish" sailfish/rpm/harbour-instaban.spec
# The app is pure QML run by sailfish-qml, so one noarch package fits every
# Sailfish OS phone (aarch64 and armv7hl alike).

%{!?app_version: %global app_version 1.0.0}
%{!?app_release: %global app_release 1}

# Gzip payloads install on every Sailfish OS release.
%define _binary_payload w9.gzdio
%define _source_payload w9.gzdio
%define _build_id_links none
%define __os_install_post %{nil}

Name:       harbour-instaban
Version:    %{app_version}
Release:    %{app_release}
Summary:    Instagram Direct, and nothing else
License:    MIT
URL:        https://github.com/IsaakRichards/InstaBan
BuildArch:  noarch
# Only what every Sailfish OS phone already has, so the install never stops
# on a dependency. The web engine (Sailfish WebView, part of the Sailfish
# Browser) is far too big to bundle; if it's missing the app says so.
Requires:   sailfishsilica-qt5
Requires:   libsailfishapp-launcher
AutoReqProv: no

%description
A messages-only Instagram client for Sailfish OS, made for the Commodore
Callback 8020: Direct and notifications, with no feed, stories, reels,
explore or profiles. Things friends send open one at a time, watch-only.
Works with the d-pad and keypad as well as touch.

%prep

%build

%install
rm -rf %{buildroot}
mkdir -p %{buildroot}%{_datadir}/%{name}
cp -r %{_srcdir}/qml %{buildroot}%{_datadir}/%{name}/qml
# The cosmetic layer is shared with the Android build.
install -m 644 %{_srcdir}/../app/src/main/assets/inject.js %{buildroot}%{_datadir}/%{name}/qml/web/inject.js
install -D -m 644 %{_srcdir}/%{name}.desktop %{buildroot}%{_datadir}/applications/%{name}.desktop
for size in 86x86 108x108 128x128 172x172 256x256; do
    install -D -m 644 %{_srcdir}/icons/$size/%{name}.png \
        %{buildroot}%{_datadir}/icons/hicolor/$size/apps/%{name}.png
done

%files
%defattr(-,root,root,-)
%{_datadir}/%{name}
%{_datadir}/applications/%{name}.desktop
%{_datadir}/icons/hicolor/*/apps/%{name}.png
