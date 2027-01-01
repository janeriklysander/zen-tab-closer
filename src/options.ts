import {
  InactivityLimit,
  loadInactivityLimit,
  saveInactivityLimit,
} from "./inactivity-limit.ts";

const input = document.querySelector<HTMLInputElement>("#inactive-hours");
if (input === null) throw new Error("The options page has no hours field.");

input.valueAsNumber = (await loadInactivityLimit()).toHours();

input.addEventListener("change", () => {
  if (input.reportValidity()) {
    void saveInactivityLimit(new InactivityLimit(input.valueAsNumber));
  }
});
