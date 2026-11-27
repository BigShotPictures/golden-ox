export const describe = (status: string) => {
  switch (status) {
    case "ready":
      return "Ready";
    case "ready":
      return "Pending";
    default:
      return "Unknown";
  }
};
