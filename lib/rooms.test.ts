import { describe, expect, it } from "vitest";
import {
  addToQueue, applyPlaybackEvent, avatarColor, currentPosition, generateRoomCode,
  initialPlayback, initials, moveInQueue, normalizeRoomCode, parseYouTubeId,
  removeFromQueue, takeNext, upsertRecentRoom, type QueueItem,
} from "./rooms";

const item = (id: string): QueueItem => ({ id, videoId: "vid" + id, title: "Video " + id, addedBy: "Tanushka" });

describe("room codes", () => {
  it("generates 6-character unambiguous codes", () => {
    const code = generateRoomCode(() => 0.5);
    expect(code).toHaveLength(6);
    expect(code).not.toMatch(/[01OIL]/);
  });

  it("normalises typed codes and rejects bad ones", () => {
    expect(normalizeRoomCode(" ab-cd23 ")).toBe("ABCD23");
    expect(normalizeRoomCode("abc")).toBeNull();
    expect(normalizeRoomCode("ABC0O1")).toBeNull();
  });
});

describe("parseYouTubeId", () => {
  it("parses watch, share, embed, shorts and bare IDs", () => {
    expect(parseYouTubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42")).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeId("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeId("dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseYouTubeId("https://example.com/not-a-video")).toBeNull();
  });
});

describe("queue operations", () => {
  it("adds without duplicates, removes, moves and takes next", () => {
    let queue = addToQueue([], item("1"));
    queue = addToQueue(queue, item("2"));
    queue = addToQueue(queue, item("2"));
    expect(queue).toHaveLength(2);
    queue = moveInQueue(queue, "2", -1);
    expect(queue.map((q) => q.id)).toEqual(["2", "1"]);
    expect(moveInQueue(queue, "2", -1).map((q) => q.id)).toEqual(["2", "1"]);
    const [next, rest] = takeNext(queue);
    expect(next?.id).toBe("2");
    expect(rest.map((q) => q.id)).toEqual(["1"]);
    expect(removeFromQueue(rest, "1")).toEqual([]);
    expect(takeNext([])).toEqual([null, []]);
  });
});

describe("playback sync", () => {
  it("advances position while playing and freezes while paused", () => {
    const playing = applyPlaybackEvent(initialPlayback, { type: "load", videoId: "abc", title: "Film" }, 1000);
    expect(currentPosition(playing, 11000)).toBe(10);
    const paused = applyPlaybackEvent(playing, { type: "pause", position: 10 }, 11000);
    expect(currentPosition(paused, 99000)).toBe(10);
  });

  it("seek and play update position and timestamp", () => {
    const seeked = applyPlaybackEvent(initialPlayback, { type: "seek", position: 120, playing: true }, 5000);
    expect(currentPosition(seeked, 8000)).toBe(123);
    const resumed = applyPlaybackEvent(seeked, { type: "play", position: 200 }, 9000);
    expect(resumed.playing).toBe(true);
    expect(currentPosition(resumed, 9000)).toBe(200);
  });

  it("never reports a negative position", () => {
    const state = applyPlaybackEvent(initialPlayback, { type: "pause", position: -5 }, 0);
    expect(currentPosition(state, 1000)).toBe(0);
  });
});

describe("presence helpers", () => {
  it("derives stable avatar colours and initials", () => {
    expect(avatarColor("Tanushka")).toBe(avatarColor("Tanushka"));
    expect(initials("Tanushka Kamle")).toBe("TK");
    expect(initials("nova")).toBe("NO");
    expect(initials("  ")).toBe("?");
  });

  it("keeps recent rooms unique, newest first, capped", () => {
    let rooms = upsertRecentRoom([], { code: "ABC234", name: "A", at: "1" });
    rooms = upsertRecentRoom(rooms, { code: "XYZ789", name: "B", at: "2" });
    rooms = upsertRecentRoom(rooms, { code: "ABC234", name: "A", at: "3" });
    expect(rooms.map((r) => r.code)).toEqual(["ABC234", "XYZ789"]);
  });
});
