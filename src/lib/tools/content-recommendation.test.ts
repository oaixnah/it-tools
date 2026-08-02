import { describe, expect, it } from "vitest";

import { getTool } from "./registry";
import {
  maximumRecommendedContentBytes,
  recommendToolsForContent,
} from "./content-recommendation";

function matched(input: string) {
  const result = recommendToolsForContent(input);
  expect(result.status).toBe("matched");
  if (result.status !== "matched") throw new Error("Expected a match");
  return result;
}

describe("content recommendations", () => {
  it.each([
    ["JSON", '{"name":"Ada"}', "json", "json-formatter"],
    [
      "JWT",
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature",
      "jwt",
      "jose-inspector",
    ],
    [
      "database connection",
      "postgresql://user:secret@db.example.com/app",
      "database-connection",
      "database-connection-inspector",
    ],
    ["URL", "https://example.com/path?q=1", "url", "url-inspector"],
    ["SVG", '<svg viewBox="0 0 1 1"></svg>', "svg", "svg-sanitizer"],
    ["XML", "<root><item>1</item></root>", "xml", "xml-formatter"],
    [
      "certificate",
      "-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----",
      "certificate",
      "certificate-inspector",
    ],
    [
      "CSR",
      "-----BEGIN CERTIFICATE REQUEST-----\nAAAA\n-----END CERTIFICATE REQUEST-----",
      "csr",
      "csr-inspector",
    ],
    [
      "private key",
      "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----",
      "private-key",
      "pem-der-converter",
    ],
    ["dotenv", "API_KEY=secret\nMODE=local", "dotenv", "env-inspector"],
    [
      "curl",
      "curl https://example.com -H 'Authorization: Bearer token'",
      "curl",
      "curl-request-converter",
    ],
    ["CSV", "name,age\nAda,36", "csv", "csv-viewer"],
    ["TSV", "name\tage\nAda\t36", "tsv", "tsv-viewer"],
    ["CIDR", "192.168.1.0/24", "ip-cidr", "ip-address-inspector"],
    ["YAML", "name: Ada\nactive: true", "yaml", "yaml-formatter"],
  ])("recognizes %s", (_label, input, kind, firstTool) => {
    const result = matched(input);
    expect(result.kind).toBe(kind);
    expect(result.tools[0]).toBe(firstTool);
  });

  it("prioritizes sensitive handling for secret-bearing structured content", () => {
    const json = matched('{"api_key":"secret","enabled":true}');
    expect(json).toMatchObject({
      kind: "json",
      sensitive: true,
      tools: ["secret-scanner", "json-formatter", "text-redactor"],
    });
    expect(matched("API_KEY=secret\nMODE=local").sensitive).toBe(true);
    expect(matched("https://example.com").sensitive).toBe(false);
  });

  it("returns stable empty, unknown, and resource-limit states", () => {
    expect(recommendToolsForContent("  \n")).toEqual({ status: "empty" });
    expect(
      recommendToolsForContent("ordinary prose without a known shape"),
    ).toEqual({ status: "unknown" });
    expect(
      recommendToolsForContent("界".repeat(maximumRecommendedContentBytes)),
    ).toEqual({
      status: "too-large",
      maximumBytes: maximumRecommendedContentBytes,
    });
  });

  it("only recommends registered tools and always offers a text-handoff target", () => {
    const samples = [
      '{"name":"Ada"}',
      "https://example.com",
      "name,age\nAda,36",
      "192.168.1.0/24",
      "name: Ada\nactive: true",
      "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----",
    ];
    for (const sample of samples) {
      const result = matched(sample);
      let handoffTargets = 0;
      for (const slug of result.tools) {
        const tool = getTool(slug);
        expect(tool, slug).toBeDefined();
        if (
          tool?.workspace.ports.some(
            (port) =>
              port.direction === "input" &&
              port.kind === "text" &&
              port.primary === true,
          )
        ) {
          handoffTargets += 1;
        }
      }
      expect(handoffTargets, result.kind).toBeGreaterThan(0);
    }
  });
});
