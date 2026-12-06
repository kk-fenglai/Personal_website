import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * 服务器不知道访客的时区。水合完成前返回 false，让日期先按 UTC 排版（与服务器输出一致），
 * 之后返回 true，再换成访客本地时区。
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
