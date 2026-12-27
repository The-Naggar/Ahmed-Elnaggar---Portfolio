# Ahmed Elnaggar — Interactive 2.5D Pixel Portfolio

An interactive 16-bit 2.5D pixel-art portfolio built with React, TypeScript, Tailwind CSS, Framer Motion, and the Web Audio API. Explore four Cairo stages—from Cairo University Faculty of Engineering to Smart Village, an engineering Arcade Lab, and a Cairo living room—connected by a directional Egyptian HiAce microbus transition.

---

## World Stages

| World | Stage | Highlights |
| --- | --- | --- |
| `WORLD 1-1` | **Cairo University — CUFE** | Sunset / Sky Blue campus toggle, top-floor Computer Engineering department hotspot, Dean's Recognition List (Top 60 / 2,000), coursework, and certifications (GCI World, DEPI, CS50, Udemy). |
| `WORLD 1-2` | **Smart Village** | Day / Night tech-park plaza with reactive fountain and path-planning spline overlay; details software engineering experience at **OGTech** (NurseryLink, 23 screens) and **CUERT Autonomous** (Path Planning Team). |
| `WORLD 1-3` | **Arcade Lab** | Seven interactive CRT cabinets with live architecture blueprints, trade-off logs, playable mini-widgets, and a 36-item Skills Loadout modal. |
| `WORLD 1-4` | **Cairo Home** | Walkable apartment with a retro green-phosphor CRT workstation and a 1st-person POV reading mode for *Al-Naggar Daily* (Page 1 profile, Page 2 one-click contact & CV links) with unified foreground pixel hands. |

### Arcade Lab Cabinets (`WORLD 1-3`)

1. **Systolic 2D Convolution Accelerator** — Verilog RTL-to-GDSII on Sky130A 130nm (LibreLane / OpenROAD / OpenRAM).
2. **Bitboy Handheld Console** — Bare-metal STM32F103C8T6 in ARM Assembly & C with 8 built-in games.
3. **Tri-Track Automated Lecture Tracking** — On-device YOLOv8 TFLite in Flutter driving an ESP32 pan-tilt rig over UDP + FFmpeg recording.
4. **OS Process Scheduler Simulator** — C multi-core scheduler (HPF, Round-Robin, Distributed FCFS with work-stealing), NRU demand-paging MMU, and System V IPC.
5. **Classical CV Traffic Sign Detection** — Explainable non-DL OpenCV + ML pipeline on GTSRB.
6. **PeerSpace Academic Collaboration Platform** — Full-stack Next.js, React, TypeScript, and Node.js REST workspace.
7. **Interactive 3D Nile Portfolio** — Zero-GC 60 FPS Three.js / React Three Fiber scene with Zustand and React Spring.

---

## Key Engineering Highlights

- **Deterministic Stage FSM (`src/engine/stageFsm.ts`):** Pure TypeScript reducer managing stage state, directional microbus transitions, scroll-lock decoupling, orthogonal lighting (`cufeSky` and `worldTime`), and Dev HUD wireframes.
- **Zero-Asset Procedural Web Audio Engine (`src/engine/audioEngine.ts`):** Synthesizes per-stage 8-bit ambient loops and one-shot SFX (microbus horn, coin chime, page flip, tea sip, cigarette puff) directly via the Web Audio API with `0 KB` audio payload and click-free mute control.
- **Crisp 2.5D Pixel Rendering:** Strict `image-rendering: pixelated` and SVG `shapeRendering="crispEdges"` over GPU-composited parallax layers with synchronized `16:9` hitboxes and responsive mobile fallbacks.
- **Built-in Telemetry (`Shift+D`):** Live FPS pacing graph, FSM inspector, lighting readout, and layer-bounds wireframe overlay.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for Architecture Decision Records (ADRs) and module boundaries.

---

## Controls

| Input | Action |
| --- | --- |
| `A` / `D` or `ArrowLeft` / `ArrowRight` | Walk character along stage walkway (or turn pages / step cabinets inside modals) |
| `Enter` | Interact with nearest hotspot |
| `Q` / `E` | Travel to previous / next stage via microbus |
| `1` – `4` | Fast-travel directly to any stage |
| `L` | Toggle lighting (`SKY BLUE / SUNSET` at CUFE, `DAY / NIGHT` elsewhere) |
| `M` | Mute / unmute soundtrack and SFX |
| `Shift + D` | Toggle Developer Telemetry & Wireframe overlay |
| `Esc` | Close active modal or exit 1st-person POV |
| Mouse Wheel / Touch Swipe | Navigate between stages when no modal is open |

---

## Tech Stack

- **Framework:** React 18, TypeScript 5.7, Vite 6
- **Styling & Motion:** Tailwind CSS 3, Framer Motion 11
- **Audio:** Native Web Audio API (procedural synthesis)
- **Deployment:** Vercel (`vercel.json` SPA rewrites, immutable `/assets/*` caching, and vendor chunk splitting)

---

## Project Structure

```text
.
├── public/
│   ├── favicon.svg
│   └── assets/                  # Pixel-art WebP stage plates, PNG sprites, CV PDF
├── src/
│   ├── App.tsx                  # Root orchestrator, input bindings, HUD & transitions
│   ├── index.css                # Pixel bevel utilities & keyframe animations
│   ├── data/portfolioData.ts    # Typed portfolio content (education, experience, 7 projects, skills)
│   ├── engine/
│   │   ├── stageFsm.ts          # Pure TypeScript stage & lighting state machine
│   │   └── audioEngine.ts       # Procedural Web Audio synthesizer & scheduler
│   ├── hooks/
│   │   └── useStageWalkController.ts
│   ├── components/
│   │   ├── SceneViewport.tsx    # 2.5D parallax & crossfading lighting viewport
│   │   ├── StageTransition.tsx  # Directional Egyptian HiAce microbus transition
│   │   ├── PixelCharacter.tsx   # Animated pixel sprite controller
│   │   ├── InteractPrompt.tsx
│   │   └── arcade/              # Playable Bitboy mini-games & interactive project widgets
│   ├── scenes/                  # CufeScene, SmartVillageScene, ArcadeScene, HomeScene
│   └── ui/                      # ArcadeHud, AudioPromptPill, DevHudOverlay, PixelIcons
├── ARCHITECTURE.md
├── vercel.json
└── vite.config.ts
```

---

## Local Development

**Prerequisites:** Node.js 18+ and npm.

```bash
git clone git@github.com:The-Naggar/Portfolio_game.git
cd Portfolio_game
npm install
npm run dev
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server (`http://localhost:5173`) |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run build` | Typecheck and build production bundle into `dist/` |
| `npm run preview` | Preview production build locally |

---

## Deploying to Vercel

This repository is pre-configured with [`vercel.json`](./vercel.json) and manual vendor chunking in [`vite.config.ts`](./vite.config.ts):

1. Import `The-Naggar/Portfolio_game` in the Vercel dashboard (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist` are auto-detected).
2. Deploy—static assets under `/assets/*` are served with immutable cache headers and SPA routes fall back to `index.html`.

---

## Contact

**Ahmed Mahmoud Elnaggar** — Computer Engineering, Cairo University (CUFE)

- GitHub: [github.com/The-Naggar](https://github.com/The-Naggar)
- LinkedIn: [linkedin.com/in/ahmed-elnagar01](https://www.linkedin.com/in/ahmed-elnagar01/)
- Email: `naggar.ahm@gmail.com`
