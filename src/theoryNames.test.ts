import { expect, test } from "bun:test";
import { TUNING, analyze, formatName, type ChordName, type Voicing } from "./theory";

// Intervalos (semitons a partir da fundamental) que cada cifra diz ou deixa subentendidos.
const QUALITY: Record<string, number[]> = {
  "": [4], m: [3], "5": [], "+": [4, 8], "°": [3, 6], "°7": [3, 6, 9],
  "6": [4, 9], m6: [3, 9], "6/9": [4, 9, 2], "m6/9": [3, 9, 2],
  add9: [4, 2], add11: [4, 5], madd9: [3, 2], madd11: [3, 5],
  "7": [4, 10], "9": [4, 10, 2], "13": [4, 10, 9, 2],
  m7: [3, 10], m9: [3, 10, 2], m11: [3, 10, 5, 2], m13: [3, 10, 9, 2, 5],
  maj7: [4, 11], maj9: [4, 11, 2], maj13: [4, 11, 9, 2],
  sus4: [5], sus2: [2], "6sus4": [5, 9], "6sus2": [2, 9],
  "7sus4": [5, 10], "9sus4": [5, 10, 2], "13sus4": [5, 10, 9, 2], "7sus2": [2, 10],
  maj7sus4: [5, 11], maj9sus4: [5, 11, 2], maj7sus2: [2, 11],
  alt: [4, 10, 1, 3, 6, 8],
};
const PARENS: Record<string, number[]> = {
  "♭5": [6], "♯5": [8], "♭9": [1], "9": [2], "♯9": [3], "11": [5], "♯11": [6], "♭13": [8], "13": [9],
  add9: [2], add11: [5], add13: [9], maj7: [11], no3: [],
};
const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pcOf = (n: string) => (LETTER[n[0]!]! + (n[1] === "♯" ? 1 : n[1] === "♭" ? -1 : 0) + 12) % 12;

function unnamed(name: ChordName, pcs: number[]): number[] {
  const root = pcOf(name.root);
  const quality = QUALITY[name.quality];
  if (!quality) throw new Error(`qualidade sem intervalos no teste: ${name.quality}`);
  const said = new Set([0, 7, ...quality, ...name.parens.flatMap((p) => PARENS[p]!)]);
  if (name.bass) said.add((pcOf(name.bass) - root + 12) % 12);
  return pcs.map((pc) => (pc - root + 12) % 12).filter((i) => !said.has(i));
}

test("o nome do acorde não omite nenhuma nota além da 5ª justa", () => {
  const frets = [null, 0, 1, 2, 3, 4, 5];
  const failures = new Map<string, string>();
  const visit = (v: Voicing) => {
    if (v.length < TUNING.length) return frets.forEach((f) => visit([...v, f]));
    const a = analyze(v);
    if (a.kind !== "chord") return;
    const missing = unnamed(a.best.name, a.tones.map((t) => t.pc));
    if (missing.length) {
      const key = `${a.best.name.quality}(${a.best.name.parens}) falta ${missing}`;
      failures.set(key, `${v.map((f) => f ?? "x").join("")} ${formatName(a.best.name)}: falta ${missing}`);
    }
  };
  visit([]);
  expect([...failures.values()]).toEqual([]);
}, 30_000);
