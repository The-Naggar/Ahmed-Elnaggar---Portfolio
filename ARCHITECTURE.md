# Portfolio Architecture — Cairo 2.5D Pixel World

## 1. System Overview

Interactive computer-engineering portfolio structured as a four-stage 2.5D Mario-inspired journey across Cairo:

1. **CUFE (`cufe`)** — Cairo University Faculty of Engineering campus (education, Dean's List, courses).
2. **Smart Village (`smart-village`)** — Tech-park career district (OGTech NurseryLink internship, CUERT Autonomous path planning).
3. **Arcade Lab (`arcade-lab`)** — Seven playable/inspectable project cabinets with live architecture graphs and trade-off cards.
4. **Home (`home`)** — Helwan Gardens apartment desk (skills matrix, contact links, direct resume/social actions).

```mermaid
flowchart LR
  Input["User Input\nScroll / Keyboard / HUD / Press Start"] --> FSM["Stage FSM\nsrc/engine/stageFsm.ts"]
  Data["Typed Portfolio Data\nsrc/data/portfolioData.ts"] --> Scenes["2.5D Parallax Stages\nCUFE · Smart Village · Arcade Lab · Home"]
  FSM --> Scenes
  FSM --> Lighting["Scenery & Lighting\ncufeSky · worldTime · Sun Rays"]
  FSM --> Audio["Web Audio Synth\nsrc/engine/audioEngine.ts"]
  FSM --> DevHUD["Dev HUD Overlay\ndevHudOpen · showWireframes"]
  Lighting --> Scenes
```

### Module Boundaries

| Path | Responsibility | Purity / Runtime |
| --- | --- | --- |
| `src/engine/stageFsm.ts` | Deterministic stage, transition, lighting, and dev-HUD state machine. | Pure TypeScript, zero DOM/React dependencies. |
| `src/engine/audioEngine.ts` | Procedural 8-bit ambient loops per stage + one-shot UI/transition SFX. | Browser Web Audio API, lazy-initialized on user gesture. |
| `src/data/portfolioData.ts` | Single source of truth for profile, education, courses, experience, 7 arcade projects, and skills. | Pure readonly TypeScript data + schemas. |
| `src/index.css` & `tailwind.config.js` | Pixel rendering utility (`.pixelated`), retro/editorial font families, and palette tokens. | Build-time CSS. |

---

## 2. Architecture Decision Records (ADRs)

### ADR-001: 2.5D Mario-Inspired Layered Pixel Art + Cinematic Lighting over Heavy 3D WebGL

- **Status:** Accepted
- **Context:** Full 3D WebGL scenes (Three.js/R3F) carry multi-hundred-KB runtimes, shader compilation stutters, high GPU memory bandwidth, and thermal throttling on mid-range mobile devices. The portfolio already showcases a dedicated Three.js project inside the Arcade Lab (`nile-3d`), so the outer portfolio shell should load fast and stay locked at 60 FPS on mobile and desktop alike.
- **Decision:** Build the world as GPU-composited 2.5D parallax layers using crisp pixel art (`.pixelated { image-rendering: pixelated; }`), lightweight SVG/Canvas sprites, Framer Motion transforms, and CSS blend-mode lighting overlays rather than a WebGL canvas.
- **Consequences:**
  - **Pros:** Near-instant first paint, zero WebGL context loss, predictable 60 FPS on mobile browsers via `transform`/`opacity` compositing, small JS bundle, and razor-sharp pixel art at integer scaling.
  - **Cons:** No free-orbit 3D camera; spatial depth must be authored deliberately through parallax speed ratios, atmospheric fog/tint, and foreground silhouettes.

### ADR-002: Deterministic Stage FSM Decoupling Scroll-Scrubbing from Fast-Travel HUD Warps

- **Status:** Accepted
- **Context:** Coupling viewport scroll listeners directly to stage transitions causes race conditions whenever a user clicks a Fast-Travel HUD button mid-scroll (e.g., inertial scroll events fighting a warp animation and snapping back to the previous stage).
- **Decision:** Model all navigation through a pure reducer FSM (`src/engine/stageFsm.ts`) with explicit stages (`'cufe' | 'smart-village' | 'arcade-lab' | 'home'`) and transition modes (`'idle' | 'microbus' | 'shutter' | 'apartment' | 'warp'`). While `transition !== 'idle'`, `scrollLocked` is `true` and incoming `SCROLL_UPDATE` events are ignored until `COMPLETE_TRANSITION` (or `CANCEL_TRANSITION`) returns the machine to `'idle'`.
- **Consequences:**
  - **Pros:** Adjacent scenic transitions (`microbus`, `shutter`, `apartment`) and non-adjacent HUD warps (`warp`) cannot corrupt each other; every state transition is deterministic, testable without a browser, and inspectable in the Dev HUD.
  - **Cons:** Scene transition components must explicitly dispatch `COMPLETE_TRANSITION` (with a bounded timeout/animation callback) so the FSM never stalls in a locked transition state.

### ADR-003: Zero-Bloat Web Audio API Adaptive Chiptune/SFX Engine with Press-Start Autoplay Unlock

- **Status:** Accepted
- **Context:** Bundling MP3/OGG loops and SFX adds megabytes of network payload, introduces decode latency, and still fails silently under modern browser autoplay policies if triggered before a user gesture.
- **Decision:** Synthesize all stage soundtracks and one-shot SFX procedurally via the native Web Audio API (`src/engine/audioEngine.ts`), keeping audio asset payload at `0 KB`. Route square/triangle/noise voices through a warm low-pass filter and dedicated music/SFX gain buses at gentle volume. Gate `AudioContext` creation/resume behind `unlock()`, called from the initial Press-Start interaction, with instant click-free `setMuted(boolean)` control.
- **Consequences:**
  - **Pros:** Zero audio network requests, instant zero-latency SFX (`playCoin`, `playSelect`, `playMicrobusHorn`, `playShutter`, `playPageFlip`, `playWarp`), musical per-stage loop adaptation, and full autoplay-policy compliance.
  - **Cons:** Timbre is intentionally retro 8-bit/16-bit synthesis rather than recorded acoustic instrumentation; lookahead scheduling must cleanly stop on mute/dispose to avoid background CPU wakeups.

### ADR-004: Scenery and Lighting State System (CUFE Sky Blue vs Sunset; World Day vs Night with Volumetric Sun Rays)

- **Status:** Accepted
- **Context:** The CUFE campus reads distinctly in bright Cairo daytime sky blue versus warm golden-hour sunset, while the wider four-stage journey benefits from a global Day vs Night mode (streetlamps, glowing apartment windows, neon arcade signage vs sunlit volumetric rays). Mixing these into a single flat theme enum makes campus sky customization awkward.
- **Decision:** Track two orthogonal lighting dimensions inside the Stage FSM: `cufeSky: 'sky-blue' | 'sunset'` and `worldTime: 'day' | 'night'`. Derive concrete render parameters through `getEffectiveLighting(state)`:
  - When `worldTime === 'day'`, volumetric sun rays are active across outdoor stages, with CUFE switching between crisp sky-blue zenith rays and low-angle warm sunset shafts via `cufeSky`.
  - When `worldTime === 'night'`, volumetric sun rays disable globally, revealing starry skies, cool moon ambient tint, and emissive lamp/window/arcade-neon layers.
- **Consequences:**
  - **Pros:** Users and the Dev HUD can toggle campus sky and global time independently without breaking scene invariants; lighting overlays remain pure CSS gradients/composited layers with negligible frame cost.
  - **Cons:** Every outdoor stage asset needs both daytime lighting compatibility and a clean night ambient/emissive pairing.
