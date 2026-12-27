# 🎬 ReelRoom

![CI](https://github.com/kamletanushka-cloud/reelroom/actions/workflows/ci.yml/badge.svg)

### Watch together, anywhere.

**Live demo:** https://reelroom-60fq.onrender.com

ReelRoom is a real-time watch-party room. Create a room, share the
6-character code, queue YouTube videos, and watch in sync — with live chat,
floating emoji reactions, and host controls. Late joiners land at the exact
second everyone else is watching.

## 📸 Screenshots

### Lobby — create or join a room
![ReelRoom lobby](screenshots/s1-home.png)

### The room — synced player, queue, presence and chat
![ReelRoom room](screenshots/s2-room.png)

### How sync works
![How it works](screenshots/s3-how-it-works.png)

### Saved rooms
![Saved rooms](screenshots/s4-saved.png)

## ✨ Features

- **Rooms by code** — create a room, share the code or invite link, no accounts
- **Synced playback** — host play/pause/seek/skip broadcast to everyone;
  server-held playback state means late joiners sync automatically
- **Shared queue** — anyone adds YouTube links; titles fetched automatically
- **Presence** — see who's in the room, with avatars; host badge, and hosting
  passes automatically if the host leaves
- **Live chat + reactions** — messages and floating emoji in real time
- **Saved rooms** — recent rooms remembered on-device, visible and rejoinable
- **Graceful states** — connecting, reconnecting, room-not-found and empty-room
  screens instead of silent failures

## 🗂️ Pages

- `/` — Lobby: create a room, join with a code, recent rooms
- `/room/[code]` — The party: player, host controls, queue, presence, chat, reactions
- `/saved` — Saved/recent rooms on this device
- `/how-it-works` — How sync works, and its honest limitations

## 🔄 How sync works

A custom Node server (`server.mjs`) runs Next.js and Socket.IO on the same
port. Playback state — video, playing/paused, position, timestamp — lives on
the server. Host controls update that state and broadcast it; each client
corrects drift beyond ~2.5 seconds. The pure logic (room codes, queue
operations, playback reducer, position maths) lives in `lib/rooms.ts` and is
unit-tested.

## 🧪 Tested

Vitest covers room-code generation/normalisation, YouTube URL parsing, queue
operations, playback sync maths, and presence helpers. GitHub Actions CI runs
tests and a production build on every push.

```bash
npm test
```

## 🛠️ Tech Stack

Next.js · TypeScript · Tailwind CSS · Socket.IO · Vitest · GitHub Actions

## 🚀 Run Locally

```bash
git clone https://github.com/kamletanushka-cloud/reelroom.git
cd reelroom
npm install --legacy-peer-deps
npm run dev
```

Open http://localhost:3000 — no API keys or environment variables required.
(`NEXT_PUBLIC_SOCKET_URL` can optionally point the client at a separate
Socket.IO server; by default it uses the same origin.)

## ☁️ Deployment

ReelRoom needs a **persistent server** for Socket.IO, so it deploys to
[Render](https://render.com) rather than a serverless platform. A
`render.yaml` is included: build with `npm run build`, start with
`npm start` (custom server, respects Render's `PORT`).

## 🌱 Future Improvements

- Persistent rooms and accounts (database-backed queue/history)
- Voice chat and video-call tiles
- Synchronised subtitles offset and playback-speed control
- Room passwords and host moderation (kick/mute)
- Support for more video sources beyond YouTube

---

Built by **Tanushka Kamle** — MCA student, aspiring AI engineer,
content creator & video editor.
