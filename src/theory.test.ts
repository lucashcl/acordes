import { test, expect } from "bun:test";
import { analyze, formatName, PRESETS, type Voicing } from "./theory";

const nameOf = (v: Voicing) => {
  const a = analyze(v);
  if (a.kind === "chord") return formatName(a.best.name);
  if (a.kind === "empty") return "";
  return formatName(a.name);
};

for (const p of PRESETS) {
  test(`preset ${p.label}`, () => expect(nameOf(p.voicing)).toBe(p.label));
}

test("Dm7(11) é quartal", () => {
  const a = analyze([null, null, 0, 0, 1, 1]);
  expect(a.kind === "chord" && a.quartal).toBe(true);
});

test("Ealt detalha as tensões", () => {
  const a = analyze([0, null, 0, 1, 1, 3]);
  expect(a.kind === "chord" && a.best.name.detail).toBe("E7(♯9,♭13)");
});

test("acordes comuns", () => {
  expect(nameOf([null, 3, 2, 0, 1, 0])).toBe("C");
  expect(nameOf([0, 2, 2, 1, 0, 0])).toBe("E");
  expect(nameOf([null, 0, 2, 2, 1, 0])).toBe("Am");
  expect(nameOf([3, 2, 0, 0, 0, 3])).toBe("G");
  expect(nameOf([null, null, 0, 2, 3, 1])).toBe("Dm");
  expect(nameOf([0, 2, 0, 1, 0, 0])).toBe("E7");
  expect(nameOf([null, 3, 2, 3, 1, 0])).toBe("C7");
  expect(nameOf([0, 2, 2, 0, 0, 0])).toBe("Em");
  expect(nameOf([null, 0, 2, 2, 2, 0])).toBe("A");
  expect(nameOf([0, 3, 2, 0, 1, 0])).toBe("C/E");
  expect(nameOf([2, 0, 0, 2, 3, 2])).toBe("D/F♯");
  expect(nameOf([null, 3, 0, 2, 3, 0])).not.toBe("");
  expect(nameOf([null, 2, 1, 2, 0, 2])).toBe("B7");
  expect(nameOf([null, null, 0, 2, 1, 2])).toBe("D7");
  expect(nameOf([null, null, 3, 2, 1, 0])).toBe("Fmaj7");
  expect(nameOf([null, 3, 5, 5, 4, 3])).toBe("Cm");
});

test("notas e intervalos", () => {
  expect(nameOf([null, null, null, 2, null, null])).toBe("A");
  expect(nameOf([0, 2, null, null, null, null])).toBe("E5");
});
