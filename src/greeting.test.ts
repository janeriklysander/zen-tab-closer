import { expect, it } from "vitest";

import { greeting } from "./greeting.ts";
import { PersonName } from "./person-name.ts";

it("greets by name", () => {
  expect(greeting(new PersonName("Ada"))).toBe("Hello, Ada!");
});
