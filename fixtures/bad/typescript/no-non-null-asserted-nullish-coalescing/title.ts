export function displayTitle(item: { title?: string }) {
  return item.title! ?? "Untitled";
}
