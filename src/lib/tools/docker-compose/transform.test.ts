import { describe, expect, it } from "vitest";

import {
  inspectDockerCompose,
  maximumDockerComposeInputBytes,
  redactDockerComposeInspection,
} from "./transform";

function inspect(source: string) {
  const result = inspectDockerCompose(source);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("inspectDockerCompose", () => {
  it("parses multi-service structure, resources, references, and stable locations", () => {
    const result = inspect(
      [
        "services:",
        "  web:",
        "    image: nginx:1.27",
        "    depends_on:",
        "      - db",
        "    networks: [frontend]",
        "    volumes:",
        "      - data:/srv/data",
        "    secrets: [api-token]",
        "    configs: [web-config]",
        "  db:",
        "    image: postgres@sha256:abc",
        "networks:",
        "  frontend:",
        "volumes:",
        "  data:",
        "secrets:",
        "  api-token:",
        "    environment: API_TOKEN",
        "configs:",
        "  web-config:",
        "    file: ./web.conf",
      ].join("\n"),
    );

    expect(result.services).toEqual([
      expect.objectContaining({
        name: "web",
        line: 2,
        dependencyCount: 1,
        networkCount: 1,
        volumeCount: 1,
      }),
      expect.objectContaining({ name: "db", line: 11 }),
    ]);
    expect(result.resources).toEqual(
      expect.arrayContaining([
        { kind: "network", name: "frontend", line: 14 },
        { kind: "volume", name: "data", line: 16 },
        { kind: "secret", name: "api-token", line: 18 },
        { kind: "config", name: "web-config", line: 21 },
      ]),
    );
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "COMPOSE_UNPINNED_IMAGE",
      "COMPOSE_EXTERNAL_CONTEXT_UNRESOLVED",
    ]);
    expect(result.report).toContain("Services: 2");
    expect(result.report).toContain("$.services.web.image=[REDACTED]");
  });

  it("supports anchors and merge keys with a bounded alias expansion", () => {
    const result = inspect(
      [
        "x-defaults: &defaults",
        "  image: alpine:3.21",
        "services:",
        "  worker:",
        "    <<: *defaults",
        "    command: echo ready",
      ].join("\n"),
    );

    expect(result.services).toHaveLength(1);
    expect(result.diagnostics.map((item) => item.code)).toContain(
      "COMPOSE_UNPINNED_IMAGE",
    );
    expect(result.diagnostics.map((item) => item.code)).not.toContain(
      "COMPOSE_SERVICE_MISSING_SOURCE",
    );

    const aliases = Array.from(
      { length: 60 },
      (_, index) => `      KEY_${index}: *defaults`,
    ).join("\n");
    const limited = inspectDockerCompose(
      `x-defaults: &defaults [one, two]\nservices:\n  worker:\n    image: alpine\n    environment:\n${aliases}`,
    );
    expect(limited).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Docker Compose aliases exceed the safe expansion limit.",
      },
    });
  });

  it("reports structural and undefined-reference errors without rejecting future fields", () => {
    const result = inspect(
      [
        "future_top_level: true",
        "x-template:",
        "  future_service_field: true",
        "services:",
        "  web:",
        "    image: nginx",
        "    future_service_field: enabled",
        "    depends_on: [missing]",
        "    networks: [private]",
        "    volumes: [cache:/cache]",
        "    secrets: [token]",
        "    configs: [settings]",
      ].join("\n"),
    );

    expect(result.diagnostics.map((item) => item.code)).toEqual(
      expect.arrayContaining([
        "COMPOSE_UNTAGGED_IMAGE",
        "COMPOSE_UNKNOWN_DEPENDENCY",
        "COMPOSE_UNKNOWN_NETWORK",
        "COMPOSE_UNKNOWN_VOLUME",
        "COMPOSE_UNKNOWN_SECRET",
        "COMPOSE_UNKNOWN_CONFIG",
      ]),
    );
    expect(
      result.diagnostics.some((item) => item.code.includes("UNKNOWN_FIELD")),
    ).toBe(false);
  });

  it("detects high-confidence security, networking, environment, and port risks", () => {
    const result = inspect(
      [
        'version: "3.9"',
        "services:",
        "  admin:",
        "    image: admin:latest",
        "    privileged: true",
        "    network_mode: host",
        "    pid: host",
        "    ports:",
        "      - 8080:80",
        "      - 80",
        "    volumes:",
        "      - /var/run/docker.sock:/var/run/docker.sock",
        "    environment:",
        "      API_TOKEN: private-value",
        "      ENABLED: true",
      ].join("\n"),
    );

    expect(new Set(result.diagnostics.map((item) => item.code))).toEqual(
      new Set([
        "COMPOSE_VERSION_OBSOLETE",
        "COMPOSE_LATEST_IMAGE",
        "COMPOSE_PRIVILEGED_SERVICE",
        "COMPOSE_HOST_NAMESPACE",
        "COMPOSE_HOST_NETWORK_PORTS",
        "COMPOSE_DOCKER_SOCKET_MOUNT",
        "COMPOSE_SENSITIVE_ENVIRONMENT",
        "COMPOSE_NON_STRING_ENVIRONMENT_VALUE",
        "COMPOSE_UNQUOTED_PORT",
        "COMPOSE_PUBLIC_PORT_BINDING",
        "COMPOSE_EXTERNAL_CONTEXT_UNRESOLVED",
      ]),
    );
    expect(
      result.diagnostics.find(
        (item) => item.code === "COMPOSE_HOST_NETWORK_PORTS",
      )?.location,
    ).toEqual({ line: 9, column: 7 });
  });

  it("identifies missing sources, dynamic images, and unresolved external context conservatively", () => {
    const result = inspect(
      [
        "include: ./shared.compose.yaml",
        "services:",
        "  inherited:",
        "    extends:",
        "      file: ./base.yaml",
        "      service: base",
        "  dynamic:",
        "    image: ${IMAGE_NAME}",
        "    env_file: .env",
        "  missing:",
        "    command: true",
      ].join("\n"),
    );

    expect(result.diagnostics.map((item) => item.code)).toEqual(
      expect.arrayContaining([
        "COMPOSE_DYNAMIC_IMAGE",
        "COMPOSE_SERVICE_MISSING_SOURCE",
        "COMPOSE_EXTERNAL_CONTEXT_UNRESOLVED",
      ]),
    );
    expect(
      result.diagnostics.filter(
        (item) => item.code === "COMPOSE_EXTERNAL_CONTEXT_UNRESOLVED",
      ),
    ).toHaveLength(1);
  });

  it("does not treat default networks, bind mounts, or defined external resources as missing", () => {
    const result = inspect(
      [
        "services:",
        "  web:",
        "    image: nginx@sha256:abc",
        "    networks: [default, edge]",
        "    volumes:",
        "      - ./src:/srv/src",
        "      - type: bind",
        "        source: /tmp/input",
        "        target: /input",
        "    secrets:",
        "      - source: token",
        "networks:",
        "  edge:",
        "    external: true",
        "secrets:",
        "  token:",
        "    external: true",
      ].join("\n"),
    );

    expect(
      result.diagnostics
        .map((item) => item.code)
        .filter((code) => code.startsWith("COMPOSE_UNKNOWN_")),
    ).toEqual([]);
    expect(result.diagnostics.map((item) => item.code)).toContain(
      "COMPOSE_EXTERNAL_CONTEXT_UNRESOLVED",
    );
  });

  it("rejects empty, non-text, NUL, oversized, malformed, duplicate-key, multi-document, and non-map input", () => {
    expect(inspectDockerCompose("").ok).toBe(false);
    expect(inspectDockerCompose({}).ok).toBe(false);
    expect(inspectDockerCompose("services:\0").ok).toBe(false);
    expect(
      inspectDockerCompose("x".repeat(maximumDockerComposeInputBytes + 1)).ok,
    ).toBe(false);

    for (const source of [
      "services: [",
      "services:\n  web:\n    image: one\n    image: two",
      "services: {}\n---\nservices: {}",
      "- services",
    ]) {
      const result = inspectDockerCompose(source);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("INVALID_INPUT");
    }
  });

  it("returns diagnostics for missing, incorrectly typed, empty, and invalid services", () => {
    expect(inspect("networks:\n  edge:").diagnostics[0]?.code).toBe(
      "COMPOSE_MISSING_SERVICES",
    );
    expect(inspect("services: []").diagnostics[0]?.code).toBe(
      "COMPOSE_SERVICES_NOT_MAPPING",
    );
    expect(inspect("services: {}").diagnostics[0]?.code).toBe(
      "COMPOSE_EMPTY_SERVICES",
    );
    expect(inspect("services:\n  web: nope").diagnostics[0]?.code).toBe(
      "COMPOSE_SERVICE_NOT_MAPPING",
    );
  });

  it("validates top-level resource section and entry shapes", () => {
    const section = inspect(
      "services:\n  web:\n    image: nginx@sha256:abc\nnetworks: []",
    );
    expect(section.diagnostics.map((item) => item.code)).toContain(
      "COMPOSE_RESOURCE_SECTION_NOT_MAPPING",
    );

    const entry = inspect(
      "services:\n  web:\n    image: nginx@sha256:abc\nvolumes:\n  data: invalid",
    );
    expect(entry.diagnostics.map((item) => item.code)).toContain(
      "COMPOSE_RESOURCE_NOT_MAPPING",
    );
  });

  it("removes every scalar value from redacted output and reports", () => {
    const result = inspect(
      [
        "services:",
        "  private-service:",
        "    image: private.registry/app:private-tag",
        "    ports: ['127.0.0.1:49123:8080']",
        "    volumes: ['./private/path:/data']",
        "    environment:",
        "      API_TOKEN: private-secret",
      ].join("\n"),
    );
    const redacted = redactDockerComposeInspection(result);
    const serialized = JSON.stringify(redacted);

    for (const value of [
      "private.registry/app:private-tag",
      "127.0.0.1:49123:8080",
      "./private/path:/data",
      "private-secret",
    ]) {
      expect(result.report).not.toContain(value);
      expect(serialized).not.toContain(value);
    }
    expect(redacted.fields.every((field) => !("value" in field))).toBe(true);
    expect(result.report).toBe(redactDockerComposeInspection(result).report);
  });
});
