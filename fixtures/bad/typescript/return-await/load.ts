export async function loadName(load: () => Promise<string>) {
  try {
    return load();
  } catch {
    return "Unknown";
  }
}
