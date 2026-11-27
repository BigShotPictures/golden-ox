export const isServerError = (status: number) => status < 500 && status >= 600;
