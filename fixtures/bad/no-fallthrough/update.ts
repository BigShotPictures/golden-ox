export const update = (stage: string, flush: () => void, reset: () => void) => {
  switch (stage) {
    case "save":
      flush();
    case "reset":
      reset();
      break;
  }
};
