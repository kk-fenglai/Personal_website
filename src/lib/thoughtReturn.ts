export const DEFAULT_RETURN = "/thoughts";

const STORAGE_KEY = "thought-return";
const ALLOWED = /^\/(admin|timeline|thoughts)(\?[^#]*)?$/;

export function encodeReturn(thoughtId: string, path: string): string {
  return JSON.stringify({ thoughtId, path });
}

/** 只认为这篇随想保存的、且指向站内列表页的路径 */
export function returnPathFor(thoughtId: string, saved: string | null): string {
  if (!saved) return DEFAULT_RETURN;
  try {
    const parsed = JSON.parse(saved) as { thoughtId?: unknown; path?: unknown };
    if (parsed.thoughtId !== thoughtId || typeof parsed.path !== "string") return DEFAULT_RETURN;
    return ALLOWED.test(parsed.path) ? parsed.path : DEFAULT_RETURN;
  } catch {
    return DEFAULT_RETURN;
  }
}

export function rememberReturn(thoughtId: string): void {
  try {
    const path = window.location.pathname + window.location.search;
    window.sessionStorage.setItem(STORAGE_KEY, encodeReturn(thoughtId, path));
  } catch {
    // 存不了就退回默认的返回地址
  }
}

export function readReturn(thoughtId: string): string {
  try {
    return returnPathFor(thoughtId, window.sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_RETURN;
  }
}
