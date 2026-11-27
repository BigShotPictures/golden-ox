export function disconnect(panel: HTMLElement) {
  panel.removeEventListener("click", () => panel.focus());
}
