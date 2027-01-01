/* eslint-disable golden-path/no-primitives -- this mirrors the browser API, which speaks in primitives */
import { vi } from "vitest";

const hour = 60 * 60 * 1000;

interface FakeTab {
  id: number;
  title: string;
  active: boolean;
  pinned: boolean;
  audible: boolean;
  groupId: number;
  lastAccessed: number;
}

type Trait = "pinned" | "playing sound";

/**
 * Stands in for Zen's extension API. What it returns follows what
 * `zen/zen.e2e.js` sees in the real browser.
 */
export class FakeZen {
  now = new Date("2027-01-04T08:00:00Z");
  private nextId = 1;
  private windows = 1;
  private tabs: FakeTab[] = [];
  private readonly stored = new Map<string, unknown>();

  constructor() {
    vi.stubGlobal("browser", {
      tabs: {
        query: () => Promise.resolve(this.tabs.map((tab) => ({ ...tab }))),
        remove: (ids: number[]) => {
          this.tabs = this.tabs.filter((tab) => !ids.includes(tab.id));
          return Promise.resolve();
        },
      },
      windows: {
        getAll: () =>
          Promise.resolve(Array.from({ length: this.windows }, () => ({}))),
      },
      storage: {
        local: {
          get: (key: string) =>
            Promise.resolve(
              this.stored.has(key) ? { [key]: this.stored.get(key) } : {},
            ),
          set: (values: object) => {
            for (const [key, value] of Object.entries(values)) {
              this.stored.set(key, value);
            }
            return Promise.resolve();
          },
        },
      },
    });
  }

  use(title: string, trait?: Trait): void {
    const existing = this.tabs.find((tab) => tab.title === title);
    for (const tab of this.tabs.filter((tab) => tab.active)) {
      tab.active = false;
      tab.lastAccessed = this.now.getTime();
    }
    if (existing) {
      existing.active = true;
      return;
    }
    this.tabs.push({
      id: this.nextId++,
      title,
      active: true,
      pinned: trait === "pinned",
      audible: trait === "playing sound",
      groupId: -1,
      lastAccessed: this.now.getTime(),
    });
  }

  split(left: string, right: string): void {
    for (const tab of this.tabs) {
      if ([left, right].includes(tab.title)) tab.groupId = 7;
    }
  }

  hoursPass(hours: number): void {
    this.now = new Date(this.now.getTime() + hours * hour);
  }

  openSecondWindow(): void {
    this.windows = 2;
  }

  closeSecondWindow(): void {
    this.windows = 1;
  }

  get openTabs(): string[] {
    return this.tabs.map((tab) => tab.title);
  }
}
/* eslint-enable golden-path/no-primitives -- the end of the mirrored API */
