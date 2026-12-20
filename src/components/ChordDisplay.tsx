import { For, Show, createEffect, createMemo, createSignal, on, onMount, type Accessor } from "solid-js";
import { animate, stagger } from "motion";
import { formatName, type Analysis, type ChordName } from "../theory";
import { spring, splitAcc, tween } from "../fx";

const Acc = (p: { text: string }) => (
  <For each={splitAcc(p.text)}>{(c) => (c.acc ? <span class="acc">{c.t}</span> : c.t)}</For>
);

/** Camadas sobrepostas: a nova entra enquanto a antiga sai, sem mexer no layout. */
function useLayers<T>(key: Accessor<string>, value: Accessor<T>) {
  let seq = 0;
  type Layer = { id: number; value: T; leaving: Accessor<boolean>; leave: () => void };
  const [layers, setLayers] = createSignal<Layer[]>([]);
  createEffect(
    on(key, () => {
      const [leaving, setLeaving] = createSignal(false);
      const v = value();
      setLayers((prev) => {
        prev.forEach((l) => l.leave());
        return [...prev, { id: ++seq, value: v, leaving, leave: () => setLeaving(true) }];
      });
    }),
  );
  const remove = (id: number) => setLayers((prev) => prev.filter((l) => l.id !== id));
  return [layers, remove] as const;
}

function weight(n: ChordName) {
  const rootLen = n.root.length > 1 ? 1.4 : 1;
  const q = n.quality.length * 0.62;
  const p = n.parens.length ? (n.parens.join(",").length + 2) * 0.36 : 0;
  const b = n.bass ? (n.bass.length + 1) * 0.62 : 0;
  return rootLen + q + p + b;
}

export function ChordDisplay(props: { analysis: Analysis }) {
  const nameOf = () => {
    const a = props.analysis;
    return a.kind === "empty" ? null : a.kind === "chord" ? a.best.name : a.name;
  };
  const nameKey = createMemo(() => {
    const n = nameOf();
    return n ? formatName(n) : "∅";
  });
  const [names, removeName] = useLayers(nameKey, nameOf);

  const caption = createMemo(() => {
    const a = props.analysis;
    if (a.kind === "empty") return "toque nas casas para montar um acorde";
    if (a.kind !== "chord") return a.caption;
    const parts = [a.quartal ? "quartal" : "", a.caption ?? "", a.alternatives.length ? `ou ${a.alternatives.join(", ")}` : ""];
    return parts.filter(Boolean).join("  ·  ");
  });
  const [captions, removeCaption] = useLayers(caption, caption);

  const tones = createMemo(() => {
    const a = props.analysis;
    return a.kind === "empty" ? [] : a.tones.map((t) => `${t.note}|${t.role}`);
  });

  return (
    <div class="flex w-full max-w-[680px] flex-col items-center">
      <div class="relative h-[104px] w-full sm:h-[140px]" aria-live="polite">
        <For each={names()}>
          {(l) => <NameLayer name={l.value} leaving={l.leaving()} onGone={() => removeName(l.id)} />}
        </For>
      </div>

      <div class="relative h-5 w-full">
        <For each={captions()}>
          {(l) => {
            let el!: HTMLDivElement;
            onMount(() => animate(el, { opacity: [0, 1] }, tween({ duration: 0.3, delay: 0.1 })));
            createEffect(() => {
              if (l.leaving()) animate(el, { opacity: 0 }, tween({ duration: 0.15 })).then(() => removeCaption(l.id));
            });
            return (
              <div ref={el} class="absolute inset-0 truncate px-4 text-center text-[13px] text-muted">
                <Acc text={l.value} />
              </div>
            );
          }}
        </For>
      </div>

      <div class="mt-5 flex h-9 items-center justify-center gap-4 sm:gap-5">
        <For each={tones()}>{(t, i) => <Tone value={t} index={i()} />}</For>
      </div>
    </div>
  );
}

function NameLayer(p: { name: ChordName | null; leaving: boolean; onGone: () => void }) {
  let el!: HTMLDivElement;
  const n = p.name;

  onMount(() => {
    animate(
      el.querySelectorAll("[data-g]"),
      { opacity: [0, 1], y: [14, 0], filter: ["blur(6px)", "blur(0px)"] },
      spring({ visualDuration: 0.45, bounce: 0.15, delay: stagger(0.035) }),
    );
  });

  createEffect(() => {
    if (!p.leaving) return;
    animate(el, { opacity: 0, y: -10, filter: "blur(6px)" }, tween({ duration: 0.22, ease: [0.4, 0, 1, 1] })).then(p.onGone);
  });

  const size = n ? Math.min(128, 680 / (weight(n) * 0.6)) : 0;
  const vw = n ? Math.min(30, 90 / (weight(n) * 0.6)) : 0;

  return (
    <div ref={el} class="pointer-events-none absolute inset-0 flex items-center justify-center">
      <Show when={n} fallback={<span data-g class="h-px w-10 bg-faint" />}>
        <h1
          class="flex items-baseline whitespace-nowrap font-light leading-none tracking-[-0.04em]"
          style={{ "font-size": `min(${size}px, ${vw}vw)` }}
        >
          <span data-g class="inline-block">{n!.root[0]}</span>
          <Show when={n!.root.slice(1)}>
            <span data-g class="acc inline-block -translate-y-[0.3em] text-[0.5em]">{n!.root.slice(1)}</span>
          </Show>
          <Show when={n!.quality}>
            <span data-g class="inline-block text-[0.55em]">
              <Acc text={n!.quality} />
            </span>
          </Show>
          <Show when={n!.parens.length}>
            <span data-g class="ml-[0.05em] inline-block -translate-y-[0.6em] text-[0.32em] tracking-normal text-muted">
              (<Acc text={n!.parens.join(",")} />)
            </span>
          </Show>
          <Show when={n!.bass}>
            <span data-g class="ml-[0.05em] inline-block text-[0.55em] text-muted">
              /<Acc text={n!.bass!} />
            </span>
          </Show>
        </h1>
      </Show>
    </div>
  );
}

function Tone(p: { value: string; index: number }) {
  let el!: HTMLDivElement;
  const [note, role] = p.value.split("|") as [string, string];
  onMount(() =>
    animate(el, { opacity: [0, 1], y: [6, 0] }, spring({ visualDuration: 0.35, bounce: 0.2, delay: p.index * 0.03 })),
  );
  return (
    <div ref={el} class="flex min-w-6 flex-col items-center gap-1 font-mono leading-none">
      <span class="text-[13px]">
        <Acc text={note} />
      </span>
      <span class="text-[10px] text-muted">
        <Acc text={role} />
      </span>
    </div>
  );
}
