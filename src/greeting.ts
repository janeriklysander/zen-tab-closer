import type { PersonName } from "./person-name.ts";

export function greeting(name: PersonName): string {
  return `Hello, ${name.toString()}!`;
}
