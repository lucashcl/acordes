import type { AnimationOptions } from "motion";

export const reducedMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function spring(o: AnimationOptions = {}): AnimationOptions {
  if (reducedMotion) return { duration: 0 };
  return { type: "spring", visualDuration: 0.4, bounce: 0.25, ...o };
}

export function tween(o: AnimationOptions = {}): AnimationOptions {
  if (reducedMotion) return { duration: 0 };
  return { duration: 0.3, ease: [0.22, 1, 0.36, 1], ...o };
}

/** Separa ♯ ♭ em spans com fonte que tem os glifos. */
export function splitAcc(text: string): { t: string; acc: boolean }[] {
  const out: { t: string; acc: boolean }[] = [];
  for (const ch of text) {
    const acc = ch === "♯" || ch === "♭";
    const last = out[out.length - 1];
    if (last && last.acc === acc) last.t += ch;
    else out.push({ t: ch, acc });
  }
  return out;
}
