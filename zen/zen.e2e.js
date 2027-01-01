// Installs the built extension in a real Zen and checks what it closes.
// Zen changes how tabs work underneath extensions, so run this after a Zen
// update that touches Spaces, Essentials, split views or window sync.
/* global browser, window, gBrowser, gZenWorkspaces, gZenPinnedTabManager, gZenViewSplitter, OpenBrowserWindow, Services, WebExtensionPolicy -- the functions passed to inZen and inSettings run inside Zen */
import assert from "node:assert/strict";
import { resolve } from "node:path";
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
let driver;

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

async function leaveUnusedFor13Hours(...titles) {
  await inZen((titles) => {
    for (const tab of gZenWorkspaces.allStoredTabs) {
      if (titles.includes(tab.label)) {
        tab.updateLastAccessed(Date.now() - 13 * 60 * 60 * 1000);
      }
    }
  }, titles);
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
  const options = new Options()
    .setBinary(ZEN_BINARY)
    .addArguments("-headless")
    .setPreference("zen.welcome-screen.seen", true);
  driver = await new Builder()
    .forBrowser("firefox")
    .setFirefoxOptions(options)
    .setFirefoxService(new ServiceBuilder(GECKODRIVER))
    .build();
  await driver.installAddon(
    resolve("artifacts/zen_tab_closer-1.0.0.zip"),
    true,
  );
  await wait(settled);
});

after(() => driver.quit());

beforeEach(() =>
  inSettings(() => browser.storage.local.set({ countingSince: 0 })),
);

it("closes an unused tab, and keeps Essentials, pinned and recent ones", async () => {
  for (const title of ["Old", "Recent", "Pinned", "Essential", "Current"]) {
    await openTab(title);
  }
  await inZen(() => {
    const named = (title) => gBrowser.tabs.find((tab) => tab.label === title);
    gBrowser.pinTab(named("Pinned"));
    gZenPinnedTabManager.addToEssentials(named("Essential"));
  });
  await leaveUnusedFor13Hours("Old", "Pinned", "Essential");

  await switchTo("Current");

  await assertClosesWithinAMinute("Old");
  await assertOpen("Recent", "Pinned", "Essential", "Current");
});

it("closes an unused tab of another Space after switching to it", async () => {
  await openTab("Left behind");
  const home = await inZen(() => gZenWorkspaces.activeWorkspace);
  await inZen(() => void gZenWorkspaces.createAndSaveWorkspace("Second"));
  await wait(settled);
  await openTab("In second Space");
  await switchTo("In second Space");
  await leaveUnusedFor13Hours("Left behind");

  await inZen((id) => void gZenWorkspaces.changeWorkspaceWithID(id), home);
  await wait(settled);

  await assertClosesWithinAMinute("Left behind");
  await assertOpen("In second Space");
});

it("closes an unused tab while nobody touches Zen", async () => {
  await openTab("Forgotten");
  await leaveUnusedFor13Hours("Forgotten");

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
  await leaveUnusedFor13Hours("Left");

  await switchTo("Right");

  await assertOpen("Left", "Middle", "Right");
});

it("saves the number of hours chosen in the settings", async () => {
  const saved = await inSettings(async () => {
    const field = window.document.querySelector("#idle-hours");
    const shown = field.valueAsNumber;
    field.value = "8";
    field.dispatchEvent(new window.Event("change"));
    const { idleHours } = await browser.storage.local.get("idleHours");
    return { shown, idleHours };
  });

  assert.deepEqual(saved, { shown: 12, idleHours: 8 });
});

it("keeps a tab that looks unused here but is in use in a second window", async () => {
  await openTab("Shared");
  await inZen(() => {
    window.secondWindow = OpenBrowserWindow();
  });
  await wait(4000);
  await leaveUnusedFor13Hours("Shared");

  await openTab("Other");
  await switchTo("Other");
  await assertOpen("Shared");

  await inZen(() => {
    window.secondWindow.close();
  });
  await wait(settled);
  await openTab("Another");
  await switchTo("Another");
  await assertOpen("Shared");
});
