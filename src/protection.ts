type Tab = browser.tabs.Tab;

const ungrouped = -1;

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

/** Remembers that the tabs were protected until now. */
export async function recordProtected(tabs: Tab[], now: Date): Promise<void> {
  await browser.storage.session.set(
    Object.fromEntries(tabs.map((tab) => [storageKey(tab), now.getTime()])),
  );
}

/** When each tab was last protected, for the tabs that have been. */
export async function loadLastProtected(tabs: Tab[]): Promise<Map<Tab, Date>> {
  const stored = await browser.storage.session.get(tabs.map(storageKey));
  return new Map(
    tabs.flatMap((tab) => {
      const moment: unknown = stored[storageKey(tab)];
      return typeof moment === "number" ? [[tab, new Date(moment)]] : [];
    }),
  );
}

function storageKey(tab: Tab): string {
  return `lastProtected:${String(tab.id)}`;
}
