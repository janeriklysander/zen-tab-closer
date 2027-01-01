import { loadInactivityLimit } from "./inactivity-limit.ts";
import {
  isProtected,
  loadLastProtected,
  recordProtected,
} from "./protection.ts";

// Installed copies already store the last reset under this name.
const lastResetKey = "countingSince";

/** Closes the inactive tabs. */
export async function sweep(now: Date): Promise<void> {
  // Zen mirrors every tab in each window, and closing one copy closes them all.
  // A copy only knows when it was used in its own window, so it can look
  // inactive while the same tab is on screen in another one.
  if (await severalWindowsAreOpen()) {
    await reset(now);
    return;
  }

  const limit = await loadInactivityLimit();
  const lastReset = await loadLastReset(now);
  const tabs = await browser.tabs.query({});

  await recordProtected(
    tabs.filter((tab) => isProtected(tab, tabs)),
    now,
  );
  const lastProtected = await loadLastProtected(tabs);

  const inactive = tabs.filter((tab) => {
    const inactiveSince = latest(
      new Date(tab.lastAccessed ?? now),
      lastProtected.get(tab) ?? lastReset,
      lastReset,
    );
    return !isProtected(tab, tabs) && limit.isReached(inactiveSince, now);
  });
  await browser.tabs.remove(inactive.flatMap((tab) => tab.id ?? []));
}

async function severalWindowsAreOpen(): Promise<boolean> {
  const windows = await browser.windows.getAll({ windowTypes: ["normal"] });
  return windows.length > 1;
}

function latest(...moments: Date[]): Date {
  return new Date(Math.max(...moments.map((moment) => moment.getTime())));
}

async function loadLastReset(now: Date): Promise<Date> {
  const { [lastResetKey]: lastReset } =
    await browser.storage.local.get(lastResetKey);
  if (typeof lastReset === "number") return new Date(lastReset);
  await reset(now);
  return now;
}

async function reset(now: Date): Promise<void> {
  await browser.storage.local.set({ [lastResetKey]: now.getTime() });
}
