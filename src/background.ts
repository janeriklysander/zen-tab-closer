import { recordProtected } from "./protection.ts";
import { sweep } from "./sweep.ts";

const sweepAlarm = "sweep";

function sweepNow(): void {
  void sweep(new Date());
}

// Zen only shows extensions the tabs of the Space on screen, so the alarm also
// has to catch the inactive tabs of a Space you have just switched to.
browser.tabs.onActivated.addListener(sweepNow);
browser.windows.onCreated.addListener(sweepNow);
browser.alarms.onAlarm.addListener(sweepNow);

// A sweep can't see a tab of another Space stop playing sound, but this can. The
// tab was protected until now, whichever way its sound or pin has changed.
browser.tabs.onUpdated.addListener(
  (_id, _change, tab) => void recordProtected([tab], new Date()),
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
