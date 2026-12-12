import { createElement, useSyncExternalStore } from "react";
import type { ComponentType } from "react";

let loadedHomeContent: ComponentType | undefined;
const listeners = new Set<() => void>();

export async function loadHomeContent() {
  if (!loadedHomeContent) {
    loadedHomeContent = (await import("./home-content")).HomeContent;

    for (const listener of listeners) {
      listener();
    }
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return loadedHomeContent;
}

export function useHomeContentLoaded() {
  return useSyncExternalStore(subscribe, getSnapshot) !== undefined;
}

export function HomeContentHost() {
  const Component = useSyncExternalStore(subscribe, getSnapshot);

  return Component ? createElement(Component) : null;
}
