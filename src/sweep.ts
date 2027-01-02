import { loadInactivityLimit } from "./inactivity-limit.ts";
import { latest, loadMirroredTabs } from "./mirrored-tab.ts";

// Installed copies already store the reset under this name.
const resetKey = "countingSince";

/** Closes the inactive tabs of every Space and window. */
export async function sweep(now: Date): Promise<void> {
  const limit = await loadInactivityLimit();
  const reset = await loadReset(now);

  for (const tab of await loadMirroredTabs(now)) {
    if (tab.isProtected) {
      await tab.recordProtected(now);
    } else if (
      limit.isReached(latest(await tab.loadLastUsed(now), reset), now)
    ) {
      await tab.close();
    }
  }
}

async function loadReset(now: Date): Promise<Date> {
  const { [resetKey]: reset } = await browser.storage.local.get(resetKey);
  if (typeof reset === "number") return new Date(reset);
  await browser.storage.local.set({ [resetKey]: now.getTime() });
  return now;
}
