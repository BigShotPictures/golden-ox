export function getColumns(includeStatus: boolean) {
  return ["name", ...(includeStatus ? ["status"] : "")];
}
