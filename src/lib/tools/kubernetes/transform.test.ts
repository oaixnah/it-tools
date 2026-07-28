import { describe, expect, it } from "vitest";

import {
  inspectKubernetesManifest,
  maximumKubernetesInputBytes,
  redactKubernetesInspection,
} from "./transform";

function inspect(source: string) {
  const result = inspectKubernetesManifest(source);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const metadata = (kind: string, name: string) =>
  [`apiVersion: v1`, `kind: ${kind}`, "metadata:", `  name: ${name}`].join(
    "\n",
  );

describe("inspectKubernetesManifest", () => {
  it("parses supported multi-document resources with stable structure and locations", () => {
    const result = inspect(
      [
        "apiVersion: apps/v1",
        "kind: Deployment",
        "metadata:",
        "  name: web",
        "spec:",
        "  template:",
        "    spec:",
        "      containers:",
        "        - name: web",
        "          image: nginx@sha256:abc",
        "---",
        metadata("Service", "web"),
        "spec:",
        "  selector:",
        "    app: web",
        "  ports:",
        "    - port: 80",
        "---",
        metadata("ConfigMap", "settings"),
        "data:",
        "  MODE: production",
        "---",
        metadata("Secret", "credentials"),
        "stringData:",
        "  TOKEN: private-value",
      ].join("\n"),
    );

    expect(result.documentCount).toBe(4);
    expect(result.resources.map((item) => item.category)).toEqual([
      "workload",
      "service",
      "config-map",
      "secret",
    ]);
    expect(result.resources[0]).toMatchObject({
      kind: "Deployment",
      name: "web",
      line: 1,
      containerCount: 1,
    });
    expect(result.containers[0]).toMatchObject({
      document: 1,
      resourceKind: "Deployment",
      role: "container",
      line: 9,
    });
    expect(result.report).toContain("Documents: 4");
    expect(result.report).toContain("Workloads: 1");
    expect(result.report).toContain("$[4].stringData.TOKEN=[REDACTED]");
  });

  it("supports common workload Pod-spec paths", () => {
    const documents = [
      [
        "apiVersion: v1",
        "kind: Pod",
        "metadata: { name: pod }",
        "spec:",
        "  containers: [{ name: app, image: app@sha256:abc }]",
      ],
      ...["Deployment", "StatefulSet", "DaemonSet", "ReplicaSet", "Job"].map(
        (kind) => [
          "apiVersion: apps/v1",
          `kind: ${kind}`,
          `metadata: { name: ${kind.toLowerCase()} }`,
          "spec:",
          "  template:",
          "    spec:",
          "      containers: [{ name: app, image: app@sha256:abc }]",
        ],
      ),
      [
        "apiVersion: batch/v1",
        "kind: CronJob",
        "metadata: { name: cron }",
        "spec:",
        "  jobTemplate:",
        "    spec:",
        "      template:",
        "        spec:",
        "          containers: [{ name: app, image: app@sha256:abc }]",
      ],
    ];
    const result = inspect(
      documents.map((lines) => lines.join("\n")).join("\n---\n"),
    );

    expect(result.resources).toHaveLength(7);
    expect(result.containers).toHaveLength(7);
    expect(result.diagnostics).toEqual([]);
  });

  it("reports general structure and duplicate identities without rejecting unknown fields", () => {
    const result = inspect(
      [
        "metadata: []",
        "futureField: true",
        "---",
        "apiVersion: example.io/v1",
        "kind: FutureResource",
        "metadata:",
        "  name: shared",
        "futureField: true",
        "---",
        "apiVersion: example.io/v1",
        "kind: FutureResource",
        "metadata:",
        "  name: shared",
      ].join("\n"),
    );
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "K8S_MISSING_API_VERSION",
      "K8S_MISSING_KIND",
      "K8S_METADATA_NOT_MAPPING",
      "K8S_DUPLICATE_RESOURCE",
    ]);
    expect(
      result.diagnostics.some((item) => item.code.includes("UNKNOWN")),
    ).toBe(false);
  });

  it("detects image, container, host, capability, root, and environment risks", () => {
    const result = inspect(
      [
        "apiVersion: v1",
        "kind: Pod",
        "metadata: { name: risky }",
        "spec:",
        "  hostNetwork: true",
        "  securityContext:",
        "    runAsUser: 0",
        "  volumes:",
        "    - name: host",
        "      hostPath: { path: /private/path }",
        "  containers:",
        "    - name: admin",
        "      image: admin:latest",
        "      securityContext:",
        "        privileged: true",
        "        allowPrivilegeEscalation: true",
        "        runAsUser: 0",
        "        capabilities:",
        "          add: [SYS_ADMIN]",
        "      env:",
        "        - name: API_TOKEN",
        "          value: private-value",
        "  initContainers:",
        "    - image: helper",
      ].join("\n"),
    );
    expect(new Set(result.diagnostics.map((item) => item.code))).toEqual(
      new Set([
        "K8S_HOST_NAMESPACE",
        "K8S_ROOT_USER",
        "K8S_HOST_PATH_VOLUME",
        "K8S_LATEST_IMAGE",
        "K8S_PRIVILEGED_CONTAINER",
        "K8S_PRIVILEGE_ESCALATION",
        "K8S_DANGEROUS_CAPABILITY",
        "K8S_SENSITIVE_ENV_VALUE",
        "K8S_CONTAINER_MISSING_NAME",
        "K8S_UNTAGGED_IMAGE",
      ]),
    );
    expect(
      result.diagnostics.find(
        (item) => item.code === "K8S_PRIVILEGED_CONTAINER",
      )?.location,
    ).toEqual({ line: 15, column: 21 });
  });

  it("reports missing Pod specs and malformed container collections", () => {
    expect(
      inspect(
        [
          "apiVersion: apps/v1",
          "kind: Deployment",
          "metadata: { name: missing }",
          "spec: {}",
        ].join("\n"),
      ).diagnostics[0]?.code,
    ).toBe("K8S_MISSING_POD_SPEC");

    const result = inspect(
      [
        "apiVersion: v1",
        "kind: Pod",
        "metadata: { name: invalid }",
        "spec:",
        "  containers: invalid",
        "  initContainers:",
        "    - invalid",
      ].join("\n"),
    );
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "K8S_MISSING_CONTAINERS",
      "K8S_CONTAINERS_NOT_SEQUENCE",
      "K8S_CONTAINER_NOT_MAPPING",
    ]);
  });

  it("checks Service structure and external exposure conservatively", () => {
    const exposed = inspect(
      [
        metadata("Service", "public"),
        "spec:",
        "  type: LoadBalancer",
        "  ports:",
        "    - port: 443",
      ].join("\n"),
    );
    expect(exposed.diagnostics.map((item) => item.code)).toEqual([
      "K8S_SERVICE_MISSING_SELECTOR",
      "K8S_SERVICE_EXTERNAL_EXPOSURE",
    ]);

    const invalid = inspect(`${metadata("Service", "invalid")}\nspec: []`);
    expect(invalid.diagnostics[0]?.code).toBe("K8S_SERVICE_SPEC_NOT_MAPPING");

    const selector = inspect(
      `${metadata("Service", "invalid")}\nspec:\n  selector: []\n  ports:\n    - targetPort: http`,
    );
    expect(selector.diagnostics.map((item) => item.code)).toEqual([
      "K8S_SERVICE_SELECTOR_NOT_MAPPING",
      "K8S_SERVICE_PORT_INVALID",
    ]);
  });

  it("checks ConfigMap and Secret data shapes and sensitive ConfigMap keys", () => {
    const result = inspect(
      [
        metadata("ConfigMap", "settings"),
        "data:",
        "  API_TOKEN: private-value",
        "---",
        metadata("Secret", "secret"),
        "data: []",
      ].join("\n"),
    );
    expect(result.diagnostics.map((item) => item.code)).toEqual([
      "K8S_SENSITIVE_CONFIG_MAP_KEY",
      "K8S_CONFIG_DATA_NOT_MAPPING",
    ]);
  });

  it("allows comments, separators, and bounded aliases", () => {
    const result = inspect(
      [
        "# leading comment",
        "---",
        "apiVersion: v1",
        "kind: ConfigMap",
        "metadata: &metadata",
        "  name: settings",
        "data:",
        "  MODE: production",
        "---",
        "# intentionally empty",
      ].join("\n"),
    );
    expect(result.documentCount).toBe(1);

    const aliases = Array.from(
      { length: 60 },
      (_, index) => `  KEY_${index}: *value`,
    ).join("\n");
    const limited = inspectKubernetesManifest(
      `apiVersion: v1\nkind: ConfigMap\nmetadata: { name: test }\ndata:\n  template: &value [one, two]\n${aliases}`,
    );
    expect(limited).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Kubernetes aliases exceed the safe expansion limit.",
      },
    });
  });

  it("rejects empty, non-text, NUL, oversized, malformed, duplicate-key, and non-map input", () => {
    expect(inspectKubernetesManifest("").ok).toBe(false);
    expect(inspectKubernetesManifest({}).ok).toBe(false);
    expect(inspectKubernetesManifest("kind: Pod\0").ok).toBe(false);
    expect(
      inspectKubernetesManifest("x".repeat(maximumKubernetesInputBytes + 1)).ok,
    ).toBe(false);

    for (const source of [
      "# comments only",
      "kind: [",
      "kind: Pod\nkind: Service",
      "- apiVersion: v1",
      `${metadata("ConfigMap", "one")}\n---\n- invalid`,
    ]) {
      const result = inspectKubernetesManifest(source);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("INVALID_INPUT");
    }
  });

  it("removes every scalar value from redacted output and reports", () => {
    const result = inspect(
      [
        "apiVersion: v1",
        "kind: Secret",
        "metadata:",
        "  name: private-name",
        "stringData:",
        "  API_TOKEN: private-secret",
        "---",
        "apiVersion: v1",
        "kind: Pod",
        "metadata: { name: private-pod }",
        "spec:",
        "  containers:",
        "    - name: private-container",
        "      image: private.registry/app:private-tag",
      ].join("\n"),
    );
    const redacted = redactKubernetesInspection(result);
    const serialized = JSON.stringify(redacted);

    for (const value of [
      "private-secret",
      "private.registry/app:private-tag",
      "private-container",
    ]) {
      expect(result.report).not.toContain(value);
      expect(serialized).not.toContain(value);
    }
    expect(redacted.fields.every((field) => !("value" in field))).toBe(true);
  });
});
