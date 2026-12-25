import { expect, test } from "vitest";
import { lireCentimes, texteCentimes } from "../src/core/argent";
test("montants en centimes entiers", () => {
  expect(lireCentimes("1 234,56 €")).toBe(123456);
  expect(lireCentimes("0.29")).toBe(29);
  expect(lireCentimes("19,9")).toBe(1990);
  expect(lireCentimes("200")).toBe(20000);
  expect(lireCentimes("-5")).toBeNull();
  expect(lireCentimes("1,234")).toBeNull();
  expect(lireCentimes("abc")).toBeNull();
  expect(texteCentimes(1990)).toBe("19,90");
  expect(texteCentimes(20000)).toBe("200");
});
