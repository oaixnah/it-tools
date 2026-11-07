import { blake2b, blake2s, blake3, crc32, md5 } from "hash-wasm";

import type { ChecksumAlgorithm } from "./types";

const crc32cPolynomial = 0x82f63b78;

function decodeHex(hex: string) {
  return Uint8Array.from({ length: hex.length / 2 }, (_, index) =>
    Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16),
  );
}

export async function calculateChecksumDigest(
  algorithm: ChecksumAlgorithm,
  input: Uint8Array<ArrayBuffer>,
) {
  let digest: string;
  switch (algorithm) {
    case "MD5":
      digest = await md5(input);
      break;
    case "CRC-32":
      digest = await crc32(input);
      break;
    case "CRC-32C":
      digest = await crc32(input, crc32cPolynomial);
      break;
    case "BLAKE2b-512":
      digest = await blake2b(input, 512);
      break;
    case "BLAKE2s-256":
      digest = await blake2s(input, 256);
      break;
    case "BLAKE3-256":
      digest = await blake3(input, 256);
      break;
  }
  return decodeHex(digest);
}
