import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";

const port = Number(process.env.PORT || 3000);
const dev = process.env.NODE_ENV !== "production";
const app = next({ dev });
const handle = app.getRequestHandler();

const AVATAR_COLORS = ["#7b1e2b", "#b8860b", "#14532d", "#1e3a5f", "#5b2a6e", "#8a4b12", "#0f766e", "#9d2449"];
function avatarColor(name) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function parseYouTubeId(input) {
  const text = String(input || "").trim();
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

async function fetchTitle(videoId) {
  try {
    const res = await fetch(
      "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=" + videoId + "&format=json",
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return "YouTube video";
    const data = await res.json();
    return typeof data.title === "string" ? data.title : "YouTube video";
  } catch {
    return "YouTube video";
  }
}

/** code -> room */
const rooms = new Map();

function newRoom(code, hostId) {
  return {
    code,
    hostId,
    members: new Map(),
    queue: [],
    playback: { videoId: null, title: null, playing: false, position: 0, updatedAt: Date.now() },
    messages: [],
  };
}

function roomState(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    members: [...room.members.values()],
    queue: room.queue,
    playback: room.playback,
    messages: room.messages.slice(-50),
  };
}

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));
  const io = new Server(httpServer, { cors: { origin: true } });

  io.on("connection", (socket) => {
    let joinedCode = null;

    socket.on("room:join", ({ code, name, create }, ack) => {
      const cleanCode = String(code || "").trim().toUpperCase();
      const cleanName = String(name || "").trim().slice(0, 30) || "Guest";
      if (!/^[A-Z0-9]{6}$/.test(cleanCode)) {
        return ack?.({ ok: false, error: "That room code does not look right. Codes are 6 characters." });
      }
      let room = rooms.get(cleanCode);
      if (!room) {
        if (!create) return ack?.({ ok: false, error: "Room not found. Check the code, or create a new room." });
        room = newRoom(cleanCode, socket.id);
        rooms.set(cleanCode, room);
      }
      joinedCode = cleanCode;
      socket.join(cleanCode);
      room.members.set(socket.id, { id: socket.id, name: cleanName, color: avatarColor(cleanName) });
      if (!room.members.has(room.hostId)) room.hostId = socket.id;
      ack?.({ ok: true, you: socket.id, state: roomState(room) });
      io.to(cleanCode).emit("room:state", roomState(room));
      socket.to(cleanCode).emit("chat:message", {
        id: "sys-" + Date.now() + socket.id, system: true,
        text: cleanName + " joined the room", at: Date.now(),
      });
    });

    const currentRoom = () => (joinedCode ? rooms.get(joinedCode) : null);
    const memberName = (room) => room?.members.get(socket.id)?.name || "Guest";

    socket.on("chat:send", ({ text }) => {
      const room = currentRoom();
      const clean = String(text || "").trim().slice(0, 500);
      if (!room || !clean) return;
      const message = {
        id: socket.id + "-" + Date.now(), system: false,
        name: memberName(room), color: avatarColor(memberName(room)),
        text: clean, at: Date.now(),
      };
      room.messages.push(message);
      io.to(joinedCode).emit("chat:message", message);
    });

    socket.on("reaction:send", ({ emoji }) => {
      const room = currentRoom();
      const allowed = ["❤️", "😂", "😮", "👏", "🔥", "😢", "🍿"];
      if (!room || !allowed.includes(emoji)) return;
      io.to(joinedCode).emit("reaction", { id: socket.id + "-" + Date.now(), emoji, name: memberName(room) });
    });

    socket.on("queue:add", async ({ url }, ack) => {
      const room = currentRoom();
      if (!room) return ack?.({ ok: false, error: "Join a room first." });
      const videoId = parseYouTubeId(url);
      if (!videoId) return ack?.({ ok: false, error: "That does not look like a YouTube link." });
      const title = await fetchTitle(videoId);
      const item = { id: videoId + "-" + Date.now(), videoId, title, addedBy: memberName(room) };
      if (!room.playback.videoId) {
        room.playback = { videoId, title, playing: true, position: 0, updatedAt: Date.now() };
      } else {
        room.queue.push(item);
      }
      ack?.({ ok: true });
      io.to(joinedCode).emit("room:state", roomState(room));
    });

    socket.on("queue:remove", ({ id }) => {
      const room = currentRoom();
      if (!room) return;
      room.queue = room.queue.filter((q) => q.id !== id);
      io.to(joinedCode).emit("room:state", roomState(room));
    });

    socket.on("queue:next", () => {
      const room = currentRoom();
      if (!room || room.hostId !== socket.id) return;
      const nextItem = room.queue.shift();
      if (nextItem) {
        room.playback = { videoId: nextItem.videoId, title: nextItem.title, playing: true, position: 0, updatedAt: Date.now() };
      } else {
        room.playback = { videoId: null, title: null, playing: false, position: 0, updatedAt: Date.now() };
      }
      io.to(joinedCode).emit("room:state", roomState(room));
    });

    socket.on("playback:control", ({ action, position }) => {
      const room = currentRoom();
      if (!room || room.hostId !== socket.id) return;
      const pos = Math.max(0, Number(position) || 0);
      if (action === "play") room.playback = { ...room.playback, playing: true, position: pos, updatedAt: Date.now() };
      else if (action === "pause") room.playback = { ...room.playback, playing: false, position: pos, updatedAt: Date.now() };
      else if (action === "seek") room.playback = { ...room.playback, position: pos, updatedAt: Date.now() };
      else return;
      socket.to(joinedCode).emit("playback:sync", room.playback);
    });

    socket.on("disconnect", () => {
      const room = currentRoom();
      if (!room) return;
      const name = memberName(room);
      room.members.delete(socket.id);
      if (room.members.size === 0) {
        rooms.delete(joinedCode);
        return;
      }
      if (room.hostId === socket.id) room.hostId = [...room.members.keys()][0];
      io.to(joinedCode).emit("room:state", roomState(room));
      io.to(joinedCode).emit("chat:message", {
        id: "sys-" + Date.now() + socket.id, system: true,
        text: name + " left the room", at: Date.now(),
      });
    });
  });

  httpServer.listen(port, () => {
    console.log("ReelRoom ready on http://localhost:" + port + " (" + (dev ? "dev" : "production") + ")");
  });
});
