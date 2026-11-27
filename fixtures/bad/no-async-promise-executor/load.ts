export const load = () => new Promise<string>(async (resolve) => {
  resolve(await Promise.resolve("ready"));
});
