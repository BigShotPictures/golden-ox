export const describe = (status: string) => {
  switch (status) {
    case "ready":
      const label = status.toUpperCase();
      return label;
    default:
      return "unknown";
  }
};
