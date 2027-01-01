import { greeting } from "./greeting.ts";
import { PersonName } from "./person-name.ts";

console.log(greeting(new PersonName("world")));
