export const load = () => {
  try {
    return JSON.parse("");
  } catch (error) {
    error = new Error("Invalid JSON");
    throw error;
  }
};
