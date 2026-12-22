import { expect, test } from "bun:test";
import { REST_PATH, displacement, isSilent, wavePath } from "./stringWave";

const peak = (s: number, t0: number) => {
  let max = 0;
  for (let t = t0; t < t0 + 0.3; t += 0.005) for (let u = 0; u <= 1; u += 0.02) max = Math.max(max, Math.abs(displacement(s, u, t)));
  return max;
};

test("as pontas da corda são nós", () => {
  for (let s = 0; s < 6; s++)
    for (const t of [0.05, 0.2, 0.7]) {
      expect(displacement(s, 0, t)).toBeCloseTo(0);
      expect(displacement(s, 1, t)).toBeCloseTo(0);
    }
});

test("a vibração cabe na linha da corda e decai até o silêncio", () => {
  for (let s = 0; s < 6; s++) {
    expect(peak(s, 0)).toBeGreaterThan(2);
    expect(peak(s, 0)).toBeLessThan(20);
    expect(peak(s, 1)).toBeLessThan(peak(s, 0) / 2);
    expect(isSilent(s, 0)).toBe(false);
    expect(isSilent(s, 2.6)).toBe(true);
  }
});

test("a corda presa tem um nó no dedo", () => {
  const ys = [...wavePath(0, 40, 0.1).matchAll(/L([\d.]+) ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  expect(ys.find(([x]) => x === 40)![1]).toBeCloseTo(20);
  expect(ys.at(-1)).toEqual([100, 20]);
  expect(REST_PATH).toBe("M0 20H100");
});
