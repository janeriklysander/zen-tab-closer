const storageKey = "idleHours";
const millisecondsPerHour = 60 * 60 * 1000;

/** How long a tab may go unused before it closes. */
export class IdleLimit {
  private readonly hours: number;

  constructor(hours: number) {
    if (!(hours >= 1)) throw new Error("The limit must be at least 1 hour.");
    this.hours = hours;
  }

  isReached(lastUsed: Date, now: Date): boolean {
    return (
      now.getTime() - lastUsed.getTime() >= this.hours * millisecondsPerHour
    );
  }

  toHours(): number {
    return this.hours;
  }
}

const defaultIdleLimit = new IdleLimit(12);

export async function loadIdleLimit(): Promise<IdleLimit> {
  const { [storageKey]: hours } = await browser.storage.local.get(storageKey);
  return typeof hours === "number" ? new IdleLimit(hours) : defaultIdleLimit;
}

export async function saveIdleLimit(limit: IdleLimit): Promise<void> {
  await browser.storage.local.set({ [storageKey]: limit.toHours() });
}
