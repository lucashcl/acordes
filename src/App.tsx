import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount, type JSX } from "solid-js";
import { animate } from "motion";
import { Fretboard, type LabelMode } from "./components/Fretboard";
import { ChordDisplay } from "./components/ChordDisplay";
import { TUNING, analyze, formatName, soundingNotes } from "./theory";
import { pluck } from "./audio";
import { spring } from "./fx";
import { renderChordPng } from "./chordImage";
import { buildShareUrl } from "./urlState";
import { createPopover } from "./popover";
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

  const copyLink = async (url: string): Promise<void> => {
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

  // Confirmação breve no lugar da legenda, venha a ação do menu ou do atalho
  const [status, setStatus] = createSignal("");
  let statusTimer: number | undefined;
  onCleanup(() => clearTimeout(statusTimer));
  const notify = (text: string) => {
    setStatus(text);
    clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => setStatus(""), 1600);
  };
  const runCopyImage = async () => notify((await copyImage()) === "copied" ? "imagem copiada" : "imagem salva");

  /** Abre o compartilhamento do sistema com o link do acorde; sem suporte, copia o link. */
  const share = async () => {
    const a = analysis();
    if (a.kind === "empty") return;
    const url = buildShareUrl(voicing());
    if (navigator.share) {
      try {
        await navigator.share({ title: formatName(a.kind === "chord" ? a.best.name : a.name), url });
        return;
      } catch (e) {
        // Cancelar, ou acionar de novo com o painel aberto, não é falha
        if (e instanceof DOMException && (e.name === "AbortError" || e.name === "InvalidStateError")) return;
      }
    }
    await copyLink(url);
    notify("link copiado");
  };

  // Botão clicado com mouse/toque não retém o foco, senão o Espaço o aciona de novo em vez de tocar.
  // detail === 0 é ativação por teclado, que mantém o foco.
  const releaseFocus = (e: MouseEvent) => {
    if (e.detail > 0) (e.target as Element).closest("button")?.blur();
  };

  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " ") {
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        strum();
      } else if (e.key === "Escape" || e.key === "Backspace") clear();
      else if (e.key.toLowerCase() === "c" && !empty()) void runCopyImage();
      else if (e.key.toLowerCase() === "l" && !empty()) void share();
      else if (e.key.toLowerCase() === "n") setLabelMode((m) => (m === "notes" ? "intervals" : "notes"));
    };
    window.addEventListener("keydown", onKey);
    onCleanup(() => {
      window.removeEventListener("keydown", onKey);
    });
  });

  return (
    <div class="flex min-h-dvh flex-col" onClick={releaseFocus}>
      <header class="flex h-14 items-center justify-between pl-5 pr-3 sm:pl-8 sm:pr-6">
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

      <main class="flex flex-1 flex-col items-center justify-center px-3 pb-6 sm:px-8 sm:pb-8">
        <ChordDisplay analysis={analysis()} status={status()} />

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

        <div class="relative mt-6 flex items-center justify-center gap-2 sm:mt-8">
          <ActionButton onClick={() => strum()} disabled={empty()} label="Tocar (espaço)">
            <path d="M6.5 4.8v10.4a.6.6 0 0 0 .9.5l8.2-5.2a.6.6 0 0 0 0-1L7.4 4.3a.6.6 0 0 0-.9.5z" fill="currentColor" stroke="none" />
          </ActionButton>
          <ActionButton onClick={clear} disabled={empty()} label="Limpar (esc)">
            <path d="M4 10a6 6 0 1 0 1.8-4.3M4 4v3h3" />
          </ActionButton>
          <ActionButton onClick={() => void share()} disabled={empty()} label="Compartilhar (l)">
            <circle cx="14.5" cy="4.75" r="2.25" />
            <circle cx="5.5" cy="10" r="2.25" />
            <circle cx="14.5" cy="15.25" r="2.25" />
            <path d="M7.45 8.87l5.1-2.99M7.45 11.13l5.1 2.99" />
          </ActionButton>
          <MoreMenu
            disabled={empty()}
            actions={[
              { label: "Arpejar", run: () => strum(0.12) },
              { label: "Copiar imagem", shortcut: "C", run: () => void runCopyImage() },
            ]}
          />
        </div>
      </main>
    </div>
  );
}

function ActionButton(p: {
  onClick: () => void;
  disabled: boolean;
  label: string;
  expanded?: boolean;
  ref?: (el: HTMLButtonElement) => void;
  children: JSX.Element;
}) {
  let el!: HTMLButtonElement;
  return (
    <button
      ref={(e) => {
        el = e;
        p.ref?.(e);
      }}
      type="button"
      disabled={p.disabled}
      aria-label={p.label}
      aria-expanded={p.expanded}
      title={p.label}
      onClick={() => {
        animate(el, { scale: [1, 0.9, 1] }, spring({ visualDuration: 0.25, bounce: 0.4 }));
        p.onClick();
      }}
      class="flex size-11 items-center justify-center rounded-full text-fg outline-none transition-[background-color,opacity] duration-200 hover:bg-line focus-visible:ring-1 focus-visible:ring-fg disabled:pointer-events-none disabled:opacity-35"
      classList={{ "bg-line": p.expanded }}
    >
      <svg viewBox="0 0 20 20" class="size-5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        {p.children}
      </svg>
    </button>
  );
}

/** Ações menos frequentes. Abre para cima, onde sempre há espaço. */
function MoreMenu(p: {
  disabled: boolean;
  actions: { label: string; shortcut?: string; run: () => void }[];
}) {
  const { open, setOpen, toggle, setRoot, setTrigger, focusTrigger } = createPopover();
  createEffect(() => p.disabled && setOpen(false));

  return (
    <div ref={setRoot}>
      <ActionButton ref={setTrigger} onClick={toggle} disabled={p.disabled} label="Mais opções" expanded={open()}>
        <path d="M4.5 10h.01M10 10h.01M15.5 10h.01" stroke-width="2.25" />
      </ActionButton>
      <Show when={open()}>
        <div
          ref={(el) => onMount(() => animate(el, { opacity: [0, 1], y: [6, 0] }, spring({ visualDuration: 0.2, bounce: 0 })))}
          class="absolute bottom-full left-1/2 z-10 mb-2 -ml-28 w-56 rounded-xl border border-line bg-bg p-1.5 text-sm shadow-lg shadow-black/10"
        >
          <For each={p.actions}>
            {(a) => (
              <button
                type="button"
                onClick={(e) => {
                  if (e.detail === 0) focusTrigger();
                  setOpen(false);
                  a.run();
                }}
                class="flex h-10 w-full items-center justify-between rounded-lg px-2.5 text-left outline-none transition-colors duration-150 hover:bg-line focus-visible:bg-line"
              >
                {a.label}
                <Show when={a.shortcut}>
                  <kbd class="font-mono text-[11px] text-muted pointer-coarse:hidden" aria-hidden="true">{a.shortcut}</kbd>
                </Show>
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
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
