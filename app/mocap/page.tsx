import Writeup from "./writeup.mdx";
import Link from "next/link";
import Toc from "@/components/mocap/Toc";

export default function Page() {
  return (
    <main className="page">
      <Link className="back" href="/">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14 8H2M7 3 2 8l5 5" /></svg>
        Home
      </Link>
      <header className="hero">
        <h1>Motion capture that works under occlusion</h1>
        <p className="dek">
          I built a video pipeline that turns one egocentric camera into 3D hands, objects and a replay in simulation,
          and keeps tracking the hands when they are hidden.
        </p>
        <div className="byline">
          <span>Shaoming Wu</span>
          <span>10 Dec 2026</span>
        </div>
      </header>
      <Toc />
      <article className="prose">
        <Writeup />
      </article>
      <footer className="footer">built with open research code. MANO and SMPL-X are research-licensed: non-commercial.</footer>
    </main>
  );
}
