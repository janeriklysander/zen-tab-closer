import { expect, it } from "vitest";

import { FakeZen } from "./fake-zen.ts";
import { InactivityLimit, saveInactivityLimit } from "./inactivity-limit.ts";
import { sweep } from "./sweep.ts";

it("closes a tab after 12 hours of inactive time", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  await zen.use("News");
  await zen.use("Mail");

  zen.hoursPass(12);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Mail"]);
});

it("keeps pinned tabs and Essentials", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  await zen.use("Calendar", "pinned");
  await zen.use("Mail");

  zen.hoursPass(12);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Calendar", "Mail"]);
});

it("keeps a tab that is playing sound", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  await zen.use("Radio", "playing sound");
  await zen.use("Mail");

  zen.hoursPass(12);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Radio", "Mail"]);
});

it("keeps the other half of the split view on screen", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  await zen.use("Docs");
  await zen.use("Editor");
  zen.split("Docs", "Editor");

  zen.hoursPass(12);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Docs", "Editor"]);
});

it("resets inactive time on installing", async () => {
  const zen = new FakeZen();
  await zen.use("News");
  await zen.use("Mail");
  zen.hoursPass(20);

  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["News", "Mail"]);

  zen.hoursPass(12);
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["Mail"]);
});

it("closes the inactive tabs of a Space that is not on screen", async () => {
  const zen = new FakeZen();
  await zen.use("News");
  await sweep(zen.now);
  zen.switchToSpace("Work");
  await zen.use("Tickets");

  zen.hoursPass(12);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Tickets"]);
});

it("closes inactive tabs while a second window is open", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  await zen.use("News");
  await zen.use("Mail");
  zen.hoursPass(1);
  await sweep(zen.now);
  zen.openSecondWindow();
  await zen.useInSecondWindow("Mail");

  zen.hoursPass(12);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Mail"]);
});

it("keeps a tab that is only used in the second window", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  await zen.use("News");
  await zen.use("Mail");
  zen.hoursPass(1);
  await sweep(zen.now);
  zen.openSecondWindow();
  await zen.useInSecondWindow("News");

  zen.hoursPass(12);
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["News", "Mail"]);

  zen.closeSecondWindow();
  zen.hoursPass(1);
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["News", "Mail"]);
});

it("tells apart tabs opened together while a second window is open", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  zen.openSecondWindow();
  await zen.use("News");
  await zen.use("Weather");
  await zen.use("Mail");
  await zen.useInSecondWindow("Weather");

  zen.hoursPass(12);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Weather", "Mail"]);
});

it("closes tabs at the inactivity limit chosen in the settings", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  await saveInactivityLimit(new InactivityLimit(8));
  await zen.use("News");
  await zen.use("Mail");

  zen.hoursPass(8);
  await sweep(zen.now);

  expect(zen.openTabs).toEqual(["Mail"]);
});

it("counts inactive time from when the sound stopped", async () => {
  const zen = new FakeZen();
  await sweep(zen.now);
  await zen.use("Radio", "playing sound");
  await zen.use("Mail");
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
  await zen.use("Calendar", "pinned");
  await zen.use("Mail");
  zen.hoursPass(13);
  await sweep(zen.now);

  zen.unpin("Calendar");
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["Calendar", "Mail"]);

  zen.hoursPass(12);
  await sweep(zen.now);
  expect(zen.openTabs).toEqual(["Mail"]);
});
