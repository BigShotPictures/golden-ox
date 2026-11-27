export function cancel(reader: ReadableStreamDefaultReader) {
  void reader.cancel().catch(() => undefined);
}
