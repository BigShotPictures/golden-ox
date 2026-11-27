export function formatLabel(input: string) {
  try {
    return input.trim();
  } finally {
    return "untitled";
  }
}
