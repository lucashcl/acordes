// Onda estacionária de uma corda dedilhada: soma de harmônicos presos nas duas pontas.
// y(u, t) = Σ aₙ · sen(nπu) · cos(2πn·f·t) · e^(−γₙt), com u de 0 (dedo ou pestana) a 1 (fim da corda)

/** Meia altura do SVG de cada corda, em px. */
export const WAVE_MID = 20;
export const REST_PATH = `M0 ${WAVE_MID}H100`;

const PLUCK = 0.72; // onde a "palheta" ataca
const HARMONICS = 6;
const SAMPLES = 56;
const ATTACK = 0.018; // s; evita um salto no primeiro quadro
const BEHIND = 0.22; // fração da vibração que passa para trás do dedo
const SILENCE = 0.25; // px

const RAW = Array.from({ length: HARMONICS }, (_, i) => Math.sin((i + 1) * Math.PI * PLUCK) / Math.pow(i + 1, 0.8));
// Normaliza pelo fundamental e segundo harmônico, os que dominam o desenho da onda
const PEAK = Math.hypot(RAW[0]!, RAW[1]!);
const WEIGHTS = RAW.map((a) => a / PEAK);

// Graves: mais lentas, largas e longas. As frequências são visuais: o 6º harmônico fica abaixo de 30 Hz,
// o máximo que uma tela de 60 Hz mostra sem distorcer.
const freq = (s: number) => 3.4 + s * 0.28;
const damping = (s: number) => 1.5 + s * 0.12;
const amplitude = (s: number) => 9 - s * 0.6;

/** Deslocamento em px do ponto `u` da corda `s` (0 = 6ª corda), `t` segundos após o ataque. */
export function displacement(s: number, u: number, t: number): number {
  if (t <= 0) return 0;
  let y = 0;
  for (let i = 0; i < HARMONICS; i++) {
    const n = i + 1;
    // Harmônicos agudos morrem antes, e a onda vai ficando mais lisa
    y += WEIGHTS[i]! * Math.sin(n * Math.PI * u) * Math.cos(2 * Math.PI * n * freq(s) * t) * Math.exp(-damping(s) * (1 + 0.16 * i) * t);
  }
  return y * amplitude(s) * (1 - Math.exp(-t / ATTACK));
}

export const isSilent = (s: number, t: number) => amplitude(s) * Math.exp(-damping(s) * t) < SILENCE;

/** Caminho SVG da corda num instante; `node` é a posição do dedo em % (0 = corda solta). */
export function wavePath(s: number, node: number, t: number): string {
  let d = `M0 ${WAVE_MID}`;
  const segment = (from: number, to: number, gain: number, flip: boolean) => {
    for (let i = 1; i <= SAMPLES; i++) {
      const u = i / SAMPLES;
      const y = WAVE_MID - gain * displacement(s, flip ? 1 - u : u, t);
      d += `L${(from + (to - from) * u).toFixed(2)} ${y.toFixed(2)}`;
    }
  };
  if (node > 0) segment(0, node, BEHIND, true);
  // Trecho curto vibra menos, como numa corda de verdade
  segment(node, 100, Math.min(1, 0.35 + (100 - node) / 100), false);
  return d;
}
