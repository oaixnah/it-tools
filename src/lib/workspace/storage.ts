import { isToolSlug, type ToolSlug } from "@/lib/tools/registry";

export const workspaceStorageKey = "it-tools-workspace-v1";
export const recentToolLimit = 8;

export interface RecentTool {
  slug: ToolSlug;
  visitedAt: number;
}

export interface WorkspaceState {
  version: 1;
  favorites: ToolSlug[];
  recent: RecentTool[];
}

export function createEmptyWorkspaceState(): WorkspaceState {
  return { version: 1, favorites: [], recent: [] };
}

export function sanitizeWorkspaceState(value: unknown): WorkspaceState {
  if (!value || typeof value !== "object") return createEmptyWorkspaceState();

  const candidate = value as Record<string, unknown>;
  if (candidate.version !== 1) return createEmptyWorkspaceState();

  const favorites = Array.isArray(candidate.favorites)
    ? candidate.favorites.filter(
        (slug, index, items): slug is ToolSlug =>
          typeof slug === "string" &&
          isToolSlug(slug) &&
          items.indexOf(slug) === index,
      )
    : [];

  const recentBySlug = new Map<ToolSlug, RecentTool>();
  if (Array.isArray(candidate.recent)) {
    for (const item of candidate.recent) {
      if (!item || typeof item !== "object") continue;
      const recent = item as Record<string, unknown>;
      if (
        typeof recent.slug !== "string" ||
        !isToolSlug(recent.slug) ||
        typeof recent.visitedAt !== "number" ||
        !Number.isFinite(recent.visitedAt) ||
        recent.visitedAt < 0
      ) {
        continue;
      }

      const previous = recentBySlug.get(recent.slug);
      if (!previous || previous.visitedAt < recent.visitedAt) {
        recentBySlug.set(recent.slug, {
          slug: recent.slug,
          visitedAt: recent.visitedAt,
        });
      }
    }
  }

  const recent = [...recentBySlug.values()]
    .sort((left, right) => right.visitedAt - left.visitedAt)
    .slice(0, recentToolLimit);

  return { version: 1, favorites, recent };
}

export function parseWorkspaceState(serialized: string | null) {
  if (!serialized) return createEmptyWorkspaceState();
  try {
    return sanitizeWorkspaceState(JSON.parse(serialized));
  } catch {
    return createEmptyWorkspaceState();
  }
}

export function toggleWorkspaceFavorite(
  state: WorkspaceState,
  slug: ToolSlug,
): WorkspaceState {
  const favorites = state.favorites.includes(slug)
    ? state.favorites.filter((favorite) => favorite !== slug)
    : [...state.favorites, slug];
  return { ...state, favorites };
}

export function recordWorkspaceVisit(
  state: WorkspaceState,
  slug: ToolSlug,
  visitedAt: number,
): WorkspaceState {
  return {
    ...state,
    recent: [
      { slug, visitedAt },
      ...state.recent.filter((item) => item.slug !== slug),
    ].slice(0, recentToolLimit),
  };
}
