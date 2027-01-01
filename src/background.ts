import { sweep } from "./sweep.ts";

const sweepAlarm = "sweep";

function sweepNow(): void {
  void sweep(new Date());
}

// Zen only shows extensions the tabs of the Space on screen, so the alarm also
// has to catch the unused tabs of a Space you have just switched to.
browser.tabs.onActivated.addListener(sweepNow);
browser.windows.onCreated.addListener(sweepNow);
browser.alarms.onAlarm.addListener(sweepNow);

void browser.alarms.create(sweepAlarm, { periodInMinutes: 1 });
