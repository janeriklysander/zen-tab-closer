import { expect, it } from "vitest";

import { IdleLimit } from "./idle-limit.ts";

it.each([0, -1, Number.NaN])("refuses %s hours", (hours) => {
  expect(() => new IdleLimit(hours)).toThrow("at least");
});
