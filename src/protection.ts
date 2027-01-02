type Tab = browser.tabs.Tab;

const ungrouped = -1;
const lastProtectedKey = "lastProtected";
const precision = 5 * 60 * 1000;

export function isProtected(tab: Tab, tabs: Tab[]): boolean {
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

/**
 * Remembers that the tab was protected until now. Zen keeps this on the tab when
 * it restarts, and writes its whole session to disk each time it changes.
 */
export async function recordProtected(tab: Tab, now: Date): Promise<void> {
  const recorded = await loadLastProtected(tab);
  const isRecent =
    recorded !== undefined && now.getTime() - recorded.getTime() < precision;
  if (tab.id === undefined || isRecent) return;
  await browser.sessions.setTabValue(tab.id, lastProtectedKey, now.getTime());
}

export async function loadLastProtected(tab: Tab): Promise<Date | undefined> {
  if (tab.id === undefined) return undefined;
  const moment: unknown = await browser.sessions.getTabValue(
    tab.id,
    lastProtectedKey,
  );
  return typeof moment === "number" ? new Date(moment) : undefined;
}
