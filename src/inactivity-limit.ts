// Installed copies already store the limit under this name.
const storageKey = "idleHours";
const millisecondsPerHour = 60 * 60 * 1000;

/** The inactive time at which a tab closes. */
export class InactivityLimit {
  private readonly hours: number;

  constructor(hours: number) {
    if (!(hours >= 1)) throw new Error("The limit must be at least 1 hour.");
    this.hours = hours;
  }

  isReached(inactiveSince: Date, now: Date): boolean {
    return (
      now.getTime() - inactiveSince.getTime() >=
      this.hours * millisecondsPerHour
    );
  }

  toHours(): number {
    return this.hours;
  }
}

const defaultInactivityLimit = new InactivityLimit(12);

export async function loadInactivityLimit(): Promise<InactivityLimit> {
  const { [storageKey]: hours } = await browser.storage.local.get(storageKey);
  return typeof hours === "number"
    ? new InactivityLimit(hours)
    : defaultInactivityLimit;
}

export async function saveInactivityLimit(
  limit: InactivityLimit,
): Promise<void> {
  await browser.storage.local.set({ [storageKey]: limit.toHours() });
}
