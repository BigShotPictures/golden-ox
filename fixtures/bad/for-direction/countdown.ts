export const countdown = (start: number) => {
  for (let remaining = start; remaining >= 0; remaining++) {
    process.stdout.write(`${remaining}\n`);
  }
};
