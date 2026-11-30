/** Éléments atteignables au clavier (et à la manette) dans une zone, dans l'ordre du document. */
export function focusables(root: ParentNode): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const el of root.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href], [tabindex]")) {
    if (el.tabIndex < 0 || (el as HTMLButtonElement).disabled) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
    out.push(el);
  }
  return out;
}

/** Fenêtre ouverte au premier plan, s'il y en a une. */
export function topModal(overlay: HTMLElement): HTMLElement | null {
  return [...overlay.querySelectorAll<HTMLElement>(".modal")].pop() ?? null;
}

/** Tab et Maj+Tab tournent dans la fenêtre au lieu d'en sortir vers le jeu derrière. */
export function trapTab(modal: HTMLElement): void {
  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const list = focusables(modal);
    if (!list.length) return;
    const i = list.indexOf(document.activeElement as HTMLElement);
    const next = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : i < 0 || i === list.length - 1 ? 0 : i + 1;
    e.preventDefault();
    list[next]!.focus();
  });
}
