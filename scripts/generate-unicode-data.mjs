import { createRequire } from "node:module";
import { readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageRoot = dirname(
  require.resolve("@unicode/unicode-17.0.0/package.json"),
);

function compactMap(map) {
  const ranges = [];
  for (const [codePoint, value] of map) {
    const previous = ranges.at(-1);
    if (previous && previous[1] + 1 === codePoint && previous[2] === value) {
      previous[1] = codePoint;
    } else {
      ranges.push([codePoint, codePoint, value]);
    }
  }
  return ranges;
}

function propertyRanges(property) {
  const ranges = [];
  const directory = join(packageRoot, property);
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const points = require(join(directory, entry.name, "code-points.js"));
    let start;
    let end;
    for (const codePoint of points) {
      if (start === undefined) {
        start = codePoint;
        end = codePoint;
      } else if (codePoint === end + 1) {
        end = codePoint;
      } else {
        ranges.push([start, end, entry.name]);
        start = codePoint;
        end = codePoint;
      }
    }
    if (start !== undefined) ranges.push([start, end, entry.name]);
  }
  return ranges.sort((left, right) => left[0] - right[0]);
}

const aliases = {};
for (const kind of [
  "Correction",
  "Alternate",
  "Control",
  "Abbreviation",
  "Figment",
]) {
  const values = require(`@unicode/unicode-17.0.0/Names/${kind}`);
  for (const [codePoint, names] of Object.entries(values)) {
    aliases[codePoint] = [...(aliases[codePoint] ?? []), ...names];
  }
}

const data = {
  version: "17.0.0",
  names: compactMap(require("@unicode/unicode-17.0.0/Names")),
  aliases,
  categories: compactMap(require("@unicode/unicode-17.0.0/General_Category")),
  bidiClasses: compactMap(require("@unicode/unicode-17.0.0/Bidi_Class")),
  scripts: propertyRanges("Script"),
  blocks: propertyRanges("Block"),
};

writeFileSync(
  resolve(root, "src/lib/tools/unicode/unicode-data.generated.json"),
  `${JSON.stringify(data)}\n`,
);
