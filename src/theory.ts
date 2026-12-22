// Motor de reconhecimento de acordes para um violão em afinação padrão.

/** Estado de cada corda: null = abafada, 0 = solta, 1..5 = casa. Índice 0 = Mi grave. */
export type Fret = number | null;
export type Voicing = Fret[];

export const FRETS = 5;
export const TUNING = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4
export const STRING_LABELS = ["E", "A", "D", "G", "B", "e"];

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const SHARPS = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const FLATS = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];

const mod12 = (n: number) => ((n % 12) + 12) % 12;

export function noteName(pc: number, preferFlat = false): string {
  return (preferFlat ? FLATS : SHARPS)[mod12(pc)]!;
}

/** Nome "de uso" para a fundamental de um acorde. */
function rootName(pc: number, minor: boolean): string {
  switch (mod12(pc)) {
    case 1:
      return minor ? "C♯" : "D♭";
    case 3:
      return "E♭";
    case 6:
      return "F♯";
    case 8:
      return minor ? "G♯" : "A♭";
    case 10:
      return "B♭";
    default:
      return SHARPS[mod12(pc)]!;
  }
}

const usesFlat = (name: string) => name.includes("♭");

function degreeOf(role: string): number {
  const n = Number(role.replace(/[^0-9]/g, ""));
  if (n === 9 || n === 2) return 2;
  if (n === 11 || n === 4) return 4;
  if (n === 13 || n === 6) return 6;
  return n || 1;
}

/** Soletra a nota pela função dela no acorde (ex.: ♭7 de E = D, 3 de E = G♯). */
function spellTone(rootSpelled: string, rootPc: number, rel: number, role: string): string {
  const letterIdx = LETTERS.indexOf(rootSpelled[0] as (typeof LETTERS)[number]);
  const deg = degreeOf(role);
  const targetLetter = (letterIdx + deg - 1) % 7;
  const pc = mod12(rootPc + rel);
  let acc = mod12(pc - LETTER_PC[targetLetter]!);
  if (acc > 6) acc -= 12;
  if (Math.abs(acc) > 1) return noteName(pc, usesFlat(rootSpelled));
  return LETTERS[targetLetter] + (acc === 1 ? "♯" : acc === -1 ? "♭" : "");
}

export interface ChordName {
  root: string;
  quality: string;
  parens: string[];
  bass?: string;
  /** Nome alternativo mais explícito (ex.: alt → 7(♯9,♭13)). */
  detail?: string;
}

export interface Tone {
  pc: number;
  note: string;
  role: string;
}

export interface Candidate {
  rootPc: number;
  name: ChordName;
  score: number;
  roles: Map<number, string>; // intervalo relativo à fundamental → função
  tones: Tone[];
}

export const formatName = (n: ChordName, withBass = true) =>
  n.root +
  n.quality +
  (n.parens.length ? `(${n.parens.join(",")})` : "") +
  (withBass && n.bass ? `/${n.bass}` : "");

const ALT_ORDER = ["♭5", "♭9", "9", "♯9", "11", "♯11", "♭13", "13"];
const sortParens = (p: string[]) =>
  [...p].sort((a, b) => {
    const ia = ALT_ORDER.indexOf(a);
    const ib = ALT_ORDER.indexOf(b);
    return (ia < 0 ? -1 : ia) - (ib < 0 ? -1 : ib);
  });

export function analyzeRoot(root: number, pcs: number[], bass: number): Candidate {
  const rel = new Set(pcs.map((p) => mod12(p - root)));
  const has = (n: number) => rel.has(n);
  const roles = new Map<number, string>([[0, "1"]]);
  let score = 100;

  // Terça
  let third: "M" | "m" | "sus4" | "sus2" | "none";
  if (has(4)) (third = "M"), roles.set(4, "3");
  else if (has(3)) (third = "m"), roles.set(3, "♭3");
  else if (has(5)) (third = "sus4"), roles.set(5, "4");
  else if (has(2)) (third = "sus2"), roles.set(2, "2");
  else third = "none";

  // Sétima
  let seventh: "b7" | "M7" | "d7" | null = null;
  if (has(10)) (seventh = "b7"), roles.set(10, "♭7");
  else if (has(11)) (seventh = "M7"), roles.set(11, "7");

  // Quinta
  let fifth: "P" | "b5" | "#5" | null = null;
  if (has(7)) (fifth = "P"), roles.set(7, "5");
  else if (third === "m" && has(6)) (fifth = "b5"), roles.set(6, "♭5");
  else if (third === "M" && has(8) && seventh !== "b7") (fifth = "#5"), roles.set(8, "♯5");

  if (!seventh && third === "m" && fifth === "b5" && has(9)) (seventh = "d7"), roles.set(9, "°7");

  let sixth = false;
  if (!seventh && has(9)) (sixth = true), roles.set(9, "6");

  // Tensões
  let n9 = false,
    n11 = false,
    n13 = false,
    clash = 0;
  const alts: string[] = [];
  for (const i of rel) {
    if (roles.has(i)) continue;
    switch (i) {
      case 1:
        alts.push("♭9"), roles.set(1, "♭9");
        break;
      case 2:
        (n9 = true), roles.set(2, "9");
        break;
      case 3:
        alts.push("♯9"), roles.set(3, "♯9");
        break;
      case 5:
        (n11 = true), roles.set(5, "11");
        break;
      case 6:
        alts.push("♯11"), roles.set(6, "♯11");
        break;
      case 8:
        alts.push("♭13"), roles.set(8, "♭13");
        break;
      case 9:
        (n13 = true), roles.set(9, "13");
        break;
      case 11:
        clash++, roles.set(11, "7");
        break;
    }
  }

  let quality = "";
  let parens: string[] = [];
  let detail: string | undefined;
  const naturals = [n9, n11, n13].filter(Boolean).length;
  score -= naturals * 2 + clash * 15;
  let isAlt = false;

  const nonDomAlts = (lenient: Record<string, number> = {}) => {
    for (const a of alts) {
      parens.push(a);
      score -= lenient[a] ?? 9;
    }
  };

  if (seventh === "b7") {
    if (third === "M") {
      if (fifth !== "P" && !n9 && !n13 && !n11 && alts.length >= 2) {
        isAlt = true;
        quality = "alt";
        detail = `7(${sortParens(alts).join(",")})`;
        score += 3 - alts.length;
      } else {
        quality = n13 ? "13" : n9 ? "9" : "7";
        parens.push(...alts);
        score -= alts.length * 3;
        if (n11) parens.push("11"), (score -= 8);
      }
    } else if (third === "m") {
      if (fifth === "b5") {
        quality = "m7";
        parens.push("♭5");
        if (n9) parens.push("9");
        if (n11) parens.push("11");
        if (n13) parens.push("13"), (score -= 6);
        nonDomAlts({ "♭13": 4 });
        score -= 2;
      } else {
        if (n13 && n9) quality = "m13";
        else if (n11 && n9) quality = "m11";
        else if (n9) {
          quality = "m9";
          if (n11) parens.push("11");
          if (n13) parens.push("13");
        } else {
          quality = "m7";
          if (n11) parens.push("11");
          if (n13) parens.push("13");
        }
        nonDomAlts({ "♭13": 6, "♯11": 6 });
      }
    } else if (third === "sus4") {
      quality = (n13 ? "13" : n9 ? "9" : "7") + "sus4";
      parens.push(...alts);
      score -= 4 + alts.length * 3;
    } else if (third === "sus2") {
      quality = "7sus2";
      if (n11) parens.push("11");
      if (n13) parens.push("13");
      nonDomAlts();
      score -= 7;
    } else {
      quality = "7";
      parens.push("no3");
      if (n13) parens.push("13");
      nonDomAlts();
      score -= 12;
    }
  } else if (seventh === "M7") {
    if (third === "M") {
      quality = n13 && n9 ? "maj13" : n9 ? "maj9" : "maj7";
      if (fifth === "#5") parens.push("♯5"), (score -= 4);
      if (n13 && !n9) parens.push("13");
      if (n11) parens.push("11"), (score -= 8);
      nonDomAlts({ "♯11": 2 });
    } else if (third === "m") {
      quality = "m";
      parens.push("maj7");
      if (fifth === "b5") parens.push("♭5"), (score -= 6);
      if (n9) parens.push("9");
      if (n11) parens.push("11");
      if (n13) parens.push("13");
      nonDomAlts();
      score -= 3;
    } else if (third === "sus4") {
      quality = n9 ? "maj9sus4" : "maj7sus4";
      if (n13) parens.push("13");
      nonDomAlts();
      score -= 7;
    } else {
      if (third === "sus2") {
        quality = "maj7sus2";
        score -= 7;
      } else {
        quality = "maj7";
        parens.push("no3");
        score -= 12;
      }
      if (n11) parens.push("11");
      if (n13) parens.push("13");
      nonDomAlts();
    }
  } else if (seventh === "d7") {
    quality = "°7";
    if (n9) parens.push("9");
    if (n11) parens.push("11");
    nonDomAlts();
    score -= 3 + naturals * 4;
  } else {
    // Tríades, sextas e add
    if (third === "M" || third === "m") {
      const m = third === "m" ? "m" : "";
      if (fifth === "#5") {
        quality = "+";
        score -= 4;
        if (sixth) parens.push("add13"), (score -= 3);
      }
      else if (fifth === "b5") (quality = "°"), (score -= 3);
      else if (sixth) quality = m + (n9 ? "6/9" : "6");
      else quality = m;
      if (n9 && !(sixth && fifth !== "#5")) parens.push("add9");
      if (n11) parens.push("add11"), (score -= 3);
      nonDomAlts({ "♯11": third === "M" ? 4 : 8 });
      // "Cadd9" sem parênteses
      if (quality === "" && parens.length === 1 && parens[0]!.startsWith("add")) {
        quality = parens[0]!;
        parens = [];
      }
    } else if (third === "sus4") {
      quality = sixth ? "6sus4" : "sus4";
      if (n9) parens.push("9");
      nonDomAlts();
      score -= 4;
    } else if (third === "sus2") {
      quality = sixth ? "6sus2" : "sus2";
      nonDomAlts();
      score -= 5;
    } else {
      if (rel.size === 2 && has(7)) {
        quality = "5";
        score -= 2;
      } else {
        parens.push("no3");
        if (sixth) parens.push("add13");
        nonDomAlts();
        score -= 12;
      }
    }
  }

  // 7M junto da ♭7: já penalizada acima, mas precisa aparecer no nome
  if (clash) parens.push("maj7");

  if (fifth === null && !isAlt && seventh !== "d7" && quality !== "5") score -= 2;

  // Baixo
  const bassRel = mod12(bass - root);
  const bassRole = roles.get(bassRel) ?? "";
  if (bassRel !== 0) {
    if (["3", "♭3", "5", "♭5", "♯5"].includes(bassRole)) score -= 4;
    else if (["♭7", "7", "°7", "6", "4"].includes(bassRole)) score -= 6;
    else score -= 12;
  }

  // Complexidade como desempate
  score -= parens.length * 0.5;

  const minorish = third === "m";
  const rootSpelled = rootName(root, minorish);
  const tones: Tone[] = [...roles.entries()]
    .filter(([i]) => rel.has(i))
    .map(([i, role]) => ({
      pc: mod12(root + i),
      role,
      note: i === 0 ? rootSpelled : spellTone(rootSpelled, root, i, role),
    }));

  const name: ChordName = {
    root: rootSpelled,
    quality,
    parens: quality.startsWith("m7") && parens[0] === "♭5" ? ["♭5", ...sortParens(parens.slice(1))] : sortParens(parens),
    detail: detail ? rootSpelled + detail : undefined,
  };
  if (bassRel !== 0) name.bass = tones.find((t) => t.pc === mod12(bass))?.note ?? noteName(bass, usesFlat(rootSpelled));

  return { rootPc: root, name, score, roles, tones };
}

export interface Sounding {
  string: number;
  fret: number;
  midi: number;
  pc: number;
}

export function soundingNotes(v: Voicing): Sounding[] {
  const out: Sounding[] = [];
  v.forEach((f, s) => {
    if (f === null || f === undefined) return;
    const midi = TUNING[s]! + f;
    out.push({ string: s, fret: f, midi, pc: mod12(midi) });
  });
  return out;
}

const INTERVAL_NAMES = [
  "uníssono",
  "2ª menor",
  "2ª maior",
  "3ª menor",
  "3ª maior",
  "4ª justa",
  "trítono",
  "5ª justa",
  "6ª menor",
  "6ª maior",
  "7ª menor",
  "7ª maior",
];
const INTERVAL_ROLES = ["1", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7"];

export type Analysis =
  | { kind: "empty" }
  | { kind: "note"; tones: Tone[]; name: ChordName; caption: string }
  | { kind: "interval"; tones: Tone[]; name: ChordName; caption: string }
  | {
      kind: "chord";
      best: Candidate;
      alternatives: string[];
      tones: Tone[];
      quartal: boolean;
      caption?: string;
    };

export function isQuartal(notes: Sounding[]): boolean {
  const midis = [...new Set(notes.map((n) => n.midi))].sort((a, b) => a - b);
  if (midis.length < 4) return false;
  let fourths = 0;
  for (let i = 1; i < midis.length; i++) {
    const d = midis[i]! - midis[i - 1]!;
    if (d === 5 || d === 6) fourths++;
  }
  return fourths >= Math.max(3, midis.length - 2);
}

export function analyze(v: Voicing): Analysis {
  const notes = soundingNotes(v);
  if (notes.length === 0) return { kind: "empty" };
  const lowest = notes.reduce((a, b) => (b.midi < a.midi ? b : a));
  const bass = lowest.pc;
  const pcs = [...new Set(notes.map((n) => n.pc))];

  if (pcs.length === 1) {
    const n = rootName(bass, false);
    return {
      kind: "note",
      name: { root: n, quality: "", parens: [] },
      tones: [{ pc: bass, note: n, role: "1" }],
      caption: notes.length > 1 ? "uníssono / oitavas" : "nota isolada",
    };
  }

  if (pcs.length === 2) {
    const other = pcs.find((p) => p !== bass)!;
    const d = mod12(other - bass);
    const rootN = rootName(bass, false);
    if (d === 7) {
      return {
        kind: "interval",
        name: { root: rootN, quality: "5", parens: [] },
        tones: [
          { pc: bass, note: rootN, role: "1" },
          { pc: other, note: spellTone(rootN, bass, 7, "5"), role: "5" },
        ],
        caption: "power chord",
      };
    }
    const role = INTERVAL_ROLES[d]!;
    const otherN = spellTone(rootN, bass, d, role);
    return {
      kind: "interval",
      name: { root: rootN, quality: "", parens: [], bass: undefined },
      tones: [
        { pc: bass, note: rootN, role: "1" },
        { pc: other, note: otherN, role },
      ],
      caption: `intervalo de ${INTERVAL_NAMES[d]} · ${rootN}–${otherN}`,
    };
  }

  const candidates = pcs.map((r) => analyzeRoot(r, pcs, bass));

  // Acorde híbrido (tríade sobre baixo estranho): A/G, D/C, Am/G…
  const bassCount = notes.filter((n) => n.pc === bass).length;
  if (bassCount === 1) {
    const upper = pcs.filter((p) => p !== bass);
    if (upper.length === 3) {
      for (const r of upper) {
        const set = new Set(upper.map((p) => mod12(p - r)));
        const major = set.has(4) && set.has(7);
        const minor = set.has(3) && set.has(7);
        if (!major && !minor) continue;
        const base = analyzeRoot(r, pcs, bass);
        const root = rootName(r, minor);
        candidates.push({
          ...base,
          score: 97,
          name: {
            root,
            quality: minor ? "m" : "",
            parens: [],
            bass: noteName(bass, usesFlat(root) || [3, 10].includes(bass)),
          },
        });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0]!;
  const bestStr = formatName(best.name);
  const alternatives: string[] = [];
  for (const c of candidates.slice(1)) {
    const s = formatName(c.name);
    if (s === bestStr || alternatives.includes(s)) continue;
    if (c.score < best.score - 16) break;
    alternatives.push(s);
    if (alternatives.length >= 2) break;
  }

  // Ordena os tons do grave para o agudo
  const order = new Map<number, number>();
  for (const n of [...notes].sort((a, b) => a.midi - b.midi)) if (!order.has(n.pc)) order.set(n.pc, order.size);
  const tones = [...best.tones].sort((a, b) => order.get(a.pc)! - order.get(b.pc)!);

  return {
    kind: "chord",
    best,
    alternatives,
    tones,
    quartal: isQuartal(notes),
    caption: best.name.detail,
  };
}

export interface Preset {
  label: string;
  voicing: Voicing;
}

// Índice 0 = Mi grave (6ª corda)
export const PRESETS: Preset[] = [
  { label: "C", voicing: [null, 3, 2, 0, 1, 0] },
  { label: "G9/B", voicing: [null, 2, 3, 2, 3, 3] },
  { label: "Dm7(11)", voicing: [null, null, 0, 0, 1, 1] },
  { label: "Ealt", voicing: [0, null, 0, 1, 1, 3] },
  { label: "A/G", voicing: [3, null, 2, 2, 2, 0] },
  { label: "Cmaj7", voicing: [null, 3, 2, 0, 0, 0] },
  { label: "Fmaj7(♯11)", voicing: [1, null, 3, 2, 0, 0] },
  { label: "D/F♯", voicing: [2, null, 0, 2, 3, 2] },
  { label: "G13", voicing: [3, null, 3, 4, 5, null] },
  { label: "Bm7(♭5)", voicing: [null, 2, 3, 2, 3, null] },
  { label: "A7sus4", voicing: [null, 0, 2, 0, 3, 0] },
  { label: "Cadd9", voicing: [null, 3, 2, 0, 3, 0] },
  { label: "Am7", voicing: [null, 0, 2, 0, 1, 0] },
];

export function midiToFreq(m: number) {
  return 440 * Math.pow(2, (m - 69) / 12);
}
