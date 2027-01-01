import { expect, it } from "vitest";

import { FakeZen } from "./fake-zen.ts";
import { InactivityLimit, saveInactivityLimit } from "./inactivity-limit.ts";
import { sweep } from "./sweep.ts";

it("closes a tab after 12 hours of inactive time", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  zen.use("News");
  zen.use("Mail");

  zen.hoursPass(12);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Mail"]);
});

it("keeps pinned tabs and Essentials", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  zen.use("Calendar", "pinned");
  zen.use("Mail");

  zen.hoursPass(12);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Calendar", "Mail"]);
});

it("keeps a tab that is playing sound", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  zen.use("Radio", "playing sound");
  zen.use("Mail");

  zen.hoursPass(12);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Radio", "Mail"]);
});

it("keeps the other half of the split view on screen", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  zen.use("Docs");
  zen.use("Editor");
  zen.split("Docs", "Editor");

  zen.hoursPass(12);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Docs", "Editor"]);
});

it("resets inactive time on installing", async () => {
  const zen = new FakeZen();
  zen.use("News");
  zen.use("Mail");
  zen.hoursPass(20);

  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["News", "Mail"]);

  zen.hoursPass(12);
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["Mail"]);
});

// Zen shows the same tabs in every window, but each copy only knows when it was
// used in its own window, and closing one copy closes them all.
it("resets inactive time while a second window is open", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  zen.use("News");
  zen.use("Mail");
  zen.openSecondWindow();

  zen.hoursPass(12);
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["News", "Mail"]);

  zen.closeSecondWindow();
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["News", "Mail"]);

  zen.hoursPass(12);
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["Mail"]);
});

it("closes tabs at the inactivity limit chosen in the settings", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  await saveInactivityLimit(new InactivityLimit(8));
  zen.use("News");
  zen.use("Mail");

  zen.hoursPass(8);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Mail"]);
});

it("counts inactive time from when the sound stopped", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  zen.use("Radio", "playing sound");
  zen.use("Mail");
  zen.hoursPass(13);
  await sweep(zen.now);

  zen.stopSound("Radio");
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["Radio", "Mail"]);

  zen.hoursPass(12);
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["Mail"]);
});

it("counts inactive time from when the tab was unpinned", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  zen.use("Calendar", "pinned");
  zen.use("Mail");
  zen.hoursPass(13);
  await sweep(zen.now);

  zen.unpin("Calendar");
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["Calendar", "Mail"]);

  zen.hoursPass(12);
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["Mail"]);
});
