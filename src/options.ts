import { IdleLimit, loadIdleLimit, saveIdleLimit } from "./idle-limit.ts";

const input = document.querySelector<HTMLInputElement>("#idle-hours");
if (input === null) throw new Error("The options page has no hours field.");

input.valueAsNumber = (await loadIdleLimit()).toHours();

input.addEventListener("change", () => {
  if (input.reportValidity()) {
    void saveIdleLimit(new IdleLimit(input.valueAsNumber));
  }
});
