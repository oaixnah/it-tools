import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";
import type {
  GeneratedWebAppManifest,
  WebAppManifestDirection,
  WebAppManifestDisplay,
  WebAppManifestDocument,
  WebAppManifestOrientation,
  WebAppManifestRequest,
} from "./types";

export const webAppManifestLimits = {
  nameCharacters: 128,
  shortNameCharacters: 30,
  descriptionCharacters: 256,
} as const;

const displays = new Set<WebAppManifestDisplay>([
  "standalone",
  "minimal-ui",
  "fullscreen",
  "browser",
]);
const orientations = new Set<WebAppManifestOrientation>([
  "any",
  "portrait",
  "landscape",
]);
const directions = new Set<WebAppManifestDirection>(["auto", "ltr", "rtl"]);
const languagePattern = /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/u;
const colorPattern = /^#[0-9A-Fa-f]{6}$/u;

function hasControlCharacters(value: string) {
  return [...value].some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint <= 0x1f || codePoint === 0x7f;
  });
}

function fail(path: string, message: string): ToolExecutionResult<never> {
  const error: ToolError = { code: "INVALID_INPUT", path, message };
  return { ok: false, error };
}

function characters(value: string) {
  return [...value].length;
}

function normalizeRequiredText(
  value: unknown,
  path: string,
  maximum: number,
): ToolExecutionResult<string> {
  if (typeof value !== "string") return fail(path, `${path} must be text.`);
  const normalized = value.trim();
  if (!normalized) return fail(path, `${path} is required.`);
  if (hasControlCharacters(normalized))
    return fail(path, `${path} cannot contain control characters.`);
  if (characters(normalized) > maximum)
    return fail(path, `${path} must not exceed ${maximum} characters.`);
  return { ok: true, value: normalized };
}

function normalizeOptionalText(
  value: unknown,
  path: string,
  maximum: number,
): ToolExecutionResult<string> {
  if (typeof value !== "string") return fail(path, `${path} must be text.`);
  const normalized = value.trim();
  if (hasControlCharacters(normalized))
    return fail(path, `${path} cannot contain control characters.`);
  if (characters(normalized) > maximum)
    return fail(path, `${path} must not exceed ${maximum} characters.`);
  return { ok: true, value: normalized };
}

function normalizePath(
  value: unknown,
  path: "id" | "startUrl" | "scope",
): ToolExecutionResult<string> {
  if (typeof value !== "string") return fail(path, `${path} must be text.`);
  if (
    value !== value.trim() ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    value.includes("#") ||
    hasControlCharacters(value)
  ) {
    return fail(path, `${path} must be a root-relative same-origin path.`);
  }
  let parsed: URL;
  try {
    parsed = new URL(value, "https://manifest.invalid");
  } catch {
    return fail(path, `${path} must be a valid root-relative path.`);
  }
  if (parsed.origin !== "https://manifest.invalid")
    return fail(path, `${path} must be a same-origin path.`);
  if (path !== "startUrl" && parsed.search)
    return fail(path, `${path} cannot contain a query string.`);
  if (path === "scope" && !parsed.pathname.endsWith("/"))
    return fail(path, "scope must end with a slash.");
  return { ok: true, value: `${parsed.pathname}${parsed.search}` };
}

export function generateWebAppManifest(
  candidate: WebAppManifestRequest,
): ToolExecutionResult<GeneratedWebAppManifest> {
  if (!candidate || typeof candidate !== "object" || candidate.version !== 1)
    return fail(
      "version",
      "Only Web App Manifest request version 1 is supported.",
    );

  const name = normalizeRequiredText(
    candidate.name,
    "name",
    webAppManifestLimits.nameCharacters,
  );
  if (!name.ok) return name;
  const shortName = normalizeRequiredText(
    candidate.shortName,
    "shortName",
    webAppManifestLimits.shortNameCharacters,
  );
  if (!shortName.ok) return shortName;
  const description = normalizeOptionalText(
    candidate.description,
    "description",
    webAppManifestLimits.descriptionCharacters,
  );
  if (!description.ok) return description;
  const id = normalizePath(candidate.id, "id");
  if (!id.ok) return id;
  const startUrl = normalizePath(candidate.startUrl, "startUrl");
  if (!startUrl.ok) return startUrl;
  const scope = normalizePath(candidate.scope, "scope");
  if (!scope.ok) return scope;

  if (
    !new URL(startUrl.value, "https://manifest.invalid").pathname.startsWith(
      scope.value,
    )
  )
    return fail("startUrl", "startUrl must be inside scope.");
  if (!displays.has(candidate.display))
    return fail("display", "display is not supported.");
  if (!orientations.has(candidate.orientation))
    return fail("orientation", "orientation is not supported.");
  if (!directions.has(candidate.direction))
    return fail("direction", "direction is not supported.");
  if (typeof candidate.language !== "string")
    return fail("language", "language must be text.");
  const language = candidate.language.trim();
  if (language && !languagePattern.test(language))
    return fail("language", "language must be a simple BCP 47 language tag.");
  if (!colorPattern.test(candidate.themeColor))
    return fail(
      "themeColor",
      "themeColor must be an opaque six-digit HEX color.",
    );
  if (!colorPattern.test(candidate.backgroundColor))
    return fail(
      "backgroundColor",
      "backgroundColor must be an opaque six-digit HEX color.",
    );
  if (typeof candidate.includeStandardIcons !== "boolean")
    return fail(
      "includeStandardIcons",
      "includeStandardIcons must be boolean.",
    );

  const manifest: WebAppManifestDocument = {
    name: name.value,
    short_name: shortName.value,
    ...(description.value ? { description: description.value } : {}),
    id: id.value,
    start_url: startUrl.value,
    scope: scope.value,
    display: candidate.display,
    orientation: candidate.orientation,
    dir: candidate.direction,
    ...(language ? { lang: language } : {}),
    theme_color: candidate.themeColor.toUpperCase(),
    background_color: candidate.backgroundColor.toUpperCase(),
    ...(candidate.includeStandardIcons
      ? {
          icons: [
            {
              src: "/icons/icon-192.png",
              sizes: "192x192",
              type: "image/png" as const,
              purpose: "any" as const,
            },
            {
              src: "/icons/icon-512.png",
              sizes: "512x512",
              type: "image/png" as const,
              purpose: "any" as const,
            },
            {
              src: "/icons/icon-maskable-512.png",
              sizes: "512x512",
              type: "image/png" as const,
              purpose: "maskable" as const,
            },
          ],
        }
      : {}),
  };

  return {
    ok: true,
    value: {
      schemaVersion: 1,
      manifest,
      json: `${JSON.stringify(manifest, null, 2)}\n`,
      htmlLink: '<link rel="manifest" href="/manifest.webmanifest">',
      iconCount: manifest.icons?.length ?? 0,
      fileName: "manifest.webmanifest",
    },
  };
}
