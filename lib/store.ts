import { upsertRecentRoom, type RecentRoom } from "./rooms";

const RECENT_KEY = "reelroom-recent-rooms";
const NAME_KEY = "reelroom-display-name";

export function loadRecentRooms(): RecentRoom[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as RecentRoom[]) : [];
  } catch {
    return [];
  }
}

export function rememberRoom(code: string, name: string): RecentRoom[] {
  const next = upsertRecentRoom(loadRecentRooms(), {
    code, name, at: new Date().toLocaleString("en-IN"),
  });
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

export function forgetRoom(code: string): RecentRoom[] {
  const next = loadRecentRooms().filter((r) => r.code !== code);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

export function clearRecentRooms() {
  try { localStorage.removeItem(RECENT_KEY); } catch { /* ignore */ }
}

export function loadName(): string {
  try { return localStorage.getItem(NAME_KEY) || ""; } catch { return ""; }
}

export function saveName(name: string) {
  try { localStorage.setItem(NAME_KEY, name); } catch { /* ignore */ }
}
