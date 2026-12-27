import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter, Playfair_Display } from "next/font/google";
import Nav from "../components/Nav";
import "./globals.css";

const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-display" });
const inter = Inter({ subsets: ["latin"], variable: "--font-body" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "ReelRoom — Watch together, anywhere",
  description: "Create a watch-party room, share the code, queue YouTube videos, and watch in sync with live chat and reactions.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={playfair.variable + " " + inter.variable + " " + mono.variable}>
        <Nav />
        {children}
        <footer className="mx-auto max-w-6xl px-4 pb-10 pt-6 sm:px-6">
          <div className="marquee marquee-dim mb-5" aria-hidden />
          <div className="flex flex-wrap justify-between gap-3 text-sm text-[#d8c9a8]">
            <p>ReelRoom syncs playback for everyone in the room. Videos play through YouTube’s own player.</p>
            <p className="label">Built by Tanushka Kamle</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
