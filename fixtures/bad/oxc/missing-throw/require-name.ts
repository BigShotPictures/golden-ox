export const requireName = (name: string) => {
  if (!name) {
    new Error("Name is required");
  }

  return name;
};
