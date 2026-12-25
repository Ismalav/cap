import { expect, test } from "vitest";
import { compter, HIRAGANA, KATAKANA } from "../src/core/kana";
test("46 kana, bien associés à leur lecture", () => {
  const h = HIRAGANA.filter(Boolean) as any[];
  const k = KATAKANA.filter(Boolean) as any[];
  expect(h.length).toBe(46);
  const de = (l: any[], r: string) => l.find((x) => x.r === r).k;
  expect([de(h, "a"), de(h, "shi"), de(h, "yo"), de(h, "wo"), de(h, "n")].join("")).toBe("あしよをん");
  expect([de(k, "a"), de(k, "shi"), de(k, "yo"), de(k, "wo"), de(k, "n")].join("")).toBe("アシヨヲン");
  expect(compter("hiragana", { id: "x", k_あ: true, k_い: false })).toBe(1);
});
