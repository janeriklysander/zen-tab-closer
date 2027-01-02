/* eslint-disable golden-path/no-primitives -- this mirrors the browser API, which speaks in primitives */
import { vi } from "vitest";

import { recordOpened } from "./known-tabs.ts";

const hour = 60 * 60 * 1000;

interface FakeTab {
  id: number;
  windowId: number;
  space: string;
  title: string;
  active: boolean;
  pinned: boolean;
  audible: boolean;
  groupId: number;
  lastAccessed: number;
  values: Map<string, unknown>;
}

type Trait = "pinned" | "playing sound";

function fakeStorage(): object {
  const stored = new Map<string, unknown>();
  return {
    get: (keys: string | string[] = [...stored.keys()]) =>
      Promise.resolve(
        Object.fromEntries(
          [keys]
            .flat()
            .filter((key) => stored.has(key))
            .map((key) => [key, stored.get(key)]),
        ),
      ),
    set: (values: object) => {
      for (const [key, value] of Object.entries(values)) stored.set(key, value);
      return Promise.resolve();
    },
    remove: (keys: string[]) => {
      for (const key of keys) stored.delete(key);
      return Promise.resolve();
    },
  };
}

/**
 * Stands in for Zen's extension API. What it returns follows what
 * `zen/zen.e2e.js` sees in the real browser: it lists only the tabs of the
 * Space on screen, and shows a copy of every tab in each window.
 */
export class FakeZen {
  now = new Date("2027-01-04T08:00:00Z");
  private nextId = 1;
  private space = "Home";
  private windows = [1];
  private tabs: FakeTab[] = [];

  constructor() {
    vi.stubGlobal("browser", {
      tabs: {
        query: () =>
          Promise.resolve(
            this.tabs.filter((tab) => tab.space === this.space).map(shown),
          ),
        get: (id: number) => this.withTab(id, shown),
        remove: (ids: number[]) => {
          const titles = this.tabs
            .filter((tab) => ids.includes(tab.id))
            .map((tab) => tab.title);
          this.tabs = this.tabs.filter((tab) => !titles.includes(tab.title));
          return Promise.resolve();
        },
      },
      sessions: {
        getTabValue: (id: number, key: string) =>
          this.withTab(id, (tab) => tab.values.get(key)),
        setTabValue: (id: number, key: string, value: unknown) =>
          this.withTab(id, (tab) => void tab.values.set(key, value)),
      },
      storage: { local: fakeStorage(), session: fakeStorage() },
    });
  }

  async use(title: string, trait?: Trait): Promise<void> {
    await this.useIn(1, title, trait);
  }

  async useInSecondWindow(title: string): Promise<void> {
    await this.useIn(2, title);
  }

  private async useIn(
    windowId: number,
    title: string,
    trait?: Trait,
  ): Promise<void> {
    if (!this.tabs.some((tab) => tab.title === title)) {
      await this.open(title, trait);
    }
    for (const tab of this.tabs.filter((tab) => tab.windowId === windowId)) {
      if (tab.active) tab.lastAccessed = this.now.getTime();
      tab.active = tab.title === title;
    }
  }

  private async open(title: string, trait?: Trait): Promise<void> {
    for (const windowId of this.windows) {
      const tab = {
        id: this.nextId++,
        windowId,
        space: this.space,
        title,
        active: false,
        pinned: trait === "pinned",
        audible: trait === "playing sound",
        groupId: -1,
        lastAccessed: this.now.getTime(),
        values: new Map(),
      };
      this.tabs.push(tab);
      await recordOpened(shown(tab) as browser.tabs.Tab, this.now);
    }
  }

  switchToSpace(space: string): void {
    this.space = space;
    for (const tab of this.tabs.filter((tab) => tab.active)) {
      tab.active = false;
      tab.lastAccessed = this.now.getTime();
    }
  }

  unpin(title: string): void {
    for (const copy of this.copiesOf(title)) copy.pinned = false;
  }

  stopSound(title: string): void {
    for (const copy of this.copiesOf(title)) copy.audible = false;
  }

  split(left: string, right: string): void {
    for (const tab of [...this.copiesOf(left), ...this.copiesOf(right)]) {
      tab.groupId = 7;
    }
  }

  hoursPass(hours: number): void {
    this.now = new Date(this.now.getTime() + hours * hour);
  }

  openSecondWindow(): void {
    const copies = this.tabs.map((tab) => ({
      ...tab,
      id: this.nextId++,
      windowId: 2,
      active: false,
      values: new Map(tab.values),
    }));
    this.windows.push(2);
    this.tabs.push(...copies);
  }

  closeSecondWindow(): void {
    this.windows = [1];
    this.tabs = this.tabs.filter((tab) => tab.windowId !== 2);
  }

  private copiesOf(title: string): FakeTab[] {
    return this.tabs.filter((tab) => tab.title === title);
  }

  private withTab<Result>(
    id: number,
    run: (tab: FakeTab) => Result,
  ): Promise<Result> {
    const tab = this.tabs.find((tab) => tab.id === id);
    return tab === undefined
      ? Promise.reject(new Error(`Invalid tab ID: ${String(id)}`))
      : Promise.resolve(run(tab));
  }

  get openTabs(): string[] {
    return [...new Set(this.tabs.map((tab) => tab.title))];
  }
}

/** What an extension without the `tabs` permission sees of a tab. */
function shown(tab: FakeTab): object {
  return {
    id: tab.id,
    windowId: tab.windowId,
    active: tab.active,
    pinned: tab.pinned,
    audible: tab.audible,
    groupId: tab.groupId,
    lastAccessed: tab.lastAccessed,
  };
}
/* eslint-enable golden-path/no-primitives -- the end of the mirrored API */
