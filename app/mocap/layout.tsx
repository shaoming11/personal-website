import type { Metadata } from "next";
import { Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import "katex/dist/katex.min.css";
import "./mocap.css";

const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken", weight: ["400", "500", "600", "700"] });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "motion capture that works under occlusion",
  description: "A video pipeline that turns one egocentric camera into 3D hands, objects and a replay in simulation, even when the hands are hidden.",
};

// The writeup keeps its own look: everything under .xr is styled by mocap.css and nothing outside it is.
export default function MocapLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`xr ${hanken.variable} ${jetbrains.variable}`}>{children}</div>;
}
