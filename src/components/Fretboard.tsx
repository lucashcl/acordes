import { For, createEffect, createMemo, on, onCleanup, onMount } from "solid-js";
import { animate } from "motion";
import { FRETS, STRING_LABELS, TUNING, noteName, type Voicing } from "../theory";
import { REST_PATH, WAVE_MID, isSilent, wavePath } from "../stringWave";
import { reducedMotion, spring, splitAcc, tween } from "../fx";

// Larguras das casas seguem a razão 2^(-1/12) de um braço real
const RATIOS = Array.from({ length: FRETS }, (_, i) => Math.pow(2, -i / 12));
const TOTAL = RATIOS.reduce((a, b) => a + b, 0);
const BOUNDS = RATIOS.reduce<number[]>((acc, r) => [...acc, acc[acc.length - 1]! + (r / TOTAL) * 100], [0]);
const center = (fret: number) => (BOUNDS[fret - 1]! + BOUNDS[fret]!) / 2;
const GRID_COLS = RATIOS.map((r) => `${r}fr`).join(" ");
const THICKNESS = [1.8, 1.55, 1.3, 1.1, 1, 1];
const ROWS = [5, 4, 3, 2, 1, 0]; // agudo em cima
const FRET_NUMS = Array.from({ length: FRETS }, (_, i) => i + 1);

export type LabelMode = "notes" | "intervals";

interface Props {
  voicing: Voicing;
  rolesByPc: Map<number, { note: string; role: string }>;
  labelMode: LabelMode;
  stagger: boolean;
  onFret: (string: number, fret: number) => void;
  onToggleOpen: (string: number) => void;
  registerVibrate: (fn: (s: number, delay?: number) => void) => void;
}

const Acc = (p: { text: string }) => (
  <For each={splitAcc(p.text)}>{(c) => (c.acc ? <span class="acc">{c.t}</span> : c.t)}</For>
);

export function Fretboard(props: Props) {
  const stringEls: SVGPathElement[] = [];

  onMount(() => {
    // Instantes (ms) do ataque em curso e do próximo, já agendado, de cada corda
    const started: (number | undefined)[] = [];
    const queued: (number | undefined)[] = [];
    let raf = 0;

    const frame = (now: number) => {
      let active = false;
      stringEls.forEach((el, s) => {
        if (queued[s] !== undefined && now >= queued[s]) {
          started[s] = queued[s];
          queued[s] = undefined;
        }
        if (queued[s] !== undefined) active = true;
        const start = started[s];
        if (start === undefined) return;
        const fret = props.voicing[s] ?? null;
        const t = (now - start) / 1000;
        if (fret === null || isSilent(s, t)) {
          started[s] = undefined;
          el.setAttribute("d", REST_PATH);
          el.setAttribute("shape-rendering", "crispEdges");
          return;
        }
        active = true;
        el.setAttribute("d", wavePath(s, fret ? center(fret) : 0, t));
        el.setAttribute("shape-rendering", "auto");
      });
      raf = active ? requestAnimationFrame(frame) : 0;
    };

    props.registerVibrate((s, delay = 0) => {
      if (reducedMotion) return;
      queued[s] = performance.now() + delay * 1000;
      if (!raf) raf = requestAnimationFrame(frame);
    });
    onCleanup(() => cancelAnimationFrame(raf));
  });

  const usedFrets = createMemo(() => new Set(props.voicing.filter((f): f is number => !!f)));
  const infoAt = (s: number, f: number | null) => props.rolesByPc.get((TUNING[s]! + (f ?? 0)) % 12);

  const labelAt = (s: number, mode: LabelMode) => {
    const fret = props.voicing[s] ?? null;
    const info = fret === null ? undefined : infoAt(s, fret);
    return info ? (mode === "notes" ? info.note : info.role) : "";
  };
  const otherMode = () => (props.labelMode === "notes" ? "intervals" : "notes");

  return (
    <div class="w-full max-w-[680px] select-none [--row:40px] sm:[--row:46px]">
      <div class="flex">
        {/* Soltas / abafadas */}
        <div class="flex w-9 shrink-0 flex-col sm:w-11" role="group" aria-label="Cordas soltas e abafadas">
          <For each={ROWS}>
            {(s) => (
              <OpenToggle
                string={s}
                fret={props.voicing[s] ?? null}
                label={labelAt(s, props.labelMode)}
                onClick={() => props.onToggleOpen(s)}
              />
            )}
          </For>
        </div>

        {/* Braço */}
        <div class="relative flex-1">
          {/* Pestana e trastes */}
          <div class="pointer-events-none absolute left-0 w-[3px] -translate-x-1/2 rounded-full bg-fg" style={{ top: "calc(var(--row) / 2)", bottom: "calc(var(--row) / 2)" }} />
          <For each={BOUNDS.slice(1)}>
            {(b) => (
              <div
                class="pointer-events-none absolute w-px -translate-x-1/2 bg-line"
                style={{ left: `${b}%`, top: "calc(var(--row) / 2)", bottom: "calc(var(--row) / 2)" }}
              />
            )}
          </For>

          <For each={ROWS}>
            {(s) => {
              const fret = () => props.voicing[s] ?? null;
              return (
                <div class="relative" style={{ height: "var(--row)" }}>
                  <svg
                    viewBox={`0 0 100 ${WAVE_MID * 2}`}
                    preserveAspectRatio="none"
                    class="pointer-events-none absolute inset-x-0 top-1/2 w-full -translate-y-1/2 overflow-visible transition-opacity duration-300"
                    style={{ height: `${WAVE_MID * 2}px`, opacity: fret() === null ? 0.18 : 0.75 }}
                    aria-hidden="true"
                  >
                    <path
                      ref={(el) => (stringEls[s] = el)}
                      d={REST_PATH}
                      fill="none"
                      stroke="currentColor"
                      stroke-width={THICKNESS[s]}
                      stroke-linejoin="round"
                      shape-rendering="crispEdges"
                      vector-effect="non-scaling-stroke"
                    />
                  </svg>

                  <div class="absolute inset-0 grid" style={{ "grid-template-columns": GRID_COLS }}>
                    <For each={FRET_NUMS}>
                      {(f) => {
                        const name = noteName((TUNING[s]! + f) % 12);
                        return (
                          <button
                            type="button"
                            class="group relative flex cursor-pointer items-center justify-center outline-none"
                            aria-label={`Corda ${6 - s} (${STRING_LABELS[s]}), casa ${f}: ${name}`}
                            aria-pressed={fret() === f}
                            onClick={() => props.onFret(s, f)}
                          >
                            <span
                              class="pointer-events-none flex size-7 scale-75 items-center justify-center rounded-full bg-bg font-mono text-[10px] text-muted opacity-0 ring-1 ring-faint transition-all duration-200 ease-out-soft group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100 group-focus-visible:ring-fg group-active:scale-90 sm:size-8 sm:text-[11px]"
                              classList={{ "!opacity-0": fret() === f }}
                            >
                              <Acc text={name} />
                            </span>
                          </button>
                        );
                      }}
                    </For>
                  </div>

                  <Dot string={s} fret={fret()} info={infoAt(s, fret())} labelMode={props.labelMode} stagger={props.stagger} />
                </div>
              );
            }}
          </For>
        </div>

        {/* Na ponta de cada corda, o que o marcador não mostra: grau ou nota */}
        <div class="w-9 shrink-0 sm:w-11" aria-hidden="true">
          <For each={ROWS}>{(s) => <EndLabel text={labelAt(s, otherMode())} root={labelAt(s, "intervals") === "1"} />}</For>
        </div>
      </div>

      {/* Números das casas */}
      <div class="flex">
        <div class="w-9 shrink-0 sm:w-11" />
        <div class="relative h-4 flex-1">
          <For each={FRET_NUMS}>
            {(f) => (
              <span
                class="absolute -translate-x-1/2 font-mono text-[11px] tabular-nums transition-colors duration-300"
                style={{ left: `${center(f)}%` }}
                classList={{ "text-fg": usedFrets().has(f), "text-faint": !usedFrets().has(f) }}
              >
                {f}
              </span>
            )}
          </For>
        </div>
        <div class="w-9 shrink-0 sm:w-11" />
      </div>
    </div>
  );
}

function EndLabel(p: { text: string; root: boolean }) {
  let el!: HTMLSpanElement;
  createEffect(
    on(
      () => p.text,
      (t) => t && animate(el, { opacity: [0, 1] }, tween({ duration: 0.25 })),
    ),
  );
  return (
    <div class="flex items-center justify-center font-mono text-[11px] leading-none sm:text-xs" style={{ height: "var(--row)" }}>
      <span ref={el} classList={{ "text-fg": p.root, "text-muted": !p.root }}>
        <Acc text={p.text} />
      </span>
    </div>
  );
}

function Dot(p: {
  string: number;
  fret: number | null;
  info?: { note: string; role: string };
  labelMode: LabelMode;
  stagger: boolean;
}) {
  let outer!: HTMLDivElement;
  let inner!: HTMLDivElement;
  let label!: HTMLSpanElement;

  const delay = () => (p.stagger ? (5 - p.string) * 0.04 : 0);

  onMount(() => {
    inner.style.opacity = "0";
    inner.style.transform = "scale(0)";
  });

  createEffect(
    on(
      () => p.fret,
      (f, prev) => {
        if (f && prev) {
          animate(outer, { left: `${center(f)}%` }, spring({ visualDuration: 0.35, bounce: 0.2 }));
        } else if (f) {
          animate(outer, { left: [`${center(f)}%`, `${center(f)}%`] }, { duration: 0 });
          animate(inner, { scale: [0, 1], opacity: [0, 1] }, spring({ visualDuration: 0.35, bounce: 0.35, delay: delay() }));
        } else if (prev) {
          animate(inner, { scale: 0, opacity: 0 }, tween({ duration: 0.18, ease: [0.4, 0, 1, 1] }));
        }
      },
    ),
  );

  const text = () => (p.info ? (p.labelMode === "notes" ? p.info.note : p.info.role) : "");
  createEffect(
    on(text, (_, prev) => {
      if (prev === undefined || !p.fret) return;
      animate(label, { opacity: [0, 1], y: [4, 0] }, tween({ duration: 0.25 }));
    }),
  );

  const isRoot = () => p.info?.role === "1";

  return (
    <div ref={outer} class="pointer-events-none absolute top-1/2" style={{ left: "50%" }}>
      <div
        ref={inner}
        class="absolute -left-[14px] -top-[14px] flex size-7 items-center justify-center rounded-full bg-fg ring-offset-2 ring-offset-bg transition-shadow duration-300 sm:-left-4 sm:-top-4 sm:size-8"
        classList={{ "ring-[1.5px] ring-fg": isRoot() }}
      >
        <span ref={label} class="font-mono text-[10px] font-medium leading-none text-bg sm:text-[11px]">
          <Acc text={text()} />
        </span>
      </div>
    </div>
  );
}

function OpenToggle(p: { string: number; fret: number | null; label: string; onClick: () => void }) {
  let o!: HTMLSpanElement;
  let x!: SVGSVGElement;
  const state = () => (p.fret === null ? "muted" : p.fret === 0 ? "open" : "fretted");

  const apply = (s: string, instant: boolean) => {
    const opts = instant ? { duration: 0 } : spring({ visualDuration: 0.3, bounce: 0.3 });
    animate(o, { scale: s === "open" ? 1 : 0.3, opacity: s === "open" ? 1 : 0 }, opts);
    animate(x, { scale: s === "muted" ? 1 : 0.3, opacity: s === "muted" ? 1 : 0, rotate: s === "muted" ? 0 : -90 }, opts);
  };
  onMount(() => apply(state(), true));
  createEffect(on(state, (s, prev) => prev !== undefined && apply(s, false)));

  return (
    <button
      type="button"
      onClick={p.onClick}
      class="group flex cursor-pointer items-center justify-center outline-none"
      style={{ height: "var(--row)" }}
      aria-label={`Corda ${6 - p.string} (${STRING_LABELS[p.string]}): ${state() === "open" ? "solta" : state() === "muted" ? "abafada" : "presa"}`}
    >
      <span class="relative flex size-6 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-110 group-focus-visible:ring-1 group-focus-visible:ring-fg group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-bg group-active:scale-90 sm:size-7">
        <span
          ref={o}
          class="absolute inset-0 flex items-center justify-center rounded-full border-[1.5px] border-fg font-mono text-[10px] font-medium leading-none sm:text-[11px]"
        >
          <Acc text={state() === "open" ? p.label : ""} />
        </span>
        <svg ref={x} viewBox="0 0 20 20" class="size-4 text-muted" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
          <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" />
        </svg>
      </span>
    </button>
  );
}
