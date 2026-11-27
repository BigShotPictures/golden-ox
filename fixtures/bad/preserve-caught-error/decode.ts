export function decode(input: string) {
  try {
    return decodeURIComponent(input);
  } catch (error) {
    throw new Error("Invalid encoded label");
  }
}
