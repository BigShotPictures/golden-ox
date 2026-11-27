export const describe = (status: string) => {
  if (status === "ready") {
    return "Ready";
  } else if (status === "ready") {
    return "Pending";
  }
  return "Unknown";
};
