export function isAbsoluteUrl(text: string) {
  try {
    new URL(text);
    return true;
  } catch (error) {
    return false;
  }
}
