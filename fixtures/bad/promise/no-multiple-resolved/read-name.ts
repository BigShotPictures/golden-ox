export const readName = (name?: string) =>
  new Promise((resolve, reject) => {
    if (!name) {
      reject(new Error("Name is required"));
    }

    resolve(name);
  });
