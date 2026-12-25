import { type CaseStorage } from "./lib/cases";

/** A storage that knows which of its values the browser did not keep. */
interface DeviceStorage extends CaseStorage {
  /** Whether the browser refused the last save of a key, so its value goes away with the tab. */
  isRefused(key: string): boolean;
}

/**
 * The storage of the browser, or a storage in memory when the browser refuses access.
 * A browser in a private window can throw on any use of `localStorage`.
 */
function openDeviceStorage(): DeviceStorage {
  const memory = new Map<string, string>();
  return {
    getItem(key) {
      // A save that the browser refused is in memory, and it is newer than what the browser holds.
      const kept = memory.get(key);
      if (kept != null) return kept;
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        window.localStorage.setItem(key, value);
        memory.delete(key);
      } catch {
        memory.set(key, value);
      }
    },
    isRefused(key) {
      return memory.has(key);
    },
  };
}

/** The storage of this device, for the case files and the choice of light or dark mode. */
export const deviceStorage = openDeviceStorage();
