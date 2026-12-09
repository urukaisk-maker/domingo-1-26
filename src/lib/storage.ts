import type { Place, Preferences } from "./weather";
import { defaultPreferences } from "./weather";

export type StoredLists = { favorites: Place[]; recent: Place[] };
export const STORAGE_KEY = "urukais-el-clima:v1";
const empty: StoredLists = { favorites: [], recent: [] };

function safePlaces(value: unknown): Place[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is Place =>
        item !== null &&
        typeof item === "object" &&
        Number.isSafeInteger(item.id) &&
        item.id > 0 &&
        typeof item.name === "string" &&
        item.name.length > 0 &&
        typeof item.latitude === "number" &&
        Number.isFinite(item.latitude) &&
        Math.abs(item.latitude) <= 90 &&
        typeof item.longitude === "number" &&
        Number.isFinite(item.longitude) &&
        Math.abs(item.longitude) <= 180,
    )
    .slice(0, 5);
}

export function readStored(): { lists: StoredLists; prefs: Preferences } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { lists: empty, prefs: defaultPreferences };
    const data = JSON.parse(raw) as Record<string, unknown>;
    const saved = (data.prefs ?? {}) as Partial<Preferences>;
    return {
      lists: {
        favorites: safePlaces(data.favorites),
        recent: safePlaces(data.recent),
      },
      prefs: {
        temperature:
          saved.temperature === "fahrenheit" ? "fahrenheit" : "celsius",
        wind: saved.wind === "mph" ? "mph" : "kmh",
        clock: saved.clock === "12" ? "12" : "24",
      },
    };
  } catch {
    return { lists: empty, prefs: defaultPreferences };
  }
}

export function writeStored(lists: StoredLists, prefs: Preferences): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...lists, prefs }));
    return true;
  } catch {
    return false;
  }
}

export function rememberPlace(lists: StoredLists, place: Place): StoredLists {
  if (typeof place.id !== "number") return lists; // Exact GPS coordinates are never persisted.
  return {
    ...lists,
    recent: [
      place,
      ...lists.recent.filter((item) => item.id !== place.id),
    ].slice(0, 5),
  };
}
