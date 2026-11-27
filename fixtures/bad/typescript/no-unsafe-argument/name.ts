export function formatName(name: string) {
  return name.trim();
}

export const name = formatName(JSON.parse('"Ada"'));
