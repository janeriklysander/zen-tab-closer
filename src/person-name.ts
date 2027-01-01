export class PersonName {
  private readonly value: string;

  constructor(value: string) {
    if (value.trim() === "") throw new Error("A name can't be empty.");
    this.value = value;
  }

  toString(): string {
    return this.value;
  }
}
