// Installs the built extension in a real Zen and checks what it closes.
// Zen changes how tabs work underneath extensions, so run this after a Zen
// update that touches Spaces, Essentials, split views or window sync.
/* global browser, window, gBrowser, gZenWorkspaces, gZenPinnedTabManager, gZenViewSplitter, OpenBrowserWindow, Services, WebExtensionPolicy -- the functions passed to inZen and inSettings run inside Zen */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, beforeEach, it } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

import { Builder } from "selenium-webdriver";
import { Options, ServiceBuilder } from "selenium-webdriver/firefox.js";

const { ZEN_BINARY, GECKODRIVER } = process.env;
if (ZEN_BINARY === undefined || GECKODRIVER === undefined) {
  throw new Error("Set ZEN_BINARY and GECKODRIVER to the paths of both.");
}
process.env.MOZ_REMOTE_ALLOW_SYSTEM_ACCESS = "1";

const extensionId = "zen-tab-closer@janeriklysander";
const settled = 1500;
const profile = mkdtempSync(join(tmpdir(), "zen-tab-closer-"));
let driver;

/** Starts Zen on the same profile each time, so it restores the last session. */
function startZen() {
  const options = new Options()
    .setBinary(ZEN_BINARY)
    .addArguments("-headless", "-profile", profile)
    .setPreference("zen.welcome-screen.seen", true)
    .setPreference("browser.startup.page", 3)
    .setPreference("xpinstall.signatures.required", false);
  return new Builder()
    .forBrowser("firefox")
    .setFirefoxOptions(options)
    .setFirefoxService(new ServiceBuilder(GECKODRIVER))
    .build();
}

/** Runs a function inside Zen's own window, where its internals are in reach. */
async function inZen(run, ...args) {
  await driver.setContext("chrome");
  try {
    return await driver.executeScript(
      `return (${run.toString()})(...arguments)`,
      ...args,
    );
  } finally {
    await driver.setContext("content");
  }
}

async function openTab(title) {
  await inZen((title) => {
    gBrowser.addTab(`data:text/html,<title>${title}</title>`, {
      triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
    });
  }, title);
  await wait(settled);
}

async function switchTo(title) {
  await inZen((title) => {
    gBrowser.selectedTab = gBrowser.tabs.find((tab) => tab.label === title);
  }, title);
  await wait(settled);
}

async function leaveInactiveFor13Hours(...titles) {
  await inZen((titles) => {
    for (const { gZenWorkspaces } of Services.wm.getEnumerator(
      "navigator:browser",
    )) {
      for (const tab of gZenWorkspaces.allStoredTabs) {
        if (titles.includes(tab.label)) {
          tab.updateLastAccessed(Date.now() - 13 * 60 * 60 * 1000);
        }
      }
    }
  }, titles);
}

async function selectInSecondWindow(title) {
  await inZen((title) => {
    const { gBrowser } = window.secondWindow;
    gBrowser.selectedTab = gBrowser.tabs.find((tab) => tab.label === title);
  }, title);
  await wait(settled);
}

/** Switching tabs makes the extension sweep. */
async function sweepNow() {
  await wait(settled);
  await openTab("Just opened");
  await switchTo("Just opened");
}

/** Marks the tab the way Zen does when its sound starts or stops. */
async function setSound(title, sound) {
  await inZen(
    (title, sound) => {
      const tab = gZenWorkspaces.allStoredTabs.find(
        (tab) => tab.label === title,
      );
      tab.toggleAttribute("soundplaying", sound === "playing");
      gBrowser._tabAttrModified(tab, ["soundplaying"]);
    },
    title,
    sound,
  );
  await wait(settled);
}

function openTabs() {
  return inZen(() =>
    gZenWorkspaces.allStoredTabs
      .filter((tab) => !tab.hasAttribute("zen-empty-tab") && !tab.closing)
      .map((tab) => tab.label),
  );
}

async function assertOpen(...titles) {
  const open = await openTabs();
  for (const title of titles)
    assert.ok(open.includes(title), `${title} closed`);
}

/** Waits for the sweep that runs every minute. */
async function assertClosesWithinAMinute(title) {
  const deadline = Date.now() + 65_000;
  while ((await openTabs()).includes(title)) {
    assert.ok(Date.now() < deadline, `${title} is still open`);
    await wait(settled);
  }
}

/** Opens the settings page in the current tab and runs a function there. */
async function inSettings(run) {
  const host = await inZen(
    (id) => WebExtensionPolicy.getByID(id).mozExtensionHostname,
    extensionId,
  );
  await driver.get(`moz-extension://${host}/options.html`);
  await wait(settled);
  return driver.executeScript(`return (${run.toString()})()`);
}

before(async () => {
  driver = await startZen();
  // Zen removes a temporary add-on when it quits.
  const temporary = false;
  await driver.installAddon(resolve("artifacts/zen-tab-closer.zip"), temporary);
  await wait(settled);
});

after(async () => {
  await driver.quit();
  rmSync(profile, { recursive: true, force: true });
});

beforeEach(() =>
  inSettings(() => browser.storage.local.set({ countingSince: 0 })),
);

it("closes an inactive tab, and keeps Essentials, pinned and recent ones", async () => {
  for (const title of ["Old", "Recent", "Pinned", "Essential", "Current"]) {
    await openTab(title);
  }
  await inZen(() => {
    const named = (title) => gBrowser.tabs.find((tab) => tab.label === title);
    gBrowser.pinTab(named("Pinned"));
    gZenPinnedTabManager.addToEssentials(named("Essential"));
  });
  await leaveInactiveFor13Hours("Old", "Pinned", "Essential");

  await switchTo("Current");

  await assertClosesWithinAMinute("Old");
  await assertOpen("Recent", "Pinned", "Essential", "Current");
});

it("closes an inactive tab of a Space that is not on screen", async () => {
  await openTab("Left behind");
  await openTab("Still used");
  await switchTo("Still used");
  await inZen(() => void gZenWorkspaces.createAndSaveWorkspace("Second"));
  await wait(settled);
  await openTab("In second Space");
  await switchTo("In second Space");
  await leaveInactiveFor13Hours("Left behind");

  await assertClosesWithinAMinute("Left behind");
  await assertOpen("In second Space", "Still used");
});

it("closes an inactive tab while nobody touches Zen", async () => {
  await openTab("Forgotten");
  await leaveInactiveFor13Hours("Forgotten");

  await assertClosesWithinAMinute("Forgotten");
});

it("keeps every part of the split view on screen", async () => {
  for (const title of ["Left", "Middle", "Right"]) await openTab(title);
  await inZen(() => {
    const parts = gBrowser.tabs.filter((tab) =>
      ["Left", "Middle", "Right"].includes(tab.label),
    );
    gZenViewSplitter.splitTabs(parts, "grid");
  });
  await wait(settled);
  await switchTo("Middle");
  await leaveInactiveFor13Hours("Left");

  await switchTo("Right");

  await assertOpen("Left", "Middle", "Right");
});

it("keeps a tab whose sound has just stopped in another Space", async () => {
  await openTab("Radio");
  const home = await inZen(() => gZenWorkspaces.activeWorkspace);
  await inZen(() => void gZenWorkspaces.createAndSaveWorkspace("Elsewhere"));
  await wait(settled);
  await setSound("Radio", "playing");
  await leaveInactiveFor13Hours("Radio");

  await setSound("Radio", "stopped");
  await inZen((id) => void gZenWorkspaces.changeWorkspaceWithID(id), home);
  await openTab("After the music");
  await switchTo("After the music");

  await assertOpen("Radio");
});

it("keeps a tab that has just been unpinned", async () => {
  await openTab("Was pinned");
  await openTab("Next");
  await inZen(() => {
    gBrowser.pinTab(gBrowser.tabs.find((tab) => tab.label === "Was pinned"));
  });
  await leaveInactiveFor13Hours("Was pinned");
  await wait(settled);

  await inZen(() => {
    gBrowser.unpinTab(gBrowser.tabs.find((tab) => tab.label === "Was pinned"));
  });
  await wait(settled);
  await switchTo("Next");

  await assertOpen("Was pinned");
});

it("saves the inactivity limit chosen in the settings", async () => {
  const saved = await inSettings(async () => {
    const field = window.document.querySelector("#inactive-hours");
    const shown = field.valueAsNumber;
    field.value = "8";
    field.dispatchEvent(new window.Event("change"));
    const { idleHours } = await browser.storage.local.get("idleHours");
    return { shown, idleHours };
  });

  assert.deepEqual(saved, { shown: 12, idleHours: 8 });
});

it("closes inactive tabs with two windows open, and keeps those used in either", async () => {
  await openTab("Opened before");
  await openTab("Used before");
  await sweepNow();
  await inZen(() => {
    window.secondWindow = OpenBrowserWindow();
  });
  await wait(4000);
  await openTab("Opened during");
  await openTab("Used during");
  await openTab("Here");
  await switchTo("Here");
  await selectInSecondWindow("Used before");
  await selectInSecondWindow("Used during");
  await leaveInactiveFor13Hours("Opened before", "Opened during");
  await inZen(() => {
    for (const tab of gBrowser.tabs) {
      if (["Used before", "Used during"].includes(tab.label)) {
        tab.updateLastAccessed(Date.now() - 13 * 60 * 60 * 1000);
      }
    }
  });

  await assertClosesWithinAMinute("Opened before");
  await assertClosesWithinAMinute("Opened during");
  await assertOpen("Used before", "Used during", "Here");

  await inZen(() => {
    window.secondWindow.close();
  });
  await wait(settled);
  await sweepNow();
  await assertOpen("Used before", "Used during", "Here");
});

it("closes an inactive tab after Zen restarts, before you switch tabs", async () => {
  await openTab("Before restart");
  await leaveInactiveFor13Hours("Before restart");

  await driver.quit();
  driver = await startZen();
  await wait(settled);

  await assertOpen("Before restart");
  await assertClosesWithinAMinute("Before restart");
});
