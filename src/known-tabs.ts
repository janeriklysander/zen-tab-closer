type Tab = browser.tabs.Tab;

const seenPrefix = "seen:";
const openedPrefix = "opened:";

/** A tab the extension has seen since Zen started. */
export interface KnownTab {
  tab: Tab;
  /** Missing for a tab that was open before the extension was. */
  openedAt: Date | undefined;
}

/** Remembers when a tab was opened. */
export async function recordOpened(tab: Tab, now: Date): Promise<void> {
  const id = String(tab.id);
  await browser.storage.session.set({
    [seenPrefix + id]: true,
    [openedPrefix + id]: now.getTime(),
  });
}

/**
 * Finds the tabs of every Space seen since Zen started. Zen only lists those of
 * the Space on screen, but still finds the others by the ids they had.
 */
export async function loadKnownTabs(): Promise<KnownTab[]> {
  const onScreen = await browser.tabs.query({});
  await browser.storage.session.set(
    Object.fromEntries(
      onScreen.map((tab) => [seenPrefix + String(tab.id), true]),
    ),
  );

  const stored = await browser.storage.session.get();
  const ids = Object.keys(stored)
    .filter((key) => key.startsWith(seenPrefix))
    .map((key) => key.slice(seenPrefix.length));

  const known = await Promise.all(
    ids.map(async (id) => {
      const tab = await browser.tabs.get(Number(id)).catch(() => undefined);
      if (tab === undefined) {
        await browser.storage.session.remove([
          seenPrefix + id,
          openedPrefix + id,
        ]);
        return [];
      }
      const openedAt: unknown = stored[openedPrefix + id];
      return [
        {
          tab,
          openedAt:
            typeof openedAt === "number" ? new Date(openedAt) : undefined,
        },
      ];
    }),
  );
  return known.flat();
}
