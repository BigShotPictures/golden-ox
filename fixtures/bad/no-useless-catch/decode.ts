export function decode(input: string) {
  try {
    return decodeURIComponent(input);
  } catch (error) {
    throw error;
  }
}
