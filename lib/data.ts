// ── Nav ──

export type NavItem = { id: string; label: string; href: string }

export const navItems: NavItem[] = [
  { id: "projects", label: "Projects", href: "/projects" },
  { id: "experience", label: "Experience", href: "/experience" },
  { id: "writing", label: "Writing", href: "/writings" },
]

// ── Socials ──

export const socials = [
  { label: "LinkedIn", href: "https://linkedin.com/in/shaoming-wu" },
  { label: "Twitter", href: "https://x.com/shaomng" },
  { label: "GitHub", href: "https://github.com/shaoming11" },
]

export const email = "s474wu@uwaterloo.ca"

export const resumeHref = "/Shaoming%20Wu%20Resume.pdf"

// ── Writings ──

export type Writing = {
  title: string
  date: string // YYYY-MM-DD
  href: string
}

// Newest first.
export const writings: Writing[] = [
  { title: "Motion capture that works under occlusion", date: "2026-12-10", href: "/mocap" },
]

// ── Experience ──

export type ExperienceCategory = "work" | "community"

export type ExperienceItem = {
  id: string
  role: string
  company: string
  description: string
  category: ExperienceCategory
  // Drawn as a dithered tile by components/dither-logo.tsx.
  logo: string
  github?: string
  demo?: string
}

export const experience: ExperienceItem[] = [
  {
    id: "magic-hour",
    role: "Software Engineer",
    company: "Magic Hour",
    description: "YC W24 AI video platform",
    category: "work",
    logo: "/icons/icon_mh.png",
  },
  {
    id: "watonomous",
    role: "Simulation Developer",
    company: "WATonomous",
    description: "Simulating humanoids, training policies to manipulate deformable objects",
    category: "work",
    logo: "/icons/icon_wato.jpeg",
  },
  {
    id: "hack-the-6ix",
    role: "Engineering Director",
    company: "Hack the 6ix",
    description: "Toronto's largest summer hackathon",
    category: "community",
    logo: "/icons/logo_ht6.svg",
  },
  {
    id: "roboflow",
    role: "Open-Source Contributor",
    company: "Roboflow",
    description: "Contributions to computer vision tooling",
    category: "work",
    logo: "/icons/icon_rb.webp",
  },
  {
    id: "hack-canada",
    role: "Organizer",
    company: "Hack Canada",
    description: "Outreach executive for the student hackathon",
    category: "community",
    logo: "/icons/icon_hc.png",
  },
  {
    id: "altura-robotics",
    role: "Co-Founder",
    company: "Altura Robotics",
    description: "VEX nonprofit running tournaments and workshops",
    category: "community",
    logo: "/experience/altura-robotics.jpg",
    github: "https://github.com/shaoming11/shao-lib",
    demo: "https://www.instagram.com/alturafoundation/",
  },
]

// ── Awards ──

export const awards = [
  { title: "JAMHacks 10 — First Place", date: "Jun 2026" },
  { title: "BitGo — Second Place", date: "Mar 2026" },
  { title: "JAMHacks 9 — Best Use of Generative AI", date: "May 2025" },
  { title: "Riverbots Champion + VEX Worlds Qualifier", date: "Dec 2024" },
  { title: "VEX Robotics Regional Champion (2x)", date: "2024 — 2025" },
]

// ── Education ──

export const education = [
  {
    school: "University of Waterloo",
    program: "BASc., Mechatronics Engineering (Incoming)",
    date: "Sep 2026 — 2031",
  },
  {
    school: "Milliken Mills High School",
    program: "IB Programme",
    date: "Sep 2022 — Jun 2026",
  },
]

// ── Projects ──

export type ProjectItem = {
  // Also names the project's 3D thumbnail: lib/dither/models/<id>.ts
  id: string
  title: string
  description: string
  // In the home page's slideshow if it has one, in this order; its first frame is <name>-poster.jpg.
  video?: string
  github?: string
  demo?: string
  writeup?: string
}

export const projects: ProjectItem[] = [
  {
    id: "2sense",
    title: "2sense",
    description: "Egocentric video in, 3D hands, objects, contact and a MuJoCo replay out",
    video: "/projects/2sense-light.mp4",
    github: "https://github.com/shaoming11/2sense",
  },
  {
    id: "macmimicnow",
    title: "MacMimicNow",
    description: "MimicNow ported to a MacBook: one humanoid policy, 129,514 motions, under 3 hours",
    video: "/projects/macmimicnow-light.mp4",
  },
  {
    id: "the-brackey-way",
    title: "The Brackey Way",
    description: "Sandwich-making VLA, built at the Battle of the Schools hackathon",
    video: "/projects/brackey-way.mp4",
    github: "https://github.com/shaoming11/thebracketway",
    demo: "https://devpost.com/software/the-brackey-way",
  },
  {
    id: "hand-sim",
    title: "Hand Sim",
    description: "Shadow Hand unscrewing a bottle cap, parallel trained in MJX & MuJoCo",
    github: "https://github.com/shaoming11/hand-sim",
  },
  {
    id: "autochem",
    title: "AutoCHEM",
    description: "Low-cost automated wet lab with a digital twin in MuJoCo, built in <36 hrs at HackHarvard",
    video: "/projects/autochem.mp4",
    github: "https://github.com/shaoming11/hh-winners",
    demo: "https://devpost.com/software/autochem",
  },
  {
    id: "the-matrix",
    title: "The Matrix",
    description: "Three ESP32 camera cars that navigate a maze as a swarm",
    github: "https://github.com/VedantSheel08/thematrix",
    demo: "https://devpost.com/software/the-matrix-ws2yiq",
  },
  {
    id: "mazenav",
    title: "Maze Navigator",
    description: "Maze navigation robot built on ROS2 and Gazebo",
    github: "https://github.com/shaoming11/mazenav",
  },
  {
    id: "pral",
    title: "PRAL Drone Systems",
    description: "Autonomous drone cinematography pipeline. 1st at JAMHacks 10",
    video: "/projects/pral.mp4",
    github: "https://github.com/101011101/PRAL-Drone-Systems",
    demo: "https://devpost.com/software/pral",
  },
  {
    id: "swing",
    title: "Swing",
    description: "Self-improving agent trained on the stock market",
    github: "https://github.com/shaoming11/swing-trader",
    writeup: "/swing",
  },
]
