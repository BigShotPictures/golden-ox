export const addItems = (total: number, added: number) => {
  total += total + added;

  return total;
};
