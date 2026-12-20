import { Show, createEffect, createMemo, createSignal, on, onCleanup, onMount, type JSX } from "solid-js";
import { animate } from "motion";
import { Fretboard, type LabelMode } from "./components/Fretboard";
import { ChordDisplay } from "./components/ChordDisplay";
import { TUNING, analyze, formatName, soundingNotes } from "./theory";
import { pluck } from "./audio";
import { spring } from "./fx";
import { renderChordPng } from "./chordImage";
import { buildShareUrl } from "./urlState";
import { createVoicing } from "./voicing";

type Theme = "light" | "dark";

function load<T>(k: string, fallback: T): T {
  try {
    const v = localStorage.getItem(k);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}
function save(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* sem storage */
  }
}

const systemTheme = (): Theme => (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

export default function App() {
  const { voicing, tapFret, tapOpen, clear, stagger } = createVoicing();
  const [labelMode, setLabelMode] = createSignal<LabelMode>(load("acordes:labels", "notes"));
  const [sound, setSound] = createSignal<boolean>(load("acordes:sound", true));
  const storedTheme = load<Theme | null>("acordes:theme", null);
  const [theme, setTheme] = createSignal<Theme>(storedTheme ?? systemTheme());
  let vibrate: (s: number, delay?: number) => void = () => {};

  createEffect(() => save("acordes:labels", labelMode()));
  createEffect(() => save("acordes:sound", sound()));

  const toggleTheme = () => {
    const next = theme() === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    save("acordes:theme", next);
  };

  onMount(() => {
    // Sem escolha manual, acompanha o sistema
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (!document.documentElement.dataset.theme) setTheme(systemTheme());
    };
    mq.addEventListener("change", onChange);
    onCleanup(() => mq.removeEventListener("change", onChange));
  });

  const analysis = createMemo(() => analyze(voicing()));
  const rolesByPc = createMemo(() => {
    const a = analysis();
    const m = new Map<number, { note: string; role: string }>();
    if (a.kind !== "empty") for (const t of a.tones) m.set(t.pc, { note: t.note, role: t.role });
    return m;
  });
  const empty = () => analysis().kind === "empty";

  const playString = (s: number, fret: number, delay = 0) => {
    vibrate(s, delay);
    if (sound()) pluck(TUNING[s]! + fret, delay, 0.9);
  };

  const onFret = (s: number, f: number) => {
    if (tapFret(s, f) !== null) playString(s, f);
  };

  const onToggleOpen = (s: number) => {
    if (tapOpen(s) !== null) playString(s, 0);
  };

  const strum = (gap = 0.03) => soundingNotes(voicing()).forEach((n, i) => playString(n.string, n.fret, i * gap));

  /** Copia o diagrama como PNG; sem suporte a imagem no clipboard, baixa o arquivo. */
  const copyImage = async (): Promise<"copied" | "saved"> => {
    const a = analysis();
    const blob = renderChordPng(voicing(), a, labelMode());
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return "copied";
    } catch {
      const url = URL.createObjectURL(await blob);
      const link = document.createElement("a");
      const name = a.kind === "chord" ? formatName(a.best.name) : a.kind === "empty" ? "acorde" : formatName(a.name);
      link.href = url;
      link.download = `${name.replace(/[\/]/g, "-")}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return "saved";
    }
  };

  /** Copia a URL com o acorde atual para a área de transferência. */
  const copyLink = async (): Promise<void> => {
    const v = voicing();
    const url = buildShareUrl(v);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
  };

  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " ") {
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        strum();
      } else if (e.key === "Escape" || e.key === "Backspace") clear();
      else if (e.key.toLowerCase() === "c" && !empty()) void copyImage();
      else if (e.key.toLowerCase() === "l" && !empty()) void copyLink();
      else if (e.key.toLowerCase() === "n") setLabelMode((m) => (m === "notes" ? "intervals" : "notes"));
    };
    window.addEventListener("keydown", onKey);
    onCleanup(() => {
      window.removeEventListener("keydown", onKey);
    });
  });

  return (
    <div class="flex min-h-dvh flex-col">
      <header class="flex h-14 items-center justify-between px-5 sm:px-8">
        <span class="text-sm font-medium tracking-tight">acordes</span>
        <div class="flex items-center gap-1">
          <TextToggle
            label={labelMode() === "notes" ? "notas" : "graus"}
            title="Alternar notas / graus (n)"
            onClick={() => setLabelMode((m) => (m === "notes" ? "intervals" : "notes"))}
          />
          <IconButton label={sound() ? "Desativar som" : "Ativar som"} onClick={() => setSound((s) => !s)}>
            <svg viewBox="0 0 20 20" class="size-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 4.5 5.5 7.5H3v5h2.5L9 15.5z" />
              <path d="M12.5 7.5a3.5 3.5 0 0 1 0 5M15 5a7 7 0 0 1 0 10" class="transition-opacity duration-200" style={{ opacity: sound() ? 1 : 0 }} />
              <path d="M13 8l4 4M17 8l-4 4" class="transition-opacity duration-200" style={{ opacity: sound() ? 0 : 1 }} />
            </svg>
          </IconButton>
          <ThemeButton theme={theme()} onClick={toggleTheme} />
        </div>
      </header>

      <main class="flex flex-1 flex-col items-center justify-center px-5 pb-8 sm:px-8">
        <ChordDisplay analysis={analysis()} />

        <div class="mt-8 flex w-full justify-center sm:mt-10">
          <Fretboard
            voicing={voicing()}
            rolesByPc={rolesByPc()}
            labelMode={labelMode()}
            stagger={stagger()}
            onFret={onFret}
            onToggleOpen={onToggleOpen}
            registerVibrate={(fn) => (vibrate = fn)}
          />
        </div>

        <div class="mt-8 flex flex-wrap items-center justify-center gap-x-1 text-sm">
          <TextButton onClick={() => strum()} disabled={empty()} icon={<path d="M6.5 4.8v10.4a.6.6 0 0 0 .9.5l8.2-5.2a.6.6 0 0 0 0-1L7.4 4.3a.6.6 0 0 0-.9.5z" fill="currentColor" stroke="none" />}>
            tocar
          </TextButton>
          <span class="text-faint">·</span>
          <TextButton onClick={() => strum(0.12)} disabled={empty()} icon={<path d="M3 15.5h3.5v-3.5H10V8.5h3.5V5H17" stroke-linejoin="round" />}>
            arpejar
          </TextButton>
          <span class="text-faint">·</span>
          <TextButton onClick={clear} disabled={empty()} icon={<path d="M4 10a6 6 0 1 0 1.8-4.3M4 4v3h3" stroke-linejoin="round" />}>
            limpar
          </TextButton>
          <span class="text-faint">·</span>
          <CopyButton disabled={empty()} onCopy={copyImage} />
          <span class="text-faint">·</span>
          <CopyLinkButton disabled={empty()} onCopy={copyLink} />
        </div>

      </main>
    </div>
  );
}

function TextButton(p: { onClick: () => void; disabled?: boolean; icon: JSX.Element; children: JSX.Element }) {
  let el!: HTMLButtonElement;
  return (
    <button
      ref={el}
      type="button"
      disabled={p.disabled}
      onClick={() => {
        animate(el, { scale: [1, 0.92, 1] }, spring({ visualDuration: 0.25, bounce: 0.4 }));
        p.onClick();
      }}
      class="group inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-fg outline-none transition-opacity duration-200 hover:opacity-60 focus-visible:ring-1 focus-visible:ring-fg disabled:pointer-events-none disabled:opacity-25"
    >
      <svg viewBox="0 0 20 20" class="size-4 transition-transform duration-300 ease-out-soft group-hover:scale-110" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
        {p.icon}
      </svg>
      {p.children}
    </button>
  );
}

function CopyButton(p: { disabled: boolean; onCopy: () => Promise<"copied" | "saved"> }) {
  let el!: HTMLButtonElement;
  let icon!: HTMLSpanElement;
  const [state, setState] = createSignal<"idle" | "copied" | "saved">("idle");
  let timer: number | undefined;

  createEffect(
    on(state, (_, prev) => {
      if (prev === undefined) return;
      animate(icon, { scale: [0.4, 1], opacity: [0, 1], rotate: [-30, 0] }, spring({ visualDuration: 0.35, bounce: 0.45 }));
    }),
  );

  const labels = { idle: "copiar", copied: "copiado", saved: "salvo" } as const;

  return (
    <button
      ref={el}
      type="button"
      disabled={p.disabled}
      title="Copiar imagem do acorde (c)"
      onClick={async () => {
        animate(el, { scale: [1, 0.92, 1] }, spring({ visualDuration: 0.25, bounce: 0.4 }));
        const r = await p.onCopy();
        setState(r);
        clearTimeout(timer);
        timer = window.setTimeout(() => setState("idle"), 1600);
      }}
      class="group inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-fg outline-none transition-opacity duration-200 hover:opacity-60 focus-visible:ring-1 focus-visible:ring-fg disabled:pointer-events-none disabled:opacity-25"
    >
      <span ref={icon} class="flex">
        <svg viewBox="0 0 20 20" class="size-4 transition-transform duration-300 ease-out-soft group-hover:scale-110" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <Show
            when={state() === "idle"}
            fallback={<path d="M4.5 10.5l3.5 3.5 7.5-8" />}
          >
            <rect x="7" y="7" width="9" height="9" rx="2" />
            <path d="M13 4.5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v7a1 1 0 0 0 1 1h.5" />
          </Show>
        </svg>
      </span>
      {/* Rótulos sobrepostos para manter a largura fixa */}
      <span class="inline-grid text-left" aria-live="polite">
        {(["idle", "copied", "saved"] as const).map((k) => (
          <span
            class="col-start-1 row-start-1 transition-[opacity,transform] duration-300 ease-out-soft"
            style={{
              opacity: state() === k ? 1 : 0,
              transform: state() === k ? "translateY(0)" : state() === "idle" ? "translateY(4px)" : "translateY(-4px)",
            }}
            aria-hidden={state() !== k}
          >
            {labels[k]}
          </span>
        ))}
      </span>
    </button>
  );
}

function CopyLinkButton(p: { disabled: boolean; onCopy: () => Promise<void> }) {
  let el!: HTMLButtonElement;
  let icon!: HTMLSpanElement;
  const [copied, setCopied] = createSignal(false);
  let timer: number | undefined;

  createEffect(
    on(copied, (_, prev) => {
      if (prev === undefined) return;
      animate(icon, { scale: [0.4, 1], opacity: [0, 1], rotate: [-30, 0] }, spring({ visualDuration: 0.35, bounce: 0.45 }));
    }),
  );

  return (
    <button
      ref={el}
      type="button"
      disabled={p.disabled}
      title="Copiar link do acorde (l)"
      onClick={async () => {
        animate(el, { scale: [1, 0.92, 1] }, spring({ visualDuration: 0.25, bounce: 0.4 }));
        await p.onCopy();
        setCopied(true);
        clearTimeout(timer);
        timer = window.setTimeout(() => setCopied(false), 1600);
      }}
      class="group inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-fg outline-none transition-opacity duration-200 hover:opacity-60 focus-visible:ring-1 focus-visible:ring-fg disabled:pointer-events-none disabled:opacity-25"
    >
      <span ref={icon} class="flex">
        <svg viewBox="0 0 20 20" class="size-4 transition-transform duration-300 ease-out-soft group-hover:scale-110" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <Show
            when={!copied()}
            fallback={<path d="M4.5 10.5l3.5 3.5 7.5-8" />}
          >
            <path d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2-2a3.5 3.5 0 0 0-5-5l-1 1" />
            <path d="M11.5 8.5a3.5 3.5 0 0 0-5 0l-2 2a3.5 3.5 0 0 0 5 5l1-1" />
          </Show>
        </svg>
      </span>
      <span class="inline-grid text-left" aria-live="polite">
        {(["idle", "copied"] as const).map((k) => {
          const active = () => (k === "copied" ? copied() : !copied());
          return (
            <span
              class="col-start-1 row-start-1 transition-[opacity,transform] duration-300 ease-out-soft"
              style={{
                opacity: active() ? 1 : 0,
                transform: active() ? "translateY(0)" : k === "idle" ? "translateY(-4px)" : "translateY(4px)",
              }}
              aria-hidden={!active()}
            >
              {k === "idle" ? "link" : "copiado"}
            </span>
          );
        })}
      </span>
    </button>
  );
}

function TextToggle(p: { label: string; title: string; onClick: () => void }) {
  let span!: HTMLSpanElement;
  createEffect(
    on(
      () => p.label,
      (_, prev) => prev !== undefined && animate(span, { opacity: [0, 1], y: [4, 0] }, spring({ visualDuration: 0.25, bounce: 0.2 })),
    ),
  );
  return (
    <button
      type="button"
      title={p.title}
      onClick={p.onClick}
      class="h-8 w-14 rounded-md text-[13px] text-muted outline-none transition-colors duration-200 hover:text-fg focus-visible:ring-1 focus-visible:ring-fg"
    >
      <span ref={span} class="inline-block">
        {p.label}
      </span>
    </button>
  );
}

function IconButton(p: { label: string; onClick: () => void; children: JSX.Element }) {
  return (
    <button
      type="button"
      aria-label={p.label}
      title={p.label}
      onClick={p.onClick}
      class="flex size-8 items-center justify-center rounded-md text-muted outline-none transition-[color,transform] duration-200 hover:text-fg focus-visible:ring-1 focus-visible:ring-fg active:scale-90"
    >
      {p.children}
    </button>
  );
}

function ThemeButton(p: { theme: Theme; onClick: () => void }) {
  let icon!: HTMLSpanElement;
  createEffect(
    on(
      () => p.theme,
      (_, prev) => prev !== undefined && animate(icon, { rotate: [-90, 0], scale: [0.5, 1], opacity: [0, 1] }, spring({ visualDuration: 0.4, bounce: 0.3 })),
    ),
  );
  return (
    <IconButton label={p.theme === "dark" ? "Tema claro" : "Tema escuro"} onClick={p.onClick}>
      <span ref={icon} class="flex">
        <svg viewBox="0 0 20 20" class="size-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
          <Show
            when={p.theme === "dark"}
            fallback={<path d="M16 12.3A6.5 6.5 0 0 1 7.7 4a6.5 6.5 0 1 0 8.3 8.3z" stroke-linejoin="round" />}
          >
            <circle cx="10" cy="10" r="3.2" />
            <path d="M10 2.5v1.5M10 16v1.5M2.5 10H4M16 10h1.5M4.7 4.7l1 1M14.3 14.3l1 1M4.7 15.3l1-1M14.3 5.7l1-1" />
          </Show>
        </svg>
      </span>
    </IconButton>
  );
}
