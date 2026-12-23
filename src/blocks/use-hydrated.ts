"use client";

import { useSyncExternalStore } from "react";

// Full document navigation can paint the form before its handlers exist.
const subscribe = () => () => {};
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
