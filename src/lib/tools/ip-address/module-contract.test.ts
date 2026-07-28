import { describe, expect, it } from "vitest";

import { getRelatedTools, getTool } from "../registry";
import { searchTools } from "../search";

const networkAddressTools = [
  {
    slug: "ip-address-inspector",
    inputFormat: "ip address",
    outputFormat: "ip address report",
    search: { en: "reverse DNS", zh: "IP 地址" },
  },
  {
    slug: "cidr-subnet-calculator",
    inputFormat: "cidr network",
    outputFormat: "cidr subnet report",
    search: { en: "wildcard mask", zh: "子网掩码" },
  },
  {
    slug: "ip-range-converter",
    inputFormat: "ip range or cidr",
    outputFormat: "ip range conversion report",
    search: { en: "minimal CIDR", zh: "起止地址" },
  },
  {
    slug: "cidr-matcher",
    inputFormat: "ip addresses cidr or range",
    outputFormat: "cidr matcher report",
    search: { en: "address membership", zh: "范围重叠" },
  },
] as const;

const networkAddressSlugs = networkAddressTools.map(({ slug }) => slug);

describe("network address module contracts", () => {
  it.each(networkAddressTools)(
    "keeps $slug local, personal, offline, and text-workspace compatible",
    ({ slug, inputFormat, outputFormat }) => {
      const tool = getTool(slug);

      expect(tool).toMatchObject({
        category: "network-security",
        executionMode: "local",
        sensitivity: "personal",
        privacy: { retention: "none" },
        inputTypes: ["text"],
        outputTypes: ["text", "file"],
        capabilities: ["offline", "file-output", "history"],
      });
      expect(tool?.workspace.ports).toEqual([
        expect.objectContaining({
          id: "primary-text",
          direction: "input",
          kind: "text",
          format: inputFormat,
          primary: true,
        }),
        expect.objectContaining({
          id: "primary-text-output",
          direction: "output",
          kind: "text",
          format: outputFormat,
          primary: true,
        }),
      ]);
    },
  );

  it("keeps the four tools mutually related with the network calculator adjacent", () => {
    for (const slug of networkAddressSlugs) {
      const tool = getTool(slug);
      expect(tool).toBeDefined();
      if (!tool) throw new Error(`Missing registered tool: ${slug}`);

      const relatedSlugs = getRelatedTools(tool).map((related) => related.slug);
      expect(relatedSlugs).toContain("network-calculator");
      expect(relatedSlugs).toEqual(
        expect.arrayContaining(
          networkAddressSlugs.filter((relatedSlug) => relatedSlug !== slug),
        ),
      );
    }
  });

  it.each(networkAddressTools)(
    "keeps $slug discoverable by governed English and Chinese concepts",
    ({ slug, search }) => {
      expect(searchTools(search.en, "en").map((tool) => tool.slug)).toContain(
        slug,
      );
      expect(searchTools(search.zh, "zh").map((tool) => tool.slug)).toContain(
        slug,
      );
    },
  );
});
