import { type KnownTab, loadKnownTabs } from "./known-tabs.ts";
import {
  isProtected,
  loadLastProtected,
  recordProtected,
} from "./protection.ts";

type Tab = browser.tabs.Tab;

const linkKey = "link";
// Zen adds the copies of a new tab to the other windows within milliseconds.
const mirroringTakes = 1000;

/**
 * One tab as you see it in Zen, which puts a copy of it in every window. Each
 * copy only knows when it was used in its own window, and closing one closes
 * them all.
 */
export class MirroredTab {
  private readonly copies: Tab[];
  readonly isProtected: boolean;

  constructor(copies: Tab[], everyTab: Tab[]) {
    this.copies = copies;
    this.isProtected = copies.some((copy) => isProtected(copy, everyTab));
  }

  async loadLastUsed(now: Date): Promise<Date> {
    const moments = await Promise.all(
      this.copies.map(async (copy) => [
        new Date(copy.lastAccessed ?? now),
        (await loadLastProtected(copy)) ?? new Date(0),
      ]),
    );
    return latest(...moments.flat());
  }

  async recordProtected(now: Date): Promise<void> {
    await Promise.all(this.copies.map((copy) => recordProtected(copy, now)));
  }

  /** Closes it in one window, and Zen closes the copies in the others. */
  async close(): Promise<void> {
    // Duplicating a tab also duplicates its link, so a window can hold several.
    const [inOneWindow = []] = Map.groupBy(
      this.copies,
      (copy) => copy.windowId,
    ).values();
    await browser.tabs.remove(inOneWindow.flatMap((copy) => copy.id ?? []));
  }
}

export function latest(...moments: Date[]): Date {
  return new Date(Math.max(...moments.map((moment) => moment.getTime())));
}

export async function loadMirroredTabs(now: Date): Promise<MirroredTab[]> {
  const known = await loadKnownTabs();
  const everyTab = known.map(({ tab }) => tab);

  const withLinks = await Promise.all(
    known.map(async (knownTab) => ({
      ...knownTab,
      link: await loadLink(knownTab.tab),
    })),
  );
  const byLink = Map.groupBy(withLinks, ({ link }) => link);
  const unlinked = byLink.get(undefined) ?? [];
  byLink.delete(undefined);

  const severalWindows = new Set(everyTab.map((tab) => tab.windowId)).size > 1;
  const groups = [
    ...[...byLink.values()].map((copies) => copies.map(({ tab }) => tab)),
    ...(await linkCopies(unlinked, severalWindows ? "several" : "one", now)),
  ];
  return groups.map((copies) => new MirroredTab(copies, everyTab));
}

/**
 * Links the copies of each new tab. Zen doesn't say which tabs are copies of
 * each other, but it keeps the link on a tab when it restarts, and when it
 * copies the tab into a new window.
 */
async function linkCopies(
  tabs: KnownTab[],
  windows: "one" | "several",
  now: Date,
): Promise<Tab[][]> {
  const alreadyOpen = tabs
    .filter(({ openedAt }) => openedAt === undefined)
    .map(({ tab }) => tab);
  const bursts = burstsOf(tabs);
  const complete = bursts.filter(
    ({ end }) => now.getTime() - end.getTime() > mirroringTakes,
  );
  const incomplete = bursts.filter((burst) => !complete.includes(burst));

  const groups = complete.flatMap((burst) => pairAcrossWindows(burst.tabs));
  if (windows === "one") groups.push(...alreadyOpen.map((tab) => [tab]));
  await Promise.all(groups.map(saveLink));

  // Until their copies are known, such tabs stay open while any of them is used.
  const unknown = windows === "one" ? [] : [alreadyOpen];
  return [...groups, ...unknown, ...incomplete.map(({ tabs }) => tabs)];
}

/** Tabs that were opened so soon after each other that some may be copies. */
interface Burst {
  tabs: Tab[];
  end: Date;
}

function burstsOf(tabs: KnownTab[]): Burst[] {
  const bursts: Burst[] = [];
  const opened = tabs
    .flatMap(({ tab, openedAt }) => (openedAt ? [{ tab, openedAt }] : []))
    .toSorted((a, b) => a.openedAt.getTime() - b.openedAt.getTime());
  for (const { tab, openedAt } of opened) {
    const last = bursts.at(-1);
    if (last && openedAt.getTime() - last.end.getTime() <= mirroringTakes) {
      last.tabs.push(tab);
      last.end = openedAt;
    } else {
      bursts.push({ tabs: [tab], end: openedAt });
    }
  }
  return bursts;
}

/** Pairs the first new tab of each window, then the second, and so on. */
function pairAcrossWindows(burst: Tab[]): Tab[][] {
  const perWindow = [...Map.groupBy(burst, (tab) => tab.windowId).values()].map(
    (tabs) => tabs.toSorted((a, b) => (a.id ?? 0) - (b.id ?? 0)),
  );
  const [first = [], ...others] = perWindow;
  if (others.some((tabs) => tabs.length !== first.length)) return [burst];
  return first.map((_, index) =>
    perWindow.flatMap((tabs) => tabs.slice(index, index + 1)),
  );
}

async function loadLink(tab: Tab): Promise<unknown> {
  return browser.sessions.getTabValue(tab.id ?? -1, linkKey);
}

async function saveLink(copies: Tab[]): Promise<void> {
  const link = crypto.randomUUID();
  await Promise.all(
    copies.map(async ({ id }) => {
      if (id !== undefined) {
        await browser.sessions.setTabValue(id, linkKey, link);
      }
    }),
  );
}
