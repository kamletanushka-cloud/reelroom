export type QueueItem = {
  id: string;
  videoId: string;
  title: string;
  addedBy: string;
};

export type PlaybackState = {
  videoId: string | null;
  title: string | null;
  playing: boolean;
  /** Position in seconds at `updatedAt`. */
  position: number;
  /** Epoch ms when position was recorded. */
  updatedAt: number;
};

export type PlaybackEvent =
  | { type: "play"; position: number }
  | { type: "pause"; position: number }
  | { type: "seek"; position: number; playing: boolean }
  | { type: "load"; videoId: string; title: string };

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L

export function generateRoomCode(random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length !== 6) return null;
  if (![...cleaned].every((c) => CODE_ALPHABET.includes(c))) return null;
  return cleaned;
}

export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(text)) return text;
  const patterns = [
    /(?:youtube\.com\/watch\?[^#]*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/(?:embed|shorts|live)\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1];
  }
  return null;
}

export function addToQueue(queue: QueueItem[], item: QueueItem): QueueItem[] {
  if (queue.some((q) => q.id === item.id)) return queue;
  return [...queue, item];
}

export function removeFromQueue(queue: QueueItem[], id: string): QueueItem[] {
  return queue.filter((q) => q.id !== id);
}

export function moveInQueue(queue: QueueItem[], id: string, direction: -1 | 1): QueueItem[] {
  const index = queue.findIndex((q) => q.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= queue.length) return queue;
  const next = [...queue];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Pops the next item to play. Returns [nextItem, remainingQueue]. */
export function takeNext(queue: QueueItem[]): [QueueItem | null, QueueItem[]] {
  if (queue.length === 0) return [null, queue];
  return [queue[0], queue.slice(1)];
}

export const initialPlayback: PlaybackState = {
  videoId: null,
  title: null,
  playing: false,
  position: 0,
  updatedAt: 0,
};

/** Where playback should be right now, accounting for elapsed time. */
export function currentPosition(state: PlaybackState, now: number): number {
  if (!state.playing) return Math.max(0, state.position);
  return Math.max(0, state.position + (now - state.updatedAt) / 1000);
}

export function applyPlaybackEvent(
  state: PlaybackState,
  event: PlaybackEvent,
  now: number
): PlaybackState {
  switch (event.type) {
    case "load":
      return { videoId: event.videoId, title: event.title, playing: true, position: 0, updatedAt: now };
    case "play":
      return { ...state, playing: true, position: Math.max(0, event.position), updatedAt: now };
    case "pause":
      return { ...state, playing: false, position: Math.max(0, event.position), updatedAt: now };
    case "seek":
      return { ...state, playing: event.playing, position: Math.max(0, event.position), updatedAt: now };
  }
}

const AVATAR_COLORS = ["#7b1e2b", "#b8860b", "#14532d", "#1e3a5f", "#5b2a6e", "#8a4b12", "#0f766e", "#9d2449"];

export function avatarColor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export type RecentRoom = { code: string; name: string; at: string };

export function upsertRecentRoom(rooms: RecentRoom[], room: RecentRoom): RecentRoom[] {
  return [room, ...rooms.filter((r) => r.code !== room.code)].slice(0, 12);
}
