export const normalize = (value: string) => {
  if (value === "") return "unknown";
  return value.trim();
};
