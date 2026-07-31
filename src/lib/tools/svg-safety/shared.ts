import { DOMParser } from "@xmldom/xmldom";

export type SvgXmlDocument = ReturnType<DOMParser["parseFromString"]>;
export type SvgXmlElement = NonNullable<SvgXmlDocument["documentElement"]>;

export function parseSanitizedSvgDocument(source: string) {
  const problems: string[] = [];
  const document = new DOMParser({
    onError(level) {
      problems.push(level);
    },
  }).parseFromString(source, "application/xml");
  return problems.length === 0 && document.documentElement ? document : null;
}
