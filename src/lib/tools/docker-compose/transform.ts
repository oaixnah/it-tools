import {
  isAlias,
  isMap,
  isScalar,
  isSeq,
  LineCounter,
  parseDocument,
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
  DockerComposeField,
  DockerComposeInspection,
  DockerComposeResource,
  DockerComposeResourceKind,
  DockerComposeService,
  RedactedDockerComposeInspection,
} from "./types";

export const maximumDockerComposeInputBytes = maximumConfigInputBytes;

const sensitiveNamePattern =
  /(?:^|[_.-])(?:SECRET|TOKEN|PASSWORD|PASSWD|PWD|PRIVATE_KEY|API_KEY|ACCESS_KEY|CLIENT_SECRET|AUTHORIZATION|CREDENTIALS?|COOKIE|SESSION|DATABASE_URL|DB_URL)(?:$|[_.-])/iu;
const interpolationPattern = /\$\{[^}]+\}/u;
const remotePathPattern = /^(?:https?|git|oci):\/\//iu;

type ComposeObject = Record<string, unknown>;
type ParsedMap = YAMLMap<Node, Node | null>;

function failure(
  code: "EMPTY_INPUT" | "INVALID_INPUT" | "LIMIT_EXCEEDED",
  message: string,
): ToolExecutionResult<DockerComposeInspection> {
  return { ok: false, error: { code, message, path: "source" } };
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

function isObject(value: unknown): value is ComposeObject {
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
  if (typeof value === "string") return value;
  if (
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
  output: DockerComposeField[],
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
        key === "environment" ||
        key === "secrets" ||
        sensitiveNamePattern.test(key),
    );
  }
}

function asStringList(value: unknown) {
  if (Array.isArray(value)) {
    return value.flatMap((item) => (typeof item === "string" ? [item] : []));
  }
  if (isObject(value)) return Object.keys(value);
  return [];
}

function referencedNames(value: unknown, longKey = "source") {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      if (typeof item === "string") return [item];
      if (isObject(item) && typeof item[longKey] === "string") {
        return [item[longKey]];
      }
      return [];
    });
  }
  if (isObject(value)) return Object.keys(value);
  return [];
}

function volumeSource(entry: unknown) {
  if (isObject(entry)) {
    if (entry.type === "volume" && typeof entry.source === "string") {
      return entry.source;
    }
    return null;
  }
  if (typeof entry !== "string") return null;
  const source = entry.split(":", 1)[0] ?? "";
  if (
    source === "" ||
    source.startsWith(".") ||
    source.startsWith("/") ||
    /^[A-Za-z]:[\\/]/u.test(entry)
  ) {
    return null;
  }
  return source;
}

function hasDockerSocketMount(value: unknown) {
  if (!Array.isArray(value)) return false;
  return value.some((entry) => {
    if (typeof entry === "string") {
      return entry
        .split(":")
        .some((part) => /(?:^|\/)docker\.sock$/u.test(part));
    }
    return (
      isObject(entry) &&
      [entry.source, entry.target].some(
        (part) =>
          typeof part === "string" && /(?:^|\/)docker\.sock$/u.test(part),
      )
    );
  });
}

function hasBindMount(value: unknown) {
  if (!Array.isArray(value)) return false;
  return value.some((entry) => {
    if (isObject(entry)) return entry.type === "bind";
    if (typeof entry !== "string") return false;
    const source = entry.split(":", 1)[0] ?? "";
    return (
      source.startsWith(".") ||
      source.startsWith("/") ||
      /^[A-Za-z]:[\\/]/u.test(entry)
    );
  });
}

function hasExternalResourceContext(root: ComposeObject) {
  return ["networks", "volumes", "secrets", "configs"].some((section) => {
    const resources = root[section];
    if (!isObject(resources)) return false;
    return Object.values(resources).some(
      (resource) =>
        isObject(resource) &&
        (resource.external === true ||
          resource.file !== undefined ||
          resource.environment !== undefined),
    );
  });
}

function portBinding(entry: unknown) {
  if (isObject(entry)) {
    return {
      published: entry.published !== undefined,
      hostIp: typeof entry.host_ip === "string" && entry.host_ip.trim() !== "",
      unquoted: false,
    };
  }
  if (typeof entry === "number") {
    return { published: true, hostIp: false, unquoted: true };
  }
  if (typeof entry !== "string") return null;
  const withoutProtocol = entry.split("/", 1)[0] ?? "";
  const parts = withoutProtocol.split(":");
  if (parts.length === 1) {
    return { published: true, hostIp: false, unquoted: false };
  }
  if (parts.length === 2) {
    return { published: true, hostIp: false, unquoted: false };
  }
  return {
    published: true,
    hostIp: true,
    unquoted: false,
  };
}

function imageDiagnostic(
  image: string,
  location: { line: number; column: number } | undefined,
  path: string,
) {
  if (interpolationPattern.test(image)) {
    return diagnostic(
      "COMPOSE_DYNAMIC_IMAGE",
      "info",
      "The image reference uses interpolation and cannot be verified statically.",
      location,
      path,
    );
  }
  if (image.includes("@")) return null;
  const leaf = image.slice(image.lastIndexOf("/") + 1);
  if (!leaf.includes(":")) {
    return diagnostic(
      "COMPOSE_UNTAGGED_IMAGE",
      "warning",
      "The image has no explicit tag or digest.",
      location,
      path,
    );
  }
  if (leaf.slice(leaf.lastIndexOf(":") + 1).toLowerCase() === "latest") {
    return diagnostic(
      "COMPOSE_LATEST_IMAGE",
      "warning",
      "The image uses the mutable latest tag.",
      location,
      path,
    );
  }
  return diagnostic(
    "COMPOSE_UNPINNED_IMAGE",
    "info",
    "The tagged image is not pinned by digest.",
    location,
    path,
  );
}

function resourceEntries(
  rootMap: ParsedMap,
  root: ComposeObject,
  lines: LineCounter,
) {
  const resources: DockerComposeResource[] = [];
  const definitions = [
    ["networks", "network"],
    ["volumes", "volume"],
    ["secrets", "secret"],
    ["configs", "config"],
  ] as const satisfies readonly [string, DockerComposeResourceKind][];
  for (const [section, kind] of definitions) {
    const values = root[section];
    if (!isObject(values)) continue;
    const sectionMap = findPair(rootMap, section);
    const map =
      sectionMap && isMap(sectionMap.value)
        ? (sectionMap.value as ParsedMap)
        : null;
    for (const name of Object.keys(values)) {
      const pair = findPair(map, name);
      resources.push({
        kind,
        name,
        line: nodeLocation(pair?.key, lines)?.line ?? 1,
      });
    }
  }
  return resources;
}

function buildInspection(
  services: DockerComposeService[],
  resources: DockerComposeResource[],
  fields: DockerComposeField[],
  diagnostics: ConfigDiagnostic[],
): DockerComposeInspection {
  const summary = summarizeConfigDiagnostics(diagnostics);
  const counts = {
    networks: resources.filter((item) => item.kind === "network").length,
    volumes: resources.filter((item) => item.kind === "volume").length,
    secrets: resources.filter((item) => item.kind === "secret").length,
    configs: resources.filter((item) => item.kind === "config").length,
  };
  const baseReport = buildRedactedConfigReport({
    title: "Docker Compose Analysis",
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
      `Services: ${services.length}`,
      `Networks: ${counts.networks}`,
      `Volumes: ${counts.volumes}`,
      `Secrets: ${counts.secrets}`,
      `Configs: ${counts.configs}`,
      "",
      "Summary:",
    ].join("\n"),
  );
  return { services, resources, fields, diagnostics, summary, report };
}

export function redactDockerComposeInspection(
  inspection: DockerComposeInspection,
): RedactedDockerComposeInspection {
  return {
    services: inspection.services.map((service) => ({ ...service })),
    resources: inspection.resources.map((resource) => ({ ...resource })),
    fields: inspection.fields.map(({ value: _value, ...field }) => field),
    diagnostics: inspection.diagnostics.map((item) => ({
      ...item,
      ...(item.location ? { location: { ...item.location } } : {}),
    })),
    summary: { ...inspection.summary },
    report: inspection.report,
  };
}

export function inspectDockerCompose(
  input: unknown,
): ToolExecutionResult<DockerComposeInspection> {
  if (typeof input !== "string") {
    return failure("INVALID_INPUT", "Docker Compose input must be text.");
  }
  if (input.trim() === "") {
    return failure("EMPTY_INPUT", "Enter Docker Compose YAML to analyze.");
  }
  if (
    new TextEncoder().encode(input).byteLength > maximumDockerComposeInputBytes
  ) {
    return failure(
      "LIMIT_EXCEEDED",
      `Docker Compose input cannot exceed ${maximumDockerComposeInputBytes} bytes.`,
    );
  }
  if (input.includes("\0")) {
    return failure(
      "INVALID_INPUT",
      "Docker Compose input cannot contain NUL bytes.",
    );
  }

  const source = input.replace(/\r\n?/gu, "\n");
  const lines = new LineCounter();
  const document = parseDocument(source, {
    lineCounter: lines,
    merge: true,
    prettyErrors: false,
    uniqueKeys: true,
    version: "1.2",
  });
  if (document.errors.length > 0) {
    const error = document.errors[0]!;
    const position = lines.linePos(error.pos[0]);
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message:
          error.code === "MULTIPLE_DOCS"
            ? "Docker Compose input must contain exactly one YAML document."
            : "Docker Compose input is not valid YAML.",
        path: "source",
        location: {
          line: position.line,
          column: position.col,
        },
      },
    };
  }
  if (!isMap(document.contents)) {
    return failure(
      "INVALID_INPUT",
      "Docker Compose root must be a YAML mapping.",
    );
  }

  let root: unknown;
  try {
    root = document.toJS({ maxAliasCount: 50 });
  } catch {
    return failure(
      "INVALID_INPUT",
      "Docker Compose aliases exceed the safe expansion limit.",
    );
  }
  if (!isObject(root)) {
    return failure(
      "INVALID_INPUT",
      "Docker Compose root must be a YAML mapping.",
    );
  }

  const rootMap = document.contents as ParsedMap;
  const fields: DockerComposeField[] = [];
  collectFields(rootMap, lines, "$", fields);
  const diagnostics: ConfigDiagnostic[] = [];
  const versionPair = findPair(rootMap, "version");
  if (versionPair) {
    diagnostics.push(
      diagnostic(
        "COMPOSE_VERSION_OBSOLETE",
        "info",
        "The top-level version field is obsolete in the current Compose Specification.",
        nodeLocation(versionPair.key, lines),
        "version",
      ),
    );
  }

  for (const section of [
    "networks",
    "volumes",
    "secrets",
    "configs",
  ] as const) {
    if (root[section] === undefined) continue;
    const sectionPair = findPair(rootMap, section);
    if (!isObject(root[section])) {
      diagnostics.push(
        diagnostic(
          "COMPOSE_RESOURCE_SECTION_NOT_MAPPING",
          "error",
          "Top-level resource sections must be mappings.",
          nodeLocation(sectionPair?.value, lines),
          section,
        ),
      );
      continue;
    }
    const sectionMap =
      sectionPair && isMap(sectionPair.value)
        ? (sectionPair.value as ParsedMap)
        : null;
    for (const [name, value] of Object.entries(root[section])) {
      if (value === null || isObject(value)) continue;
      const resourcePair = findPair(sectionMap, name);
      diagnostics.push(
        diagnostic(
          "COMPOSE_RESOURCE_NOT_MAPPING",
          "error",
          "Resource definitions must be empty or mappings.",
          nodeLocation(resourcePair?.value ?? resourcePair?.key, lines),
          `${section}.${pathSegment(name)}`,
        ),
      );
    }
  }

  const servicesPair = findPair(rootMap, "services");
  if (!servicesPair) {
    diagnostics.push(
      diagnostic(
        "COMPOSE_MISSING_SERVICES",
        "error",
        "A Compose document requires a services mapping.",
        { line: 1, column: 1 },
        "services",
      ),
    );
    return {
      ok: true,
      value: buildInspection(
        [],
        resourceEntries(rootMap, root, lines),
        fields,
        diagnostics,
      ),
    };
  }
  if (!isMap(servicesPair.value) || !isObject(root.services)) {
    diagnostics.push(
      diagnostic(
        "COMPOSE_SERVICES_NOT_MAPPING",
        "error",
        "The services field must be a mapping.",
        nodeLocation(servicesPair.value, lines),
        "services",
      ),
    );
    return {
      ok: true,
      value: buildInspection(
        [],
        resourceEntries(rootMap, root, lines),
        fields,
        diagnostics,
      ),
    };
  }

  const servicesValue = root.services;
  if (Object.keys(servicesValue).length === 0) {
    diagnostics.push(
      diagnostic(
        "COMPOSE_EMPTY_SERVICES",
        "error",
        "The services mapping must define at least one service.",
        nodeLocation(servicesPair.value, lines),
        "services",
      ),
    );
  }

  const resourceMaps = {
    network: isObject(root.networks)
      ? new Set(Object.keys(root.networks))
      : new Set<string>(),
    volume: isObject(root.volumes)
      ? new Set(Object.keys(root.volumes))
      : new Set<string>(),
    secret: isObject(root.secrets)
      ? new Set(Object.keys(root.secrets))
      : new Set<string>(),
    config: isObject(root.configs)
      ? new Set(Object.keys(root.configs))
      : new Set<string>(),
  };
  const serviceNames = new Set(Object.keys(servicesValue));
  const servicesMap = servicesPair.value as ParsedMap;
  const services: DockerComposeService[] = [];
  let externalContext =
    Boolean(root.include) || hasExternalResourceContext(root);

  for (const [name, value] of Object.entries(servicesValue)) {
    const servicePair = findPair(servicesMap, name);
    const serviceLocation = nodeLocation(servicePair?.key, lines) ?? {
      line: 1,
      column: 1,
    };
    const path = `services.${pathSegment(name)}`;
    if (!isObject(value)) {
      diagnostics.push(
        diagnostic(
          "COMPOSE_SERVICE_NOT_MAPPING",
          "error",
          "Each service definition must be a mapping.",
          serviceLocation,
          path,
        ),
      );
      continue;
    }
    const serviceMap =
      servicePair && isMap(servicePair.value)
        ? (servicePair.value as ParsedMap)
        : null;
    const fieldPrefix = `$.services.${pathSegment(name)}.`;
    const fieldCount = fields.filter((field) =>
      field.path.startsWith(fieldPrefix),
    ).length;
    const dependencies = asStringList(value.depends_on);
    const networks = referencedNames(value.networks);
    const volumes = Array.isArray(value.volumes) ? value.volumes : [];
    const ports = Array.isArray(value.ports) ? value.ports : [];
    services.push({
      name,
      line: serviceLocation.line,
      fieldCount,
      dependencyCount: dependencies.length,
      networkCount: networks.length,
      volumeCount: volumes.length,
      portCount: ports.length,
    });

    if (
      value.image === undefined &&
      value.build === undefined &&
      value.provider === undefined &&
      value.extends === undefined
    ) {
      diagnostics.push(
        diagnostic(
          "COMPOSE_SERVICE_MISSING_SOURCE",
          "warning",
          "The service has no image, build, provider, or extends source.",
          serviceLocation,
          path,
        ),
      );
    }
    if (typeof value.image === "string") {
      const imagePair = findPair(serviceMap, "image");
      const item = imageDiagnostic(
        value.image,
        nodeLocation(imagePair?.value, lines),
        `${path}.image`,
      );
      if (item) diagnostics.push(item);
    }
    if (value.privileged === true) {
      const pair = findPair(serviceMap, "privileged");
      diagnostics.push(
        diagnostic(
          "COMPOSE_PRIVILEGED_SERVICE",
          "warning",
          "The service requests privileged container access.",
          nodeLocation(pair?.value, lines),
          `${path}.privileged`,
        ),
      );
    }
    for (const namespace of ["network_mode", "pid", "ipc"] as const) {
      if (value[namespace] === "host") {
        const pair = findPair(serviceMap, namespace);
        diagnostics.push(
          diagnostic(
            "COMPOSE_HOST_NAMESPACE",
            "warning",
            "The service shares a host namespace.",
            nodeLocation(pair?.value, lines),
            `${path}.${namespace}`,
          ),
        );
      }
    }
    if (value.network_mode === "host" && ports.length > 0) {
      const pair = findPair(serviceMap, "ports");
      diagnostics.push(
        diagnostic(
          "COMPOSE_HOST_NETWORK_PORTS",
          "error",
          "Port mappings cannot be combined with host network mode.",
          nodeLocation(pair?.value, lines),
          `${path}.ports`,
        ),
      );
    }
    if (hasDockerSocketMount(value.volumes)) {
      const pair = findPair(serviceMap, "volumes");
      diagnostics.push(
        diagnostic(
          "COMPOSE_DOCKER_SOCKET_MOUNT",
          "warning",
          "The service mounts a Docker socket and may control the container engine.",
          nodeLocation(pair?.value, lines),
          `${path}.volumes`,
        ),
      );
    }

    for (const dependency of dependencies) {
      if (!serviceNames.has(dependency)) {
        diagnostics.push(
          diagnostic(
            "COMPOSE_UNKNOWN_DEPENDENCY",
            "error",
            "The service references an undefined dependency.",
            nodeLocation(findPair(serviceMap, "depends_on")?.value, lines),
            `${path}.depends_on`,
          ),
        );
      }
    }
    for (const network of networks) {
      if (network !== "default" && !resourceMaps.network.has(network)) {
        diagnostics.push(
          diagnostic(
            "COMPOSE_UNKNOWN_NETWORK",
            "error",
            "The service references an undefined network.",
            nodeLocation(findPair(serviceMap, "networks")?.value, lines),
            `${path}.networks`,
          ),
        );
      }
    }
    for (const entry of volumes) {
      const sourceName = volumeSource(entry);
      if (sourceName && !resourceMaps.volume.has(sourceName)) {
        diagnostics.push(
          diagnostic(
            "COMPOSE_UNKNOWN_VOLUME",
            "error",
            "The service references an undefined named volume.",
            nodeLocation(findPair(serviceMap, "volumes")?.value, lines),
            `${path}.volumes`,
          ),
        );
      }
    }
    for (const [field, kind] of [
      ["secrets", "secret"],
      ["configs", "config"],
    ] as const) {
      for (const reference of referencedNames(value[field])) {
        if (!resourceMaps[kind].has(reference)) {
          diagnostics.push(
            diagnostic(
              kind === "secret"
                ? "COMPOSE_UNKNOWN_SECRET"
                : "COMPOSE_UNKNOWN_CONFIG",
              "error",
              `The service references an undefined ${kind}.`,
              nodeLocation(findPair(serviceMap, field)?.value, lines),
              `${path}.${field}`,
            ),
          );
        }
      }
    }

    if (isObject(value.environment)) {
      for (const [key, environmentValue] of Object.entries(value.environment)) {
        if (
          sensitiveNamePattern.test(key) &&
          environmentValue !== null &&
          environmentValue !== undefined
        ) {
          diagnostics.push(
            diagnostic(
              "COMPOSE_SENSITIVE_ENVIRONMENT",
              "warning",
              "A possibly sensitive environment variable is assigned directly.",
              nodeLocation(findPair(serviceMap, "environment")?.value, lines),
              `${path}.environment.${pathSegment(key)}`,
            ),
          );
        }
        if (environmentValue !== null && typeof environmentValue !== "string") {
          diagnostics.push(
            diagnostic(
              "COMPOSE_NON_STRING_ENVIRONMENT_VALUE",
              "warning",
              "Quote environment values so they remain strings.",
              nodeLocation(findPair(serviceMap, "environment")?.value, lines),
              `${path}.environment.${pathSegment(key)}`,
            ),
          );
        }
      }
    } else if (Array.isArray(value.environment)) {
      for (const entry of value.environment) {
        if (typeof entry !== "string") {
          diagnostics.push(
            diagnostic(
              "COMPOSE_NON_STRING_ENVIRONMENT_VALUE",
              "warning",
              "Environment list entries must be strings.",
              nodeLocation(findPair(serviceMap, "environment")?.value, lines),
              `${path}.environment`,
            ),
          );
          continue;
        }
        const key = entry.split("=", 1)[0] ?? "";
        if (sensitiveNamePattern.test(key) && entry.includes("=")) {
          diagnostics.push(
            diagnostic(
              "COMPOSE_SENSITIVE_ENVIRONMENT",
              "warning",
              "A possibly sensitive environment variable is assigned directly.",
              nodeLocation(findPair(serviceMap, "environment")?.value, lines),
              `${path}.environment`,
            ),
          );
        }
      }
    }

    const portsNode = findPair(serviceMap, "ports")?.value;
    for (const [portIndex, entry] of ports.entries()) {
      const binding = portBinding(entry);
      if (!binding) continue;
      const portNode =
        portsNode && isSeq(portsNode) ? portsNode.items[portIndex] : null;
      const unquoted =
        binding.unquoted || (isScalar(portNode) && portNode.type === "PLAIN");
      if (unquoted) {
        diagnostics.push(
          diagnostic(
            "COMPOSE_UNQUOTED_PORT",
            "warning",
            "Quote port mappings to avoid YAML numeric coercion.",
            nodeLocation(findPair(serviceMap, "ports")?.value, lines),
            `${path}.ports`,
          ),
        );
      }
      if (binding.published && !binding.hostIp) {
        diagnostics.push(
          diagnostic(
            "COMPOSE_PUBLIC_PORT_BINDING",
            "warning",
            "The published port has no loopback host IP and may bind on every interface.",
            nodeLocation(findPair(serviceMap, "ports")?.value, lines),
            `${path}.ports`,
          ),
        );
      }
    }

    externalContext ||= Boolean(
      value.env_file ||
      value.label_file ||
      (isObject(value.extends) && value.extends.file) ||
      value.build !== undefined ||
      hasBindMount(value.volumes) ||
      (typeof value.image === "string" && remotePathPattern.test(value.image)),
    );
  }

  if (
    externalContext ||
    fields.some((field) => interpolationPattern.test(field.value))
  ) {
    diagnostics.push(
      diagnostic(
        "COMPOSE_EXTERNAL_CONTEXT_UNRESOLVED",
        "info",
        "Interpolation and referenced files or remote contexts are not resolved by this local static analysis.",
        { line: 1, column: 1 },
        "$",
      ),
    );
  }

  return {
    ok: true,
    value: buildInspection(
      services,
      resourceEntries(rootMap, root, lines),
      fields,
      diagnostics,
    ),
  };
}
