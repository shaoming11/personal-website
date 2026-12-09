import type { Metadata } from "next";
import { Hanken_Grotesk } from "next/font/google";
import "katex/dist/katex.min.css";
import "./mocap.css";

const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });   // the variable font, as the site's own fonts are loaded
// Mono text uses the site's own Geist Mono (app/layout.tsx). JetBrains Mono, the writeup's original, failed to download
// at build time on Vercel (and once locally), which failed the whole build.

export const metadata: Metadata = {
  title: "Motion capture that works under occlusion",
  description: "A video pipeline that turns one egocentric camera into 3D hands, objects and a replay in simulation, even when the hands are hidden.",
};

// The writeup keeps its own look: everything under .xr is styled by mocap.css and nothing outside it is.
export default function MocapLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`xr ${hanken.variable}`}>{children}</div>;
}
