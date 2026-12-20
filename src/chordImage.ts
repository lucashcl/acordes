import { FRETS, TUNING, type Analysis, type Voicing } from "./theory";
import type { LabelMode } from "./components/Fretboard";

const SANS = `"Geist Sans", "Geist", "Noto Music", "Segoe UI Symbol", ui-sans-serif, system-ui, sans-serif`;
const MONO = `"Geist Mono", "Noto Music", ui-monospace, monospace`;

/** Desenha um diagrama de acorde (vertical, padrão de cifra) nas cores do tema atual. */
export async function renderChordPng(v: Voicing, a: Analysis, mode: LabelMode): Promise<Blob> {
  await document.fonts.ready;
  const css = getComputedStyle(document.documentElement);
  const color = (n: string) => css.getPropertyValue(n).trim();
  const bg = color("--bg"),
    fg = color("--fg"),
    muted = color("--muted"),
    faint = color("--faint");

  const W = 360,
    H = 460,
    SCALE = 3;
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Nome
  const name = a.kind === "empty" ? null : a.kind === "chord" ? a.best.name : a.name;
  if (name) {
    type Seg = { text: string; size: number; color: string; dy: number };
    const segs: Seg[] = [{ text: name.root[0]!, size: 64, color: fg, dy: 0 }];
    if (name.root.length > 1) segs.push({ text: name.root.slice(1), size: 32, color: fg, dy: -20 });
    if (name.quality) segs.push({ text: name.quality, size: 36, color: fg, dy: 0 });
    if (name.parens.length) segs.push({ text: `(${name.parens.join(",")})`, size: 21, color: muted, dy: -24 });
    if (name.bass) segs.push({ text: `/${name.bass}`, size: 36, color: muted, dy: 0 });

    const measure = (k: number) =>
      segs.reduce((w, s) => {
        ctx.font = `300 ${s.size * k}px ${SANS}`;
        return w + ctx.measureText(s.text).width;
      }, 0);
    const k = Math.min(1, (W - 48) / measure(1));
    let x = (W - measure(k)) / 2;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    for (const s of segs) {
      ctx.font = `300 ${s.size * k}px ${SANS}`;
      ctx.fillStyle = s.color;
      ctx.fillText(s.text, x, 92 + s.dy * k);
      x += ctx.measureText(s.text).width;
    }
  }

  const caption = a.kind === "chord" ? [a.quartal ? "quartal" : "", a.caption ?? ""].filter(Boolean).join("  ·  ") : a.kind === "empty" ? "" : a.caption;
  if (caption) {
    ctx.font = `400 13px ${SANS}`;
    ctx.fillStyle = muted;
    ctx.textAlign = "center";
    ctx.fillText(caption, W / 2, 124);
  }

  // Diagrama
  const left = 70,
    gap = 44,
    top = 172,
    fretH = 46,
    bottom = top + fretH * FRETS;
  const sx = (s: number) => left + s * gap;

  ctx.strokeStyle = faint;
  ctx.lineWidth = 1;
  for (let f = 1; f <= FRETS; f++) {
    ctx.beginPath();
    ctx.moveTo(sx(0), top + f * fretH + 0.5);
    ctx.lineTo(sx(5), top + f * fretH + 0.5);
    ctx.stroke();
  }

  ctx.strokeStyle = fg;
  for (let s = 0; s < 6; s++) {
    ctx.globalAlpha = v[s] === null ? 0.25 : 0.8;
    ctx.lineWidth = [1.8, 1.55, 1.3, 1.1, 1, 1][s]!;
    ctx.beginPath();
    ctx.moveTo(sx(s), top);
    ctx.lineTo(sx(s), bottom);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(sx(0) - 1, top);
  ctx.lineTo(sx(5) + 1, top);
  ctx.stroke();
  ctx.lineCap = "butt";

  // Números das casas
  const used = new Set(v.filter((f): f is number => !!f));
  ctx.font = `400 11px ${MONO}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let f = 1; f <= FRETS; f++) {
    ctx.fillStyle = used.has(f) ? fg : faint;
    ctx.fillText(String(f), left - 30, top + (f - 0.5) * fretH);
  }

  const roles = new Map<number, { note: string; role: string }>();
  if (a.kind !== "empty") for (const t of a.tones) roles.set(t.pc, t);

  for (let s = 0; s < 6; s++) {
    const f = v[s] ?? null;
    const x = sx(s);
    if (f === null) {
      ctx.strokeStyle = muted;
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - 5, 147);
      ctx.lineTo(x + 5, 157);
      ctx.moveTo(x + 5, 147);
      ctx.lineTo(x - 5, 157);
      ctx.stroke();
      ctx.lineCap = "butt";
      continue;
    }
    const info = roles.get((TUNING[s]! + f) % 12);
    if (f === 0) {
      ctx.strokeStyle = fg;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, 152, 6, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    const y = top + (f - 0.5) * fretH;
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fill();
    if (info?.role === "1") {
      ctx.strokeStyle = fg;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 19, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (info) {
      ctx.fillStyle = bg;
      ctx.font = `500 11px ${MONO}`;
      ctx.fillText(mode === "notes" ? info.note : info.role, x, y + 0.5);
    }
  }

  // Notas do acorde
  if (a.kind !== "empty") {
    ctx.font = `400 12px ${MONO}`;
    ctx.fillStyle = muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(a.tones.map((t) => t.note).join("   "), W / 2, H - 22);
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob falhou"))), "image/png"),
  );
}
