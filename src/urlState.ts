import { FRETS, TUNING, type Voicing } from "./theory";

const PARAM = "v";
const STRINGS = TUNING.length;

/** Codifica um voicing como string curta de tablatura (ex.: "x23233"). Retorna "" se vazio. */
export function encodeVoicing(v: Voicing): string {
  if (v.length !== STRINGS || v.every((f) => f === null)) return "";
  return v.map((f) => (f === null ? "x" : String(f))).join("");
}

/** Decodifica uma string de voicing (ex.: "x23233") ou retorna null se inválida/vazia. */
export function decodeVoicing(raw: string | null | undefined): Voicing | null {
  if (!raw || raw.length !== STRINGS) return null;
  const out: Voicing = [];
  let hasNote = false;
  for (const ch of raw) {
    if (ch === "x" || ch === "X") {
      out.push(null);
      continue;
    }
    if (ch < "0" || ch > "9") return null;
    const fret = Number(ch);
    if (fret < 0 || fret > FRETS) return null;
    out.push(fret);
    hasNote = true;
  }
  return hasNote ? out : null;
}

export function readVoicingFromSearch(search: string): Voicing | null {
  return decodeVoicing(new URLSearchParams(search).get(PARAM));
}

export function buildShareUrl(v: Voicing, href = window.location.href): string {
  const url = new URL(href);
  const encoded = encodeVoicing(v);
  if (encoded) url.searchParams.set(PARAM, encoded);
  else url.searchParams.delete(PARAM);
  return url.toString();
}

export function syncVoicingToUrl(v: Voicing) {
  try {
    const url = new URL(buildShareUrl(v));
    const next = `${url.pathname}${url.search}${url.hash}`;
    const curr = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next !== curr) window.history.replaceState(null, "", next);
  } catch {
    /* ambiente sem history API */
  }
}
