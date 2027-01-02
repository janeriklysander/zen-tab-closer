import { recordOpened } from "./known-tabs.ts";
import { recordProtected } from "./protection.ts";
import { sweep } from "./sweep.ts";

const sweepAlarm = "sweep";
let lastSweep = Promise.resolve();

// Two sweeps at once could link the same new tab twice.
function sweepNow(): void {
  lastSweep = lastSweep
    .then(() => sweep(new Date()))
    .catch((error: unknown) => {
      console.error("The sweep failed.", error);
    });
}

browser.tabs.onActivated.addListener(sweepNow);
browser.alarms.onAlarm.addListener(sweepNow);

browser.tabs.onCreated.addListener((tab) => void recordOpened(tab, new Date()));

// The tab was protected until now, whichever way its sound or pin has changed.
browser.tabs.onUpdated.addListener(
  (_id, _change, tab) => void recordProtected(tab, new Date()),
  { properties: ["audible", "pinned"] },
);

function startSweeping(): void {
  void browser.alarms.create(sweepAlarm, { periodInMinutes: 1 });
}

// Zen forgets alarms when it quits, and runs this script after a start only for
// an event it listens to. It doesn't sweep at once, because Zen may still be
// restoring which tabs are pinned.
browser.runtime.onStartup.addListener(startSweeping);
startSweeping();
