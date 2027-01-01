import { expect, it } from "vitest";

import { InactivityLimit } from "./inactivity-limit.ts";

it.each([0, -1, Number.NaN])("refuses %s hours", (hours) => {
  expect(() => new InactivityLimit(hours)).toThrow("at least");
});
