const terminalStatuses = ["done", "failed", "canceled"];

export function isTerminal(status: string) {
  return terminalStatuses.includes(status);
}
