function Status() {
  return <span>Ready</span>;
}

export function StatusPanel() {
  try {
    return <Status />;
  } catch {
    return null;
  }
}
