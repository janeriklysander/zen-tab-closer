import { type IdleLimit, loadIdleLimit } from "./idle-limit.ts";

type Tab = browser.tabs.Tab;

const countingSinceKey = "countingSince";
const ungrouped = -1;

/** Closes the tabs that have gone unused for longer than the idle limit. */
export async function sweep(now: Date): Promise<void> {
  // Zen mirrors every tab in each window, and closing one copy closes them all.
  // A copy only knows when it was used in its own window, so it can look unused
  // while the same tab is in use in another one.
  if (await severalWindowsAreOpen()) {
    await startCountingFrom(now);
    return;
  }

  const limit = await loadIdleLimit();
  const countingSince = await loadCountingSince(now);
  const tabs = await browser.tabs.query({});
  const inactive = tabs.filter(
    (tab) =>
      !isInUse(tab, tabs) && isPastLimit(tab, { limit, countingSince, now }),
  );
  await browser.tabs.remove(inactive.flatMap((tab) => tab.id ?? []));
}

async function severalWindowsAreOpen(): Promise<boolean> {
  const windows = await browser.windows.getAll({ windowTypes: ["normal"] });
  return windows.length > 1;
}

function isInUse(tab: Tab, tabs: Tab[]): boolean {
  return (
    tab.active ||
    tab.pinned ||
    tab.audible === true ||
    isInSplitViewOnScreen(tab, tabs)
  );
}

// Zen gives the tabs of a split view a group of their own.
function isInSplitViewOnScreen(tab: Tab, tabs: Tab[]): boolean {
  return (
    tab.groupId !== undefined &&
    tab.groupId !== ungrouped &&
    tabs.some((other) => other.active && other.groupId === tab.groupId)
  );
}

interface Countdown {
  limit: IdleLimit;
  countingSince: Date;
  now: Date;
}

function isPastLimit(
  tab: Tab,
  { limit, countingSince, now }: Countdown,
): boolean {
  const lastAccessed = new Date(tab.lastAccessed ?? now);
  const idleSince = lastAccessed > countingSince ? lastAccessed : countingSince;
  return limit.isReached(idleSince, now);
}

async function loadCountingSince(now: Date): Promise<Date> {
  const { [countingSinceKey]: since } =
    await browser.storage.local.get(countingSinceKey);
  if (typeof since === "number") return new Date(since);
  await startCountingFrom(now);
  return now;
}

async function startCountingFrom(now: Date): Promise<void> {
  await browser.storage.local.set({ [countingSinceKey]: now.getTime() });
}
