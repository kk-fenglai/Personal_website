import { ALL_THOUGHTS, type ThoughtFilter, type VisibilityFilter } from "./adminThoughtFilter";

export const ADMIN_TABS = [
  "thoughts",
  "photos",
  "new-thought",
  "upload",
  "access",
  "visits",
  "categories",
  "about",
  "api-keys",
] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];

export type AdminView = { tab: AdminTab; filter: ThoughtFilter; scrollY?: number };

export const NO_FILTER: ThoughtFilter = { category: ALL_THOUGHTS, visibility: "all", query: "" };

const VISIBILITIES: readonly VisibilityFilter[] = ["all", "public", "private"];
const STORAGE_KEY = "admin-view";

export function serializeAdminView(view: AdminView): string {
  return JSON.stringify(view);
}

export function parseAdminView(saved: string | null): AdminView {
  const fresh: AdminView = { tab: "thoughts", filter: NO_FILTER };
  if (!saved) return fresh;
  try {
    const raw = JSON.parse(saved) as { tab?: unknown; filter?: Record<string, unknown>; scrollY?: unknown };
    const tab = ADMIN_TABS.find((x) => x === raw.tab);
    const f = raw.filter;
    if (
      !tab ||
      !f ||
      typeof f.category !== "string" ||
      typeof f.query !== "string" ||
      !VISIBILITIES.includes(f.visibility as VisibilityFilter)
    ) {
      return fresh;
    }
    const view: AdminView = {
      tab,
      filter: { category: f.category, visibility: f.visibility as VisibilityFilter, query: f.query },
    };
    if (typeof raw.scrollY === "number") view.scrollY = raw.scrollY;
    return view;
  } catch {
    return fresh;
  }
}

export function loadAdminView(): AdminView {
  try {
    return parseAdminView(window.sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return parseAdminView(null);
  }
}

export function saveAdminView(view: AdminView): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, serializeAdminView(view));
  } catch {
    // 存不了只是回到默认视图
  }
}

export function updateAdminView(patch: Partial<AdminView>): void {
  saveAdminView({ ...loadAdminView(), ...patch });
}
