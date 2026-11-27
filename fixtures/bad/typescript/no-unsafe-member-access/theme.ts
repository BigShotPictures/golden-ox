export function getTheme(settings: string): unknown {
  return JSON.parse(settings).theme;
}
