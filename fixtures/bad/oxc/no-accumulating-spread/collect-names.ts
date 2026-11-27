export const collectNames = (groups: string[][]) =>
  groups.reduce<string[]>((names, group) => [...names, ...group], []);
