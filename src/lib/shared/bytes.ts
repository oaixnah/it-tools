export function utf8ByteLength(input: string): number {
  return new TextEncoder().encode(input).byteLength;
}
