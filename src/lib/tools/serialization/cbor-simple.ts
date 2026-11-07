const zero = BigInt(0);
const eight = BigInt(8);
const byteMask = BigInt(0xff);
const temporarySimpleTag = BigInt("4294967295");
const temporaryTagEnvelope = BigInt("4294967294");

function fail(message: string): never {
  throw new Error(`Invalid CBOR: ${message}`);
}

function encodeArgument(major: number, value: bigint) {
  if (value < zero) fail("negative unsigned argument");
  if (value < BigInt(24)) return [(major << 5) | Number(value)];
  if (value <= byteMask) return [(major << 5) | 24, Number(value)];
  if (value <= BigInt(0xffff))
    return [
      (major << 5) | 25,
      Number(value >> eight),
      Number(value & byteMask),
    ];
  if (value <= BigInt("4294967295"))
    return [
      (major << 5) | 26,
      Number((value >> BigInt(24)) & byteMask),
      Number((value >> BigInt(16)) & byteMask),
      Number((value >> eight) & byteMask),
      Number(value & byteMask),
    ];
  if (value <= BigInt("18446744073709551615")) {
    const result = [(major << 5) | 27];
    for (let shift = BigInt(56); shift >= zero; shift -= eight)
      result.push(Number((value >> shift) & byteMask));
    return result;
  }
  fail("integer argument exceeds uint64");
}

function rewrite(input: Uint8Array, mode: "decode" | "encode") {
  let position = 0;
  const output: number[] = [];

  const ensure = (count: number) => {
    if (position + count > input.byteLength) fail("truncated data item");
  };

  const copy = (start: number, end: number) => {
    for (let index = start; index < end; index++) output.push(input[index]);
  };

  const argument = (additional: number): bigint | null => {
    if (additional < 24) return BigInt(additional);
    const size =
      additional === 24
        ? 1
        : additional === 25
          ? 2
          : additional === 26
            ? 4
            : additional === 27
              ? 8
              : 0;
    if (!size) {
      if (additional === 31) return null;
      fail(`reserved additional information ${additional}`);
    }
    ensure(size);
    let value = zero;
    for (let index = 0; index < size; index++)
      value = (value << eight) | BigInt(input[position++]);
    return value;
  };

  const countOf = (value: bigint, label: string) => {
    if (value > BigInt(input.byteLength - position))
      fail(`${label} exceeds the remaining input`);
    return Number(value);
  };

  const readUnsignedItem = () => {
    ensure(1);
    const initial = input[position++];
    if (initial >> 5 !== 0) fail("temporary tag payload must be unsigned");
    const value = argument(initial & 31);
    if (value === null) fail("temporary tag payload cannot be indefinite");
    return value;
  };

  const walk = (depth = 0): void => {
    if (depth > 64) fail("nesting exceeds 64 levels");
    ensure(1);
    const start = position;
    const initial = input[position++];
    const major = initial >> 5;
    const additional = initial & 31;

    if (major === 7) {
      if (additional < 20) {
        if (mode === "decode")
          output.push(
            ...encodeArgument(6, temporarySimpleTag),
            ...encodeArgument(0, BigInt(additional)),
          );
        else copy(start, position);
        return;
      }
      if (additional === 24) {
        ensure(1);
        const value = input[position++];
        if (mode === "decode" && (value < 20 || value > 23))
          output.push(
            ...encodeArgument(6, temporarySimpleTag),
            ...encodeArgument(0, BigInt(value)),
          );
        else copy(start, position);
        return;
      }
      const size =
        additional === 25
          ? 2
          : additional === 26
            ? 4
            : additional === 27
              ? 8
              : 0;
      if (size) {
        ensure(size);
        position += size;
      } else if (
        additional !== 20 &&
        additional !== 21 &&
        additional !== 22 &&
        additional !== 23 &&
        additional !== 31
      ) {
        fail(`invalid simple or floating-point token ${additional}`);
      }
      copy(start, position);
      return;
    }

    const value = argument(additional);
    if (major <= 1) {
      if (value === null) fail("indefinite integer");
      copy(start, position);
      return;
    }

    if (major === 2 || major === 3) {
      copy(start, position);
      if (value === null) {
        while (true) {
          ensure(1);
          if (input[position] === 0xff) {
            output.push(input[position++]);
            return;
          }
          const chunkMajor = input[position] >> 5;
          if (chunkMajor !== major) fail("invalid indefinite string chunk");
          walk(depth + 1);
        }
      }
      const length = countOf(value, "string length");
      ensure(length);
      copy(position, position + length);
      position += length;
      return;
    }

    if (major === 4 || major === 5) {
      copy(start, position);
      if (value === null) {
        while (true) {
          ensure(1);
          if (input[position] === 0xff) {
            output.push(input[position++]);
            return;
          }
          walk(depth + 1);
          if (major === 5) {
            ensure(1);
            if (input[position] === 0xff)
              fail("indefinite map is missing a value");
            walk(depth + 1);
          }
        }
      }
      const count = countOf(value, major === 4 ? "array length" : "map length");
      for (let index = 0; index < count; index++) {
        walk(depth + 1);
        if (major === 5) walk(depth + 1);
      }
      return;
    }

    if (major === 6) {
      if (value === null) fail("indefinite tag");
      if (mode === "decode") {
        output.push(
          ...encodeArgument(6, temporaryTagEnvelope),
          0x82,
          ...encodeArgument(0, value),
        );
        walk(depth + 1);
        return;
      }
      if (value === temporarySimpleTag) {
        const simple = readUnsignedItem();
        if (
          simple > BigInt(255) ||
          (simple >= BigInt(20) && simple <= BigInt(23))
        )
          fail("invalid temporary simple value");
        if (simple < BigInt(20)) output.push(0xe0 | Number(simple));
        else output.push(0xf8, Number(simple));
        return;
      }
      if (value === temporaryTagEnvelope) {
        ensure(1);
        if (input[position++] !== 0x82)
          fail("temporary tag envelope must contain two items");
        const tag = readUnsignedItem();
        output.push(...encodeArgument(6, tag));
        walk(depth + 1);
        return;
      }
      copy(start, position);
      walk(depth + 1);
      return;
    }

    fail(`unsupported major type ${major}`);
  };

  walk();
  if (position !== input.byteLength)
    fail(`${input.byteLength - position} trailing byte(s)`);
  return Uint8Array.from(output);
}

export function prepareCborForDecode(input: Uint8Array) {
  return rewrite(input, "decode");
}

export function finalizeCborEncoding(input: Uint8Array) {
  return rewrite(input, "encode");
}

export function simpleTag(value: number) {
  return { tag: Number(temporarySimpleTag), value };
}

export function tagEnvelope(tag: bigint, value: unknown) {
  return { tag: Number(temporaryTagEnvelope), value: [tag, value] };
}

export function isSimpleTag(tag: number | bigint) {
  return BigInt(tag) === temporarySimpleTag;
}

export function isTagEnvelope(tag: number | bigint) {
  return BigInt(tag) === temporaryTagEnvelope;
}
