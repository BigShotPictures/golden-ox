export function copySettings(settings: { theme: string }) {
  return JSON.parse(JSON.stringify(settings));
}
