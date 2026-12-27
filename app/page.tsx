"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { generateRoomCode, normalizeRoomCode, type RecentRoom } from "../lib/rooms";
import { loadName, loadRecentRooms, rememberRoom, saveName } from "../lib/store";

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const [recent, setRecent] = useState<RecentRoom[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from localStorage
    setName(loadName());
    setRecent(loadRecentRooms());
  }, []);

  function requireName(): string | null {
    const clean = name.trim();
    if (!clean) {
      setError("Tell us your name first — it shows next to your messages and reactions.");
      return null;
    }
    saveName(clean);
    return clean;
  }

  function createRoom() {
    const clean = requireName();
    if (!clean) return;
    const code = generateRoomCode();
    rememberRoom(code, clean);
    router.push("/room/" + code + "?create=1");
  }

  function joinRoom() {
    const clean = requireName();
    if (!clean) return;
    const code = normalizeRoomCode(joinCode);
    if (!code) {
      setError("Room codes are 6 characters, like K7PX2A. Check the code and try again.");
      return;
    }
    rememberRoom(code, clean);
    router.push("/room/" + code);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <p className="label text-center text-[#e8c766]">Now showing · For you and your favourite people</p>
      <h1 className="font-display mx-auto mt-3 max-w-3xl text-center text-5xl font-black leading-tight sm:text-7xl">
        One screen.<br /><span className="text-[#e8c766]">Every seat together.</span>
      </h1>
      <p className="mx-auto mt-5 max-w-2xl text-center text-lg leading-8 text-[#e9dcc0]">
        Create a room, share the code, queue YouTube videos, and watch in perfect sync —
        with live chat and reactions flying across the screen.
      </p>

      <div className="mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
        <section className="ticket p-7">
          <p className="label text-[#7b1e2b]">Admit one · Host</p>
          <h2 className="font-display mt-2 text-3xl font-black">Create a room</h2>
          <p className="mt-2 leading-7 text-[#4a2c33]">You get a 6-character code and host controls: play, pause, seek and skip for everyone.</p>
          <div className="ticket-perf my-5" aria-hidden />
          <label className="label text-[#7b1e2b]" htmlFor="name">Your name</label>
          <input
            id="name" className="field mt-2" placeholder="e.g. Tanushka"
            value={name} onChange={(e) => { setName(e.target.value); setError(""); }}
          />
          <button onClick={createRoom} className="btn-gold mt-5 w-full">Create my room 🎬</button>
        </section>

        <section className="ticket p-7">
          <p className="label text-[#7b1e2b]">Admit one · Guest</p>
          <h2 className="font-display mt-2 text-3xl font-black">Join with a code</h2>
          <p className="mt-2 leading-7 text-[#4a2c33]">Got a code from a friend? Take your seat — you’ll sync straight to wherever the film is.</p>
          <div className="ticket-perf my-5" aria-hidden />
          <label className="label text-[#7b1e2b]" htmlFor="code">Room code</label>
          <input
            id="code" className="field font-mono2 mt-2 text-center text-xl font-semibold uppercase tracking-[0.35em]"
            placeholder="K7PX2A" maxLength={8}
            value={joinCode} onChange={(e) => { setJoinCode(e.target.value.toUpperCase()); setError(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") joinRoom(); }}
          />
          <button onClick={joinRoom} className="btn-wine mt-5 w-full">Take my seat</button>
        </section>
      </div>

      {error && <p className="mx-auto mt-6 max-w-4xl text-center font-medium text-[#ffb3ab]">{error}</p>}

      {recent.length > 0 && (
        <section className="mx-auto mt-12 max-w-4xl">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-black">Recent rooms</h2>
            <Link href="/saved" className="label text-[#e8c766]">All saved rooms →</Link>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {recent.slice(0, 4).map((r) => (
              <li key={r.code}>
                <Link href={"/room/" + r.code} className="panel-dark flex items-center justify-between px-5 py-4 transition hover:border-[#c9a227]">
                  <span>
                    <span className="font-mono2 text-lg font-semibold tracking-[0.25em] text-[#e8c766]">{r.code}</span>
                    <span className="block text-sm text-[#d8c9a8]">as {r.name} · {r.at}</span>
                  </span>
                  <span aria-hidden>🎟️</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto mt-14 grid max-w-4xl gap-4 text-center sm:grid-cols-3">
        {[
          ["Synced playback", "Host presses play, everyone's screen follows. Late joiners land at the right moment."],
          ["Shared queue", "Anyone can add YouTube videos. The host skips to the next feature."],
          ["Chat + reactions", "Live chat and floating emoji, because gasping alone is no fun."],
        ].map(([title, body]) => (
          <div key={title} className="panel-dark p-5">
            <h3 className="font-display text-xl font-bold text-[#e8c766]">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-[#e9dcc0]">{body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
