"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { io, type Socket } from "socket.io-client";
import { currentPosition, initials, normalizeRoomCode, type PlaybackState, type QueueItem } from "../lib/rooms";
import { loadName, rememberRoom, saveName } from "../lib/store";

type Member = { id: string; name: string; color: string };
type Message = { id: string; system: boolean; name?: string; color?: string; text: string; at: number };
type RoomState = { code: string; hostId: string; members: Member[]; queue: QueueItem[]; playback: PlaybackState; messages: Message[] };
type Reaction = { id: string; emoji: string; left: number };

declare global {
  interface Window {
    YT?: { Player: new (el: string, opts: Record<string, unknown>) => YTPlayer; PlayerState: { PLAYING: number; PAUSED: number } };
    onYouTubeIframeAPIReady?: () => void;
  }
}
type YTPlayer = {
  loadVideoById: (id: string, start?: number) => void;
  cueVideoById: (id: string, start?: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  destroy: () => void;
};

const REACTIONS = ["❤️", "😂", "😮", "👏", "🔥", "😢", "🍿"];

export default function RoomClient({ rawCode }: { rawCode: string }) {
  const code = normalizeRoomCode(rawCode);

  const [name, setName] = useState("");
  const [nameReady, setNameReady] = useState(false);
  const [status, setStatus] = useState<"connecting" | "connected" | "reconnecting" | "error">("connecting");
  const [error, setError] = useState("");
  const [room, setRoom] = useState<RoomState | null>(null);
  const [you, setYou] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatText, setChatText] = useState("");
  const [queueUrl, setQueueUrl] = useState("");
  const [queueError, setQueueError] = useState("");
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [copied, setCopied] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const playerReadyRef = useRef(false);
  const roomRef = useRef<RoomState | null>(null);
  const suppressRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const isHost = room !== null && room.hostId === you;

  useEffect(() => {
    const saved = loadName();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from localStorage
    if (saved) { setName(saved); setNameReady(true); }
  }, []);

  const applyPlayback = useCallback((playback: PlaybackState) => {
    const player = playerRef.current;
    if (!player || !playerReadyRef.current || !playback.videoId) return;
    suppressRef.current = true;
    const target = currentPosition(playback, Date.now());
    const drift = Math.abs(player.getCurrentTime() - target);
    if (drift > 2.5) player.seekTo(target, true);
    if (playback.playing) player.playVideo();
    else player.pauseVideo();
    window.setTimeout(() => { suppressRef.current = false; }, 800);
  }, []);

  // Socket lifecycle
  useEffect(() => {
    if (!code || !nameReady) return;
    const create = new URLSearchParams(window.location.search).get("create") === "1";
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || undefined;
    const socket = io(url, { transports: ["websocket", "polling"] });
    socketRef.current = socket;

    socket.on("connect", () => {
      setStatus("connected");
      socket.emit("room:join", { code, name, create }, (res: { ok: boolean; error?: string; you?: string; state?: RoomState }) => {
        if (!res.ok || !res.state) {
          setStatus("error");
          setError(res.error || "Could not join this room.");
          return;
        }
        setYou(res.you || socket.id || "");
        setRoom(res.state);
        roomRef.current = res.state;
        setMessages(res.state.messages);
        rememberRoom(code, name);
      });
    });
    socket.on("disconnect", () => setStatus("reconnecting"));
    socket.on("connect_error", () => setStatus("reconnecting"));
    socket.on("room:state", (state: RoomState) => {
      const previousVideo = roomRef.current?.playback.videoId;
      setRoom(state);
      roomRef.current = state;
      if (state.playback.videoId && state.playback.videoId !== previousVideo && playerRef.current && playerReadyRef.current) {
        suppressRef.current = true;
        playerRef.current.loadVideoById(state.playback.videoId, currentPosition(state.playback, Date.now()));
        window.setTimeout(() => { suppressRef.current = false; }, 1000);
      } else {
        applyPlayback(state.playback);
      }
    });
    socket.on("playback:sync", (playback: PlaybackState) => {
      if (roomRef.current) roomRef.current = { ...roomRef.current, playback };
      setRoom((r) => (r ? { ...r, playback } : r));
      applyPlayback(playback);
    });
    socket.on("chat:message", (message: Message) => setMessages((m) => [...m.slice(-99), message]));
    socket.on("reaction", ({ id, emoji }: { id: string; emoji: string }) => {
      const reaction = { id, emoji, left: 8 + Math.random() * 80 };
      setReactions((r) => [...r, reaction]);
      window.setTimeout(() => setReactions((r) => r.filter((x) => x.id !== id)), 2700);
    });

    return () => { socket.disconnect(); socketRef.current = null; };
  }, [code, name, nameReady, applyPlayback]);

  // YouTube player lifecycle
  useEffect(() => {
    if (!room?.playback.videoId) return;
    let cancelled = false;
    function createPlayer() {
      if (cancelled || !window.YT || playerRef.current) return;
      playerRef.current = new window.YT.Player("reelroom-player", {
        videoId: roomRef.current?.playback.videoId || undefined,
        playerVars: { autoplay: 0, rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onReady: () => {
            playerReadyRef.current = true;
            const playback = roomRef.current?.playback;
            if (playback) applyPlayback(playback);
          },
          onStateChange: (event: { data: number }) => {
            if (suppressRef.current || !window.YT) return;
            const current = roomRef.current;
            const socket = socketRef.current;
            if (!current || !socket || current.hostId !== socket.id) return;
            const position = playerRef.current?.getCurrentTime() || 0;
            if (event.data === window.YT.PlayerState.PLAYING) socket.emit("playback:control", { action: "play", position });
            if (event.data === window.YT.PlayerState.PAUSED) socket.emit("playback:control", { action: "pause", position });
          },
        },
      });
    }
    if (window.YT) createPlayer();
    else {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      document.body.appendChild(script);
      window.onYouTubeIframeAPIReady = createPlayer;
    }
    return () => { cancelled = true; };
  }, [room?.playback.videoId, applyPlayback]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages]);

  if (!code) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-5xl" aria-hidden>🎟️</p>
        <h1 className="font-display mt-4 text-4xl font-black">That code won’t open any doors</h1>
        <p className="mt-3 leading-7 text-[#e9dcc0]">Room codes are 6 characters. Check the code your host shared, or start a room of your own.</p>
        <Link href="/" className="btn-gold mt-6 inline-block">Back to the lobby</Link>
      </main>
    );
  }

  if (!nameReady) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <section className="ticket p-7">
          <p className="label text-[#7b1e2b]">Room {code}</p>
          <h1 className="font-display mt-2 text-3xl font-black">Who’s taking this seat?</h1>
          <input
            className="field mt-5" placeholder="Your name" value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && name.trim()) { saveName(name.trim()); setName(name.trim()); setNameReady(true); } }}
          />
          <button
            className="btn-gold mt-4 w-full" disabled={!name.trim()}
            onClick={() => { saveName(name.trim()); setName(name.trim()); setNameReady(true); }}
          >
            Enter room {code}
          </button>
        </section>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-5xl" aria-hidden>🍿</p>
        <h1 className="font-display mt-4 text-4xl font-black">Room not found</h1>
        <p className="mt-3 leading-7 text-[#e9dcc0]">{error} Rooms close when the last person leaves, so the host may need to create a fresh one.</p>
        <Link href="/" className="btn-gold mt-6 inline-block">Create or join a room</Link>
      </main>
    );
  }

  const socket = () => socketRef.current;

  function hostControl(action: "play" | "pause" | "seek-back" | "seek-forward") {
    const player = playerRef.current;
    if (!player) return;
    const position = player.getCurrentTime();
    if (action === "play") { player.playVideo(); socket()?.emit("playback:control", { action: "play", position }); }
    if (action === "pause") { player.pauseVideo(); socket()?.emit("playback:control", { action: "pause", position }); }
    if (action === "seek-back") { const t = Math.max(0, position - 10); player.seekTo(t, true); socket()?.emit("playback:control", { action: "seek", position: t }); }
    if (action === "seek-forward") { const t = position + 10; player.seekTo(t, true); socket()?.emit("playback:control", { action: "seek", position: t }); }
  }

  function addToQueue() {
    if (!queueUrl.trim()) return;
    socket()?.emit("queue:add", { url: queueUrl }, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) setQueueError(res.error || "Could not add that video.");
      else { setQueueUrl(""); setQueueError(""); }
    });
  }

  return (
    <main className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {reactions.map((r) => (
        <span key={r.id} className="reaction-float" style={{ left: r.left + "%" }} aria-hidden>{r.emoji}</span>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="label text-[#e8c766]">Now showing · Room</p>
          <h1 className="font-display text-4xl font-black">
            <span className="font-mono2 tracking-[0.2em]">{code}</span>
            {isHost && <span className="ml-3 align-middle text-sm font-semibold text-[#e8c766]">★ You are the host</span>}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={"rounded-full px-3 py-1.5 text-xs font-semibold " + (status === "connected" ? "bg-[#14532d] text-white" : "bg-[#9a6206] text-white")}>
            {status === "connected" ? "● Connected" : status === "reconnecting" ? "● Reconnecting…" : "● Connecting…"}
          </span>
          <button
            className="btn-wine px-4 py-2 text-sm"
            onClick={() => {
              navigator.clipboard?.writeText(window.location.origin + "/room/" + code).catch(() => {});
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "Link copied ✓" : "Copy invite link"}
          </button>
        </div>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <div className="overflow-hidden rounded-xl border border-[#c9a227]/50 bg-black shadow-2xl">
            {room?.playback.videoId ? (
              <div className="aspect-video w-full [&>iframe]:h-full [&>iframe]:w-full">
                <div id="reelroom-player" className="h-full w-full" />
              </div>
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center px-6 text-center">
                <p className="text-5xl" aria-hidden>🎬</p>
                <p className="font-display mt-4 text-2xl font-bold text-[#f5ead6]">The screen is dark — for now</p>
                <p className="mt-2 max-w-sm leading-7 text-[#d8c9a8]">Add the first YouTube video below and the show begins for everyone in the room.</p>
              </div>
            )}
          </div>

          {room?.playback.title && (
            <p className="mt-4 text-lg"><span className="label text-[#e8c766]">Now playing&nbsp;</span> <strong>{room.playback.title}</strong></p>
          )}

          {isHost && room?.playback.videoId && (
            <div className="panel-dark mt-4 flex flex-wrap items-center gap-2 p-4">
              <span className="label mr-1 text-[#e8c766]">Host controls</span>
              <button className="btn-wine px-4 py-2 text-sm" onClick={() => hostControl("seek-back")}>⏪ 10s</button>
              <button className="btn-gold px-4 py-2 text-sm" onClick={() => hostControl(room.playback.playing ? "pause" : "play")}>
                {room.playback.playing ? "⏸ Pause for all" : "▶ Play for all"}
              </button>
              <button className="btn-wine px-4 py-2 text-sm" onClick={() => hostControl("seek-forward")}>10s ⏩</button>
              <button className="btn-wine px-4 py-2 text-sm" onClick={() => socket()?.emit("queue:next")}>Next in queue ⏭</button>
            </div>
          )}
          {!isHost && room?.playback.videoId && (
            <p className="mt-3 text-sm text-[#d8c9a8]">The host controls playback — your screen follows automatically. Sit back and react. 🍿</p>
          )}

          <div className="panel-dark mt-5 p-5">
            <h2 className="font-display text-xl font-bold text-[#e8c766]">Up next</h2>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                className="field-dark flex-1" placeholder="Paste a YouTube link…"
                value={queueUrl} onChange={(e) => { setQueueUrl(e.target.value); setQueueError(""); }}
                onKeyDown={(e) => { if (e.key === "Enter") addToQueue(); }}
              />
              <button className="btn-gold px-5 py-2.5" onClick={addToQueue}>Add to queue</button>
            </div>
            {queueError && <p className="mt-2 text-sm font-medium text-[#ffb3ab]">{queueError}</p>}
            {room && room.queue.length === 0 ? (
              <p className="mt-3 text-sm text-[#d8c9a8]">Queue is empty. Line up the next feature.</p>
            ) : (
              <ol className="mt-3 space-y-2">
                {room?.queue.map((item, i) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-black/30 px-4 py-3">
                    <span className="min-w-0">
                      <span className="font-mono2 mr-2 text-[#e8c766]">{i + 1}.</span>
                      <span className="font-medium">{item.title}</span>
                      <span className="block text-xs text-[#d8c9a8]">added by {item.addedBy}</span>
                    </span>
                    <button className="shrink-0 text-sm font-semibold text-[#ffb3ab]" onClick={() => socket()?.emit("queue:remove", { id: item.id })}>Remove</button>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <aside className="space-y-5">
          <section className="panel-dark p-5">
            <h2 className="font-display text-xl font-bold text-[#e8c766]">In this room ({room?.members.length ?? 0})</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {room?.members.map((m) => (
                <li key={m.id} className="flex items-center gap-2 rounded-full bg-black/30 py-1.5 pl-1.5 pr-3.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: m.color }}>
                    {initials(m.name)}
                  </span>
                  <span className="text-sm font-medium">{m.name}{m.id === you ? " (you)" : ""}{room.hostId === m.id ? " ★" : ""}</span>
                </li>
              ))}
            </ul>
            {room && room.members.length === 1 && (
              <p className="mt-3 text-sm leading-6 text-[#d8c9a8]">Just you so far — copy the invite link above and bring your people in.</p>
            )}
          </section>

          <section className="panel-dark flex h-[26rem] flex-col p-5">
            <h2 className="font-display text-xl font-bold text-[#e8c766]">Lobby chat</h2>
            <div className="chat-scroll mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {messages.length === 0 && <p className="text-sm text-[#d8c9a8]">No messages yet. Break the silence before the opening scene.</p>}
              {messages.map((m) => m.system ? (
                <p key={m.id} className="text-center text-xs italic text-[#d8c9a8]">{m.text}</p>
              ) : (
                <p key={m.id} className="text-sm leading-6">
                  <strong style={{ color: m.color === "#7b1e2b" ? "#ff9d9d" : "#e8c766" }}>{m.name}: </strong>
                  <span className="text-[#f5ead6]">{m.text}</span>
                </p>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div className="mt-3 flex gap-2">
              <input
                className="field-dark flex-1" placeholder="Say something…" value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && chatText.trim()) {
                    socket()?.emit("chat:send", { text: chatText });
                    setChatText("");
                  }
                }}
              />
              <button
                className="btn-gold px-4 py-2"
                onClick={() => { if (chatText.trim()) { socket()?.emit("chat:send", { text: chatText }); setChatText(""); } }}
              >
                Send
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji} aria-label={"React " + emoji}
                  className="rounded-full bg-black/30 px-3 py-1.5 text-lg transition hover:scale-110"
                  onClick={() => socket()?.emit("reaction:send", { emoji })}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
