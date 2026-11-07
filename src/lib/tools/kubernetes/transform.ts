import {
  isAlias,
  isMap,
  isScalar,
  isSeq,
  LineCounter,
  parseAllDocuments,
  type Document,
  type Node,
  type Pair,
  type YAMLMap,
} from "yaml";

import {
  buildRedactedConfigReport,
  summarizeConfigDiagnostics,
} from "@/lib/tools/config-diagnostics/report";
import { maximumConfigInputBytes } from "@/lib/tools/config-diagnostics/file";
import type { ConfigDiagnostic } from "@/lib/tools/config-diagnostics/types";
import type { ToolExecutionResult } from "@/lib/tools/types";

import type {
  KubernetesContainer,
  KubernetesField,
  KubernetesInspection,
  KubernetesResource,
  KubernetesResourceCategory,
  RedactedKubernetesInspection,
} from "./types";

export const maximumKubernetesInputBytes = maximumConfigInputBytes;

const workloadKinds = new Set([
  "Pod",
  "Deployment",
  "StatefulSet",
  "DaemonSet",
  "ReplicaSet",
  "Job",
  "CronJob",
]);
const sensitiveNamePattern =
  /(?:^|[_.-])(?:SECRET|TOKEN|PASSWORD|PASSWD|PWD|PRIVATE_KEY|API_KEY|ACCESS_KEY|CLIENT_SECRET|AUTHORIZATION|CREDENTIALS?|COOKIE|SESSION|DATABASE_URL|DB_URL)(?:$|[_.-])/iu;
const templatePattern = /(?:\{\{|\$\{|\$\()/u;
const dangerousCapabilities = new Set([
  "ALL",
  "SYS_ADMIN",
  "NET_ADMIN",
  "SYS_PTRACE",
  "SYS_MODULE",
  "DAC_READ_SEARCH",
]);

type KubernetesObject = Record<string, unknown>;
type ParsedMap = YAMLMap<Node, Node | null>;

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
  location?: { line: number; column: number },
): ToolExecutionResult<KubernetesInspection> {
  return {
    ok: false,
    error: {
      code,
      message,
      path: "source",
      ...(location ? { location } : {}),
    },
  };
}

function diagnostic(
  code: string,
  severity: ConfigDiagnostic["severity"],
  message: string,
  location: { line: number; column: number } | undefined,
  path?: string,
): ConfigDiagnostic {
  return {
    code,
    severity,
    message,
    ...(location ? { location } : {}),
    ...(path ? { path } : {}),
  };
}

function isObject(value: unknown): value is KubernetesObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function scalarKey(node: unknown) {
  return isScalar(node) && typeof node.value === "string"
    ? node.value
    : String(node ?? "");
}

function findPair(map: ParsedMap | null, key: string) {
  return (map?.items.find((item) => scalarKey(item.key) === key) ??
    null) as Pair<Node, Node> | null;
}

function childMap(map: ParsedMap | null, key: string) {
  const pair = findPair(map, key);
  return pair && isMap(pair.value) ? (pair.value as ParsedMap) : null;
}

function nodeLocation(
  node: { range?: readonly number[] | null } | null | undefined,
  lines: LineCounter,
) {
  const offset = node?.range?.[0];
  if (typeof offset !== "number") return undefined;
  const position = lines.linePos(offset);
  return { line: position.line, column: position.col };
}

function pathSegment(value: string) {
  return /^[A-Za-z_][A-Za-z0-9_-]*$/u.test(value)
    ? value
    : JSON.stringify(value);
}

function stringifyScalar(value: unknown) {
  if (value === null) return "null";
  if (value instanceof Date) return value.toISOString();
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
  ) {
    return String(value);
  }
  return "";
}

function collectFields(
  node: Node | null | undefined,
  lines: LineCounter,
  path: string,
  output: KubernetesField[],
  inheritedSensitive = false,
) {
  if (!node || isAlias(node)) return;
  if (isScalar(node)) {
    const location = nodeLocation(node, lines) ?? { line: 1, column: 1 };
    const label = path.slice(path.lastIndexOf(".") + 1);
    output.push({
      path,
      label,
      value: stringifyScalar(node.value),
      line: location.line,
      column: location.column,
      sensitive: inheritedSensitive || sensitiveNamePattern.test(label),
    });
    return;
  }
  if (isSeq(node)) {
    node.items.forEach((item, index) => {
      if (item) {
        collectFields(
          item as Node,
          lines,
          `${path}.${index}`,
          output,
          inheritedSensitive,
        );
      }
    });
    return;
  }
  if (!isMap(node)) return;
  for (const pair of node.items) {
    const key = scalarKey(pair.key);
    if (key === "Symbol(<<)") continue;
    const nextPath = `${path}.${pathSegment(key)}`;
    collectFields(
      pair.value as Node | null,
      lines,
      nextPath,
      output,
      inheritedSensitive ||
        key === "data" ||
        key === "stringData" ||
        key === "env" ||
        sensitiveNamePattern.test(key),
    );
  }
}

function categoryFor(kind: string): KubernetesResourceCategory {
  if (workloadKinds.has(kind)) return "workload";
  if (kind === "Service") return "service";
  if (kind === "ConfigMap") return "config-map";
  if (kind === "Secret") return "secret";
  return "other";
}

function podSpec(value: KubernetesObject) {
  if (value.kind === "Pod") return isObject(value.spec) ? value.spec : null;
  if (!isObject(value.spec)) return null;
  if (value.kind === "CronJob") {
    const jobTemplate = value.spec.jobTemplate;
    if (!isObject(jobTemplate) || !isObject(jobTemplate.spec)) return null;
    const template = jobTemplate.spec.template;
    return isObject(template) && isObject(template.spec) ? template.spec : null;
  }
  const template = value.spec.template;
  return isObject(template) && isObject(template.spec) ? template.spec : null;
}

function podSpecMap(rootMap: ParsedMap, kind: string) {
  const spec = childMap(rootMap, "spec");
  if (kind === "Pod") return spec;
  if (kind === "CronJob") {
    return childMap(
      childMap(childMap(childMap(spec, "jobTemplate"), "spec"), "template"),
      "spec",
    );
  }
  return childMap(childMap(spec, "template"), "spec");
}

function imageDiagnostic(
  image: string,
  location: { line: number; column: number } | undefined,
  path: string,
) {
  if (templatePattern.test(image)) {
    return diagnostic(
      "K8S_DYNAMIC_IMAGE",
      "info",
      "The image reference contains a template expression and cannot be verified statically.",
      location,
      path,
    );
  }
  if (image.includes("@")) return null;
  const leaf = image.slice(image.lastIndexOf("/") + 1);
  if (!leaf.includes(":")) {
    return diagnostic(
      "K8S_UNTAGGED_IMAGE",
      "warning",
      "The image has no explicit tag or digest.",
      location,
      path,
    );
  }
  if (leaf.slice(leaf.lastIndexOf(":") + 1).toLowerCase() === "latest") {
    return diagnostic(
      "K8S_LATEST_IMAGE",
      "warning",
      "The image uses the mutable latest tag.",
      location,
      path,
    );
  }
  return diagnostic(
    "K8S_UNPINNED_IMAGE",
    "info",
    "The tagged image is not pinned by digest.",
    location,
    path,
  );
}

function inspectContainers(
  document: number,
  kind: string,
  spec: KubernetesObject,
  specMap: ParsedMap | null,
  lines: LineCounter,
  diagnostics: ConfigDiagnostic[],
) {
  const containers: KubernetesContainer[] = [];
  const groups = [
    ["containers", "container"],
    ["initContainers", "init-container"],
    ["ephemeralContainers", "ephemeral-container"],
  ] as const;

  const main = spec.containers;
  if (!Array.isArray(main) || main.length === 0) {
    diagnostics.push(
      diagnostic(
        "K8S_MISSING_CONTAINERS",
        "error",
        "The Pod specification requires at least one container.",
        nodeLocation(findPair(specMap, "containers")?.value ?? specMap, lines),
        `documents.${document}.podSpec.containers`,
      ),
    );
  }

  for (const [key, role] of groups) {
    const entries = spec[key];
    if (entries === undefined) continue;
    const pair = findPair(specMap, key);
    if (!Array.isArray(entries) || !pair || !isSeq(pair.value)) {
      diagnostics.push(
        diagnostic(
          "K8S_CONTAINERS_NOT_SEQUENCE",
          "error",
          "Container collections must be sequences.",
          nodeLocation(pair?.value, lines),
          `documents.${document}.podSpec.${key}`,
        ),
      );
      continue;
    }
    const sequence = pair.value;
    entries.forEach((entry, index) => {
      const node = sequence.items[index] as Node | null | undefined;
      const map = node && isMap(node) ? (node as ParsedMap) : null;
      const basePath = `documents.${document}.podSpec.${key}.${index}`;
      containers.push({
        document,
        resourceKind: kind,
        role,
        index,
        line: nodeLocation(node, lines)?.line ?? 1,
      });
      if (!isObject(entry)) {
        diagnostics.push(
          diagnostic(
            "K8S_CONTAINER_NOT_MAPPING",
            "error",
            "Container entries must be mappings.",
            nodeLocation(node, lines),
            basePath,
          ),
        );
        return;
      }
      if (typeof entry.name !== "string" || entry.name.trim() === "") {
        diagnostics.push(
          diagnostic(
            "K8S_CONTAINER_MISSING_NAME",
            "error",
            "Each container requires a non-empty name.",
            nodeLocation(findPair(map, "name")?.value ?? node, lines),
            `${basePath}.name`,
          ),
        );
      }
      if (typeof entry.image !== "string" || entry.image.trim() === "") {
        diagnostics.push(
          diagnostic(
            "K8S_CONTAINER_MISSING_IMAGE",
            "error",
            "Each container requires a non-empty image reference.",
            nodeLocation(findPair(map, "image")?.value ?? node, lines),
            `${basePath}.image`,
          ),
        );
      } else {
        const image = imageDiagnostic(
          entry.image,
          nodeLocation(findPair(map, "image")?.value, lines),
          `${basePath}.image`,
        );
        if (image) diagnostics.push(image);
      }

      const security = entry.securityContext;
      const securityMap = childMap(map, "securityContext");
      if (isObject(security)) {
        const checks = [
          [
            security.privileged === true,
            "K8S_PRIVILEGED_CONTAINER",
            "error",
            "The container requests privileged access.",
            "privileged",
          ],
          [
            security.allowPrivilegeEscalation === true,
            "K8S_PRIVILEGE_ESCALATION",
            "warning",
            "The container explicitly allows privilege escalation.",
            "allowPrivilegeEscalation",
          ],
          [
            security.runAsUser === 0,
            "K8S_ROOT_USER",
            "warning",
            "The container explicitly runs as user 0.",
            "runAsUser",
          ],
        ] as const;
        for (const [matches, code, severity, message, field] of checks) {
          if (matches) {
            diagnostics.push(
              diagnostic(
                code,
                severity,
                message,
                nodeLocation(findPair(securityMap, field)?.value, lines),
                `${basePath}.securityContext.${field}`,
              ),
            );
          }
        }
        if (
          isObject(security.capabilities) &&
          Array.isArray(security.capabilities.add) &&
          security.capabilities.add.some(
            (capability) =>
              typeof capability === "string" &&
              dangerousCapabilities.has(capability.toUpperCase()),
          )
        ) {
          diagnostics.push(
            diagnostic(
              "K8S_DANGEROUS_CAPABILITY",
              "warning",
              "The container adds a high-impact Linux capability.",
              nodeLocation(
                findPair(childMap(securityMap, "capabilities"), "add")?.value,
                lines,
              ),
              `${basePath}.securityContext.capabilities.add`,
            ),
          );
        }
      }

      if (Array.isArray(entry.env)) {
        entry.env.forEach((variable, envIndex) => {
          if (
            isObject(variable) &&
            typeof variable.name === "string" &&
            sensitiveNamePattern.test(variable.name) &&
            variable.value !== undefined
          ) {
            diagnostics.push(
              diagnostic(
                "K8S_SENSITIVE_ENV_VALUE",
                "warning",
                "A possibly sensitive environment variable is assigned directly.",
                nodeLocation(findPair(map, "env")?.value, lines),
                `${basePath}.env.${envIndex}.value`,
              ),
            );
          }
        });
      }
    });
  }
  return containers;
}

function inspectPodSpec(
  document: number,
  kind: string,
  root: KubernetesObject,
  rootMap: ParsedMap,
  lines: LineCounter,
  diagnostics: ConfigDiagnostic[],
) {
  const spec = podSpec(root);
  const specMap = podSpecMap(rootMap, kind);
  if (!spec) {
    diagnostics.push(
      diagnostic(
        "K8S_MISSING_POD_SPEC",
        "error",
        "The workload requires a Pod specification.",
        nodeLocation(findPair(rootMap, "spec")?.value ?? rootMap, lines),
        `documents.${document}.podSpec`,
      ),
    );
    return [];
  }
  for (const key of ["hostNetwork", "hostPID", "hostIPC"] as const) {
    if (spec[key] === true) {
      diagnostics.push(
        diagnostic(
          "K8S_HOST_NAMESPACE",
          "warning",
          "The Pod shares a host namespace.",
          nodeLocation(findPair(specMap, key)?.value, lines),
          `documents.${document}.podSpec.${key}`,
        ),
      );
    }
  }
  if (isObject(spec.securityContext) && spec.securityContext.runAsUser === 0) {
    diagnostics.push(
      diagnostic(
        "K8S_ROOT_USER",
        "warning",
        "The Pod explicitly runs as user 0.",
        nodeLocation(
          findPair(childMap(specMap, "securityContext"), "runAsUser")?.value,
          lines,
        ),
        `documents.${document}.podSpec.securityContext.runAsUser`,
      ),
    );
  }
  if (Array.isArray(spec.volumes)) {
    spec.volumes.forEach((volume, index) => {
      if (isObject(volume) && volume.hostPath !== undefined) {
        diagnostics.push(
          diagnostic(
            "K8S_HOST_PATH_VOLUME",
            "warning",
            "The Pod mounts a path from the host filesystem.",
            nodeLocation(findPair(specMap, "volumes")?.value, lines),
            `documents.${document}.podSpec.volumes.${index}.hostPath`,
          ),
        );
      }
    });
  }
  return inspectContainers(document, kind, spec, specMap, lines, diagnostics);
}

function inspectService(
  document: number,
  root: KubernetesObject,
  rootMap: ParsedMap,
  lines: LineCounter,
  diagnostics: ConfigDiagnostic[],
) {
  const specPair = findPair(rootMap, "spec");
  if (!isObject(root.spec)) {
    diagnostics.push(
      diagnostic(
        "K8S_SERVICE_SPEC_NOT_MAPPING",
        "error",
        "A Service requires a spec mapping.",
        nodeLocation(specPair?.value, lines),
        `documents.${document}.spec`,
      ),
    );
    return;
  }
  const specMap = childMap(rootMap, "spec");
  if (root.spec.type !== "ExternalName") {
    if (root.spec.selector === undefined) {
      diagnostics.push(
        diagnostic(
          "K8S_SERVICE_MISSING_SELECTOR",
          "info",
          "The Service has no selector; endpoints must be managed separately.",
          nodeLocation(specPair?.value, lines),
          `documents.${document}.spec.selector`,
        ),
      );
    } else if (!isObject(root.spec.selector)) {
      diagnostics.push(
        diagnostic(
          "K8S_SERVICE_SELECTOR_NOT_MAPPING",
          "error",
          "A Service selector must be a mapping.",
          nodeLocation(findPair(specMap, "selector")?.value, lines),
          `documents.${document}.spec.selector`,
        ),
      );
    }
    if (!Array.isArray(root.spec.ports) || root.spec.ports.length === 0) {
      diagnostics.push(
        diagnostic(
          "K8S_SERVICE_MISSING_PORTS",
          "error",
          "A Service requires at least one port.",
          nodeLocation(
            findPair(specMap, "ports")?.value ?? specPair?.value,
            lines,
          ),
          `documents.${document}.spec.ports`,
        ),
      );
    } else {
      const portsPair = findPair(specMap, "ports");
      root.spec.ports.forEach((port, index) => {
        if (!isObject(port) || typeof port.port !== "number") {
          diagnostics.push(
            diagnostic(
              "K8S_SERVICE_PORT_INVALID",
              "error",
              "Each Service port requires a numeric port field.",
              nodeLocation(
                portsPair && isSeq(portsPair.value)
                  ? (portsPair.value.items[index] as Node | null)
                  : portsPair?.value,
                lines,
              ),
              `documents.${document}.spec.ports.${index}`,
            ),
          );
        }
      });
    }
  }
  if (root.spec.type === "NodePort" || root.spec.type === "LoadBalancer") {
    diagnostics.push(
      diagnostic(
        "K8S_SERVICE_EXTERNAL_EXPOSURE",
        "warning",
        "The Service type can expose workloads outside the cluster.",
        nodeLocation(findPair(specMap, "type")?.value, lines),
        `documents.${document}.spec.type`,
      ),
    );
  }
}

function inspectConfigData(
  document: number,
  kind: string,
  root: KubernetesObject,
  rootMap: ParsedMap,
  lines: LineCounter,
  diagnostics: ConfigDiagnostic[],
) {
  const keys =
    kind === "ConfigMap" ? ["data", "binaryData"] : ["data", "stringData"];
  for (const key of keys) {
    if (root[key] === undefined) continue;
    const pair = findPair(rootMap, key);
    if (!isObject(root[key])) {
      diagnostics.push(
        diagnostic(
          "K8S_CONFIG_DATA_NOT_MAPPING",
          "error",
          "Configuration data fields must be mappings.",
          nodeLocation(pair?.value, lines),
          `documents.${document}.${key}`,
        ),
      );
      continue;
    }
    if (
      kind === "ConfigMap" &&
      Object.keys(root[key]).some((name) => sensitiveNamePattern.test(name))
    ) {
      diagnostics.push(
        diagnostic(
          "K8S_SENSITIVE_CONFIG_MAP_KEY",
          "warning",
          "The ConfigMap contains a possibly sensitive key; consider a Secret.",
          nodeLocation(pair?.value, lines),
          `documents.${document}.${key}`,
        ),
      );
    }
  }
}

function buildInspection(
  documentCount: number,
  resources: KubernetesResource[],
  containers: KubernetesContainer[],
  fields: KubernetesField[],
  diagnostics: ConfigDiagnostic[],
): KubernetesInspection {
  const summary = summarizeConfigDiagnostics(diagnostics);
  const counts = {
    workloads: resources.filter((item) => item.category === "workload").length,
    services: resources.filter((item) => item.category === "service").length,
    configMaps: resources.filter((item) => item.category === "config-map")
      .length,
    secrets: resources.filter((item) => item.category === "secret").length,
  };
  const baseReport = buildRedactedConfigReport({
    title: "Kubernetes Manifest Analysis",
    itemLabel: "Fields",
    items: fields.map((field) => ({
      label: field.path,
      line: field.line,
      annotations: field.sensitive ? ["possibly sensitive"] : [],
    })),
    diagnostics,
    summary,
  });
  const report = baseReport.replace(
    "\n\nSummary:",
    [
      "",
      "",
      "Structure:",
      `Documents: ${documentCount}`,
      `Resources: ${resources.length}`,
      `Workloads: ${counts.workloads}`,
      `Services: ${counts.services}`,
      `ConfigMaps: ${counts.configMaps}`,
      `Secrets: ${counts.secrets}`,
      `Containers: ${containers.length}`,
      "",
      "Summary:",
    ].join("\n"),
  );
  return {
    documentCount,
    resources,
    containers,
    fields,
    diagnostics,
    summary,
    report,
  };
}

export function redactKubernetesInspection(
  inspection: KubernetesInspection,
): RedactedKubernetesInspection {
  return {
    documentCount: inspection.documentCount,
    resources: inspection.resources.map(
      ({
        apiVersion: _apiVersion,
        kind: _kind,
        name: _name,
        namespace: _namespace,
        ...resource
      }) => resource,
    ),
    containers: inspection.containers.map(
      ({ resourceKind: _resourceKind, ...container }) => container,
    ),
    fields: inspection.fields.map(({ value: _value, ...field }) => field),
    diagnostics: inspection.diagnostics.map((item) => ({
      ...item,
      ...(item.location ? { location: { ...item.location } } : {}),
    })),
    summary: { ...inspection.summary },
    report: inspection.report,
  };
}

export function inspectKubernetesManifest(
  input: unknown,
): ToolExecutionResult<KubernetesInspection> {
  if (typeof input !== "string") {
    return failure("INVALID_INPUT", "Kubernetes manifest input must be text.");
  }
  if (input.trim() === "") {
    return failure("EMPTY_INPUT", "Enter Kubernetes YAML to analyze.");
  }
  if (
    new TextEncoder().encode(input).byteLength > maximumKubernetesInputBytes
  ) {
    return failure(
      "LIMIT_EXCEEDED",
      `Kubernetes input cannot exceed ${maximumKubernetesInputBytes} bytes.`,
    );
  }
  if (input.includes("\0")) {
    return failure(
      "INVALID_INPUT",
      "Kubernetes manifest input cannot contain NUL bytes.",
    );
  }

  const source = input.replace(/\r\n?/gu, "\n");
  const lines = new LineCounter();
  const documents = parseAllDocuments(source, {
    lineCounter: lines,
    merge: true,
    prettyErrors: false,
    uniqueKeys: true,
    version: "1.2",
  });
  const parseError = documents.flatMap((document) => document.errors)[0];
  if (parseError) {
    const position = lines.linePos(parseError.pos[0]);
    return failure("INVALID_INPUT", "Kubernetes input is not valid YAML.", {
      line: position.line,
      column: position.col,
    });
  }

  const nonEmpty = documents.filter(
    (document) =>
      document.contents !== null &&
      !(isScalar(document.contents) && document.contents.value === null),
  );
  if (nonEmpty.length === 0) {
    return failure(
      "INVALID_INPUT",
      "Kubernetes input must contain at least one resource document.",
    );
  }

  const resources: KubernetesResource[] = [];
  const containers: KubernetesContainer[] = [];
  const fields: KubernetesField[] = [];
  const diagnostics: ConfigDiagnostic[] = [];
  const identities = new Set<string>();

  for (const [index, document] of nonEmpty.entries()) {
    const documentNumber = index + 1;
    if (!isMap(document.contents)) {
      return failure(
        "INVALID_INPUT",
        "Each Kubernetes resource document must be a YAML mapping.",
        nodeLocation(document.contents, lines),
      );
    }
    let root: unknown;
    try {
      root = (document as Document<Node, true>).toJS({ maxAliasCount: 50 });
    } catch {
      return failure(
        "INVALID_INPUT",
        "Kubernetes aliases exceed the safe expansion limit.",
        nodeLocation(document.contents, lines),
      );
    }
    if (!isObject(root)) {
      return failure(
        "INVALID_INPUT",
        "Each Kubernetes resource document must be a YAML mapping.",
        nodeLocation(document.contents, lines),
      );
    }
    const rootMap = document.contents as ParsedMap;
    collectFields(rootMap, lines, `$[${documentNumber}]`, fields);
    const apiVersion =
      typeof root.apiVersion === "string" ? root.apiVersion.trim() : "";
    const kind = typeof root.kind === "string" ? root.kind.trim() : "";
    const metadata = isObject(root.metadata) ? root.metadata : null;
    const name =
      metadata && typeof metadata.name === "string" ? metadata.name.trim() : "";
    const namespace =
      metadata && typeof metadata.namespace === "string"
        ? metadata.namespace.trim()
        : "default";
    const general = [
      [
        !apiVersion,
        "K8S_MISSING_API_VERSION",
        "A resource requires a non-empty apiVersion string.",
        findPair(rootMap, "apiVersion")?.value ?? rootMap,
        "apiVersion",
      ],
      [
        !kind,
        "K8S_MISSING_KIND",
        "A resource requires a non-empty kind string.",
        findPair(rootMap, "kind")?.value ?? rootMap,
        "kind",
      ],
      [
        !metadata,
        "K8S_METADATA_NOT_MAPPING",
        "A resource requires a metadata mapping.",
        findPair(rootMap, "metadata")?.value ?? rootMap,
        "metadata",
      ],
      [
        Boolean(metadata) && !name,
        "K8S_MISSING_METADATA_NAME",
        "Resource metadata requires a non-empty name string.",
        findPair(childMap(rootMap, "metadata"), "name")?.value ??
          findPair(rootMap, "metadata")?.value,
        "metadata.name",
      ],
    ] as const;
    for (const [matches, code, message, node, path] of general) {
      if (matches) {
        diagnostics.push(
          diagnostic(
            code,
            "error",
            message,
            nodeLocation(node, lines),
            `documents.${documentNumber}.${path}`,
          ),
        );
      }
    }

    const category = categoryFor(kind);
    const resource: KubernetesResource = {
      document: documentNumber,
      apiVersion,
      kind,
      name,
      namespace,
      category,
      line: nodeLocation(rootMap, lines)?.line ?? 1,
      containerCount: 0,
    };
    if (apiVersion && kind && name) {
      const identity = `${apiVersion}\0${kind}\0${namespace}\0${name}`;
      if (identities.has(identity)) {
        diagnostics.push(
          diagnostic(
            "K8S_DUPLICATE_RESOURCE",
            "error",
            "The manifest contains a duplicate resource identity.",
            nodeLocation(
              findPair(childMap(rootMap, "metadata"), "name")?.value,
              lines,
            ),
            `documents.${documentNumber}.metadata.name`,
          ),
        );
      }
      identities.add(identity);
    }
    resources.push(resource);

    if (category === "workload") {
      const found = inspectPodSpec(
        documentNumber,
        kind,
        root,
        rootMap,
        lines,
        diagnostics,
      );
      resource.containerCount = found.length;
      containers.push(...found);
    } else if (category === "service") {
      inspectService(documentNumber, root, rootMap, lines, diagnostics);
    } else if (category === "config-map" || category === "secret") {
      inspectConfigData(
        documentNumber,
        kind,
        root,
        rootMap,
        lines,
        diagnostics,
      );
    } else if (templatePattern.test(source)) {
      diagnostics.push(
        diagnostic(
          "K8S_EXTERNAL_CONTEXT_UNRESOLVED",
          "info",
          "Template expressions and external context are not resolved by this local analysis.",
          nodeLocation(rootMap, lines),
          `documents.${documentNumber}`,
        ),
      );
    }
  }

  return {
    ok: true,
    value: buildInspection(
      nonEmpty.length,
      resources,
      containers,
      fields,
      diagnostics,
    ),
  };
}
