# Zen Tab Closer

Closes inactive tabs in [Zen Browser](https://zen-browser.app), like Arc does.

- A tab closes when its **inactive time** reaches the **inactivity limit**, which is 12 hours. Change it in the extension's settings.
- A **protected tab** stays open and gathers no inactive time: one that is pinned, an Essential, playing sound or on screen.
- Zen shows extensions only the Space on screen, so the inactive tabs of another Space close within a minute of switching to it.
- Every tab's inactive time **resets** to zero on installing the extension, and for as long as more than one window is open. Zen mirrors tabs between windows, and an extension can't tell which window a tab was last used in.
- Restarting Zen forgets when a tab stopped being protected, so its inactive time then counts from when it was last on screen.
- Bring back a closed tab with <kbd>⌘</kbd><kbd>⇧</kbd><kbd>T</kbd>. Zen remembers the last 25, and older ones are still in its history.

The [glossary](GLOSSARY.md) defines these terms.

It asks for no access to the pages you visit and sends nothing anywhere.

## Build

With [Node](https://nodejs.org) 26 and [pnpm](https://pnpm.io) 12 on macOS or Linux:

```sh
pnpm install --ignore-scripts
pnpm build
```

The extension is then in `dist/`, and zipped in `artifacts/zen-tab-closer.zip`. The build only strips the TypeScript types and copies `static/`.

## Release

1. Raise `version` in `static/manifest.json` and run `pnpm build`.
2. Run `git archive --output artifacts/source.zip HEAD`. Mozilla [asks for the source](https://extensionworkshop.com/documentation/publish/source-code-submission/), because the build generates the JavaScript.
3. Upload both on [addons.mozilla.org](https://addons.mozilla.org/developers/).

To try it without installing, open `about:debugging#/runtime/this-firefox` in Zen, choose **Load Temporary Add-on** and pick `dist/manifest.json`.

## Test in Zen

`pnpm test:zen` installs the build in a real, throwaway Zen. CI doesn't run it. Run it after changing what closes, and when a Zen update changes Spaces, Essentials, split views or window sync. It needs [geckodriver](https://github.com/mozilla/geckodriver/releases):

```fish
brew install geckodriver
set -gx ZEN_BINARY /Applications/Zen.app/Contents/MacOS/zen
set -gx GECKODRIVER (which geckodriver)
pnpm test:zen
```
