export function parsePort(text: string) {
  try {
    return JSON.parse(text) as number;
  } catch (problem) {
    throw new Error("Invalid port", { cause: problem });
  }
}
