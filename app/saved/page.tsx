"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { RecentRoom } from "../../lib/rooms";
import { clearRecentRooms, forgetRoom, loadRecentRooms } from "../../lib/store";

export default function SavedPage() {
  const [rooms, setRooms] = useState<RecentRoom[]>([]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from localStorage
  useEffect(() => { setRooms(loadRecentRooms()); }, []);

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <p className="label text-[#e8c766]">Your ticket stubs</p>
      <h1 className="font-display mt-2 text-4xl font-black sm:text-5xl">Saved rooms</h1>
      <p className="mt-4 max-w-2xl leading-7 text-[#e9dcc0]">
        Rooms you created or joined on this device, newest first. Rooms themselves live only while
        someone is inside — rejoining an empty code starts a fresh room as host.
      </p>

      {rooms.length === 0 ? (
        <div className="panel-dark mt-8 p-8 text-center">
          <p className="text-4xl" aria-hidden>🎟️</p>
          <p className="font-display mt-3 text-2xl font-bold">No ticket stubs yet</p>
          <p className="mx-auto mt-2 max-w-sm leading-7 text-[#d8c9a8]">Create or join a room and it will be remembered here.</p>
          <Link href="/" className="btn-gold mt-5 inline-block">Go to the lobby</Link>
        </div>
      ) : (
        <>
          <ul className="mt-8 space-y-3">
            {rooms.map((r) => (
              <li key={r.code} className="ticket flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="font-mono2 text-2xl font-semibold tracking-[0.25em]">{r.code}</p>
                  <p className="text-sm text-[#4a2c33]">Joined as {r.name} · {r.at}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={"/room/" + r.code} className="btn-wine px-5 py-2.5 text-sm">Rejoin</Link>
                  <button className="px-3 py-2.5 text-sm font-semibold text-[#7b1e2b]" onClick={() => setRooms(forgetRoom(r.code))}>
                    Forget
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <button
            className="label mt-6 text-[#ffb3ab]"
            onClick={() => { clearRecentRooms(); setRooms([]); }}
          >
            Clear all saved rooms
          </button>
        </>
      )}
    </main>
  );
}
