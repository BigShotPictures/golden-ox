export const loadName = (request: Promise<string>) =>
  request.finally(() => {
    return "Guest";
  });
