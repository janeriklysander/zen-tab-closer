# Zen Tab Closer

Closes inactive tabs in [Zen Browser](https://zen-browser.app), like Arc does.

- A tab closes after 12 hours without use. Change the number in the extension's settings.
- Pinned tabs, Essentials, tabs playing sound, and the tab or split view on screen stay open.
- Zen shows extensions only the Space on screen, so unused tabs in another Space close within a minute of switching to it.
- While more than one window is open, nothing closes and the wait starts over. Zen mirrors tabs between windows, and an extension can't tell which window a tab was last used in.
- Bring back a closed tab with <kbd>⌘</kbd><kbd>⇧</kbd><kbd>T</kbd>. Zen remembers the last 25, and older ones are still in its history.

It asks for no access to the pages you visit and sends nothing anywhere.

## Build

With [Node](https://nodejs.org) 26 and [pnpm](https://pnpm.io) 12 on macOS or Linux:

```sh
pnpm install --ignore-scripts
pnpm build
```

The extension is then in `dist/`, and zipped in `artifacts/zen-tab-closer.zip`. The build only strips the TypeScript types and copies `static/`.

## Release

Raise `version` in `static/manifest.json` in a pull request. When it merges, the `Release` workflow sends the extension and [its source](https://extensionworkshop.com/documentation/publish/source-code-submission/) to Mozilla for signing, then attaches the signed `.xpi` to a [GitHub release](https://github.com/janeriklysander/zen-tab-closer/releases). Install that file from `about:addons`.

The workflow waits 30 minutes for Mozilla. If it runs out of time, the version is still at Mozilla, so don't run it again: download the file from [My Add-ons](https://addons.mozilla.org/developers/addons) once it is approved.

It signs in with the repository secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`, from Mozilla's [API key page](https://addons.mozilla.org/developers/addon/api/key/).

To try it without installing, open `about:debugging#/runtime/this-firefox` in Zen, choose **Load Temporary Add-on** and pick `dist/manifest.json`.

## Test in Zen

`pnpm test:zen` installs the build in a real, throwaway Zen. CI doesn't run it. Run it after changing what closes, and when a Zen update changes Spaces, Essentials, split views or window sync. It needs [geckodriver](https://github.com/mozilla/geckodriver/releases):

```fish
brew install geckodriver
set -gx ZEN_BINARY /Applications/Zen.app/Contents/MacOS/zen
set -gx GECKODRIVER (which geckodriver)
pnpm test:zen
```
