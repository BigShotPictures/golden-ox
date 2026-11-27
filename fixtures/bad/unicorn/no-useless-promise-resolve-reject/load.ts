export async function loadTitle(response: Response) {
  const title = await response.text();
  return Promise.resolve(title.trim());
}
