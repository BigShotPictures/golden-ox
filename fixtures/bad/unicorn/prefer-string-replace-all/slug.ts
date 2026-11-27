export function slugify(title: string) {
  return title.replace(/ /g, "-");
}
