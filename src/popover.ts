import { createEffect, createSignal, onCleanup } from "solid-js";

/** Abre e fecha um painel: tocar fora ou Esc fecham, e o Esc devolve o foco ao gatilho. */
export function createPopover() {
  const [open, setOpen] = createSignal(false);
  let root: HTMLElement | undefined;
  let trigger: HTMLElement | undefined;

  createEffect(() => {
    if (!open()) return;
    const onPointer = (e: PointerEvent) => {
      if (!root?.contains(e.target as Node)) setOpen(false);
    };
    // Na captura, para o Esc fechar o painel em vez de limpar o braço
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (root?.contains(document.activeElement)) trigger?.focus();
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    onCleanup(() => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    });
  });

  return {
    open,
    setOpen,
    toggle: () => setOpen((o) => !o),
    setRoot: (el: HTMLElement) => (root = el),
    setTrigger: (el: HTMLElement) => (trigger = el),
    focusTrigger: () => trigger?.focus(),
  };
}
