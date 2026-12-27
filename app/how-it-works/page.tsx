import Link from "next/link";

const STEPS = [
  ["1 · Create or join", "The host creates a room and gets a 6-character code. Anyone with the code or invite link can take a seat — no account needed, just a name."],
  ["2 · Queue the feature", "Anyone can paste a YouTube link into the shared queue. The first video starts immediately; the rest line up as \"up next\"."],
  ["3 · Host controls the reel", "Play, pause, seek and skip are host-only, so ten people don’t fight over the remote. Every control is broadcast to the whole room instantly."],
  ["4 · Late joiners sync", "The server remembers what is playing, whether it is paused, and the exact position with a timestamp. Join mid-film and you land at the right second."],
  ["5 · React together", "Live chat and floating emoji reactions run over the same real-time connection, so the gasp lands at the same moment for everyone."],
];

export default function HowItWorksPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <p className="label text-[#e8c766]">Behind the curtain</p>
      <h1 className="font-display mt-2 text-4xl font-black sm:text-5xl">How ReelRoom syncs</h1>
      <p className="mt-4 max-w-2xl leading-7 text-[#e9dcc0]">
        ReelRoom runs a custom Node server: Next.js serves the pages, and Socket.IO keeps a live
        connection to everyone in the room. Playback state lives on the server, not in any one
        person’s browser — that is what makes sync and late-join work.
      </p>

      <div className="mt-10 space-y-4">
        {STEPS.map(([title, body]) => (
          <section key={title} className="ticket p-6">
            <h2 className="font-display text-2xl font-black">{title}</h2>
            <p className="mt-2 leading-7 text-[#4a2c33]">{body}</p>
          </section>
        ))}
      </div>

      <section className="panel-dark mt-8 p-6 leading-7">
        <h2 className="font-display text-2xl font-black text-[#e8c766]">Honest limitations</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[#e9dcc0]">
          <li>Sync is close, not frame-perfect. Small drift is corrected when it passes about 2.5 seconds; network speed and buffering differ per person.</li>
          <li>Videos play through YouTube’s embedded player, so age-restricted or embed-disabled videos may refuse to play.</li>
          <li>Rooms are in-memory: when the last person leaves (or the server restarts), the room and its queue are gone. Saved room codes on your device remain.</li>
          <li>Anyone with the code can join and add to the queue. Share codes like you’d share a house key.</li>
          <li>If the host leaves, hosting passes automatically to the next person in the room.</li>
        </ul>
        <Link href="/" className="btn-gold mt-6 inline-block">Create a room</Link>
      </section>
    </main>
  );
}
