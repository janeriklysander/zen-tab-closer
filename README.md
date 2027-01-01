# Zen Tab Closer

Closes inactive tabs in [Zen Browser](https://zen-browser.app), like Arc does.

- A tab closes after 12 hours without use. Change the number in the extension's settings.
- Pinned tabs, Essentials, tabs playing sound, and the tab or split view on screen stay open.
- Zen shows extensions only the Space on screen, so unused tabs in another Space close within a minute of switching to it.
- While more than one window is open, nothing closes and the wait starts over. Zen mirrors tabs between windows, and an extension can't tell which window a tab was last used in.
- Bring back a closed tab with <kbd>⌘</kbd><kbd>⇧</kbd><kbd>T</kbd>. Zen remembers the last 25, and older ones are still in its history.

It asks for no access to the pages you visit and sends nothing anywhere.

## Build

`pnpm build` writes the zip to `artifacts/`, ready for [addons.mozilla.org](https://addons.mozilla.org/developers/addon/submit/). Raise `version` in `static/manifest.json` before each release.

To try it without installing, open `about:debugging#/runtime/this-firefox` in Zen, choose **Load Temporary Add-on** and pick `dist/manifest.json`.

## Test in Zen

`pnpm test:zen` installs the build in a real, throwaway Zen. CI doesn't run it. Run it after changing what closes, and when a Zen update changes Spaces, Essentials, split views or window sync. It needs [geckodriver](https://github.com/mozilla/geckodriver/releases):

```fish
brew install geckodriver
set -gx ZEN_BINARY /Applications/Zen.app/Contents/MacOS/zen
set -gx GECKODRIVER (which geckodriver)
pnpm test:zen
```
