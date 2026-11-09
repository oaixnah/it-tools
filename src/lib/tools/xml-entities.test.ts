import { describe, expect, it } from "vitest";

import {
  decodeXmlCharacterReferences,
  decodeXmlEntityValues,
} from "./xml-entities";

describe("decodeXmlCharacterReferences", () => {
  it("decodes predefined entities and numeric character references", () => {
    expect(
      decodeXmlCharacterReferences(
        "Tom &amp; Jerry &lt;tag&gt; &quot;quoted&quot; &apos;single&apos;",
      ),
    ).toBe("Tom & Jerry <tag> \"quoted\" 'single'");
    expect(decodeXmlCharacterReferences("A&#66;&#x43;")).toBe("ABC");
  });

  it("leaves malformed, unknown, and surrogate references unchanged", () => {
    expect(
      decodeXmlCharacterReferences("&nbsp; &unknown; &#xD800; &#1114112;"),
    ).toBe("&nbsp; &unknown; &#xD800; &#1114112;");
  });

  it("decodes nested parsed XML values without changing keys", () => {
    expect(
      decodeXmlEntityValues({
        root: {
          "@_name": "A&amp;B",
          "#text": "&lt;value&gt;",
          items: ["&#65;", { value: "&quot;x&quot;" }],
        },
      }),
    ).toEqual({
      root: {
        "@_name": "A&B",
        "#text": "<value>",
        items: ["A", { value: '"x"' }],
      },
    });
  });
});
