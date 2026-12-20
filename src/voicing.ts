import { createSignal, onCleanup, onMount } from "solid-js";
import { PRESETS, type Fret, type Voicing } from "./theory";
import { readVoicingFromSearch, syncVoicingToUrl } from "./urlState";

export const EMPTY: Voicing = [null, null, null, null, null, null];

/** "tap": mudança por toque numa corda · "replace": voicing trocado de uma vez (limpar, voltar, carga inicial). */
export type ChangeOrigin = "tap" | "replace";

interface Options {
  /** Query string de onde ler o voicing inicial. Padrão: a URL atual. */
  search?: string;
}

/** Estado do voicing atual: regras de toque, URL (leitura, escrita, popstate) e preset inicial. */
export function createVoicing(opts: Options = {}) {
  const [voicing, setVoicing] = createSignal<Voicing>(EMPTY);
  const [origin, setOrigin] = createSignal<ChangeOrigin>("replace");

  const commit = (next: Voicing, from: ChangeOrigin) => {
    setOrigin(from);
    setVoicing(next);
    syncVoicingToUrl(next);
  };

  /** Alterna o valor da corda: tocar de novo no mesmo valor abafa. Retorna o novo valor. */
  const toggle = (s: number, fret: number): Fret => {
    const next: Fret = voicing()[s] === fret ? null : fret;
    commit(
      voicing().map((f, i) => (i === s ? next : f)),
      "tap",
    );
    return next;
  };

  const tapFret = (s: number, f: number) => toggle(s, f);
  const tapOpen = (s: number) => toggle(s, 0);
  const clear = () => commit(EMPTY, "replace");

  onMount(() => {
    const onPopState = () => {
      setOrigin("replace");
      setVoicing(readVoicingFromSearch(window.location.search) ?? EMPTY);
    };
    window.addEventListener("popstate", onPopState);
    onCleanup(() => window.removeEventListener("popstate", onPopState));
  });

  // Estado inicial: URL compartilhada ou, sem ela, o primeiro preset com um pequeno atraso.
  const initial = readVoicingFromSearch(opts.search ?? window.location.search);
  if (initial) {
    setVoicing(initial);
  } else {
    onMount(() => {
      const t = window.setTimeout(() => {
        if (voicing().every((f) => f === null)) {
          setOrigin("replace");
          setVoicing([...PRESETS[0]!.voicing]);
        }
      }, 200);
      onCleanup(() => clearTimeout(t));
    });
  }

  return { voicing, tapFret, tapOpen, clear, stagger: () => origin() === "replace" };
}
