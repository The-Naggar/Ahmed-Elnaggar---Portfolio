import type { StageId } from '../engine/stageFsm';

export interface ProfileData {
  readonly name: string;
  readonly role: string;
  readonly location: string;
  readonly email: string;
  readonly phone: string;
  readonly linkedinUrl: string;
  readonly linkedinHandle: string;
  readonly githubUrl: string;
  readonly githubHandle: string;
  readonly cvUrl: string;
}

export interface EducationData {
  readonly stage: Extract<StageId, 'cufe'>;
  readonly institution: string;
  readonly shortName: string;
  readonly degree: string;
  readonly period: string;
  readonly recognition: {
    readonly title: string;
    readonly rank: string;
    readonly date: string;
  };
  readonly coursework: readonly string[];
}

export interface CourseItem {
  readonly id: string;
  readonly stage: Extract<StageId, 'cufe'>;
  readonly title: string;
  readonly provider: string;
  readonly detail?: string;
  readonly year: string;
}

export interface ExperienceItem {
  readonly id: string;
  readonly stage: Extract<StageId, 'smart-village'>;
  readonly role: string;
  readonly organization: string;
  readonly period: string;
  readonly projectName?: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly stack: readonly string[];
}

export type ProjectId =
  | 'systolic'
  | 'bitboy'
  | 'tritrack'
  | 'scheduler'
  | 'cv-signs'
  | 'peerspace'
  | 'nile-3d';

export type ArcadeWidgetType =
  | 'systolic-array'
  | 'bitboy-console'
  | 'tritrack-vision'
  | 'os-scheduler'
  | 'cv-sign-pipeline'
  | 'peerspace-board'
  | 'nile-scene';

export interface ProjectMetric {
  readonly label: string;
  readonly value: string;
}

export type ArchNodeLayer = 'input' | 'control' | 'compute' | 'memory' | 'output';

export interface ArchNode {
  readonly id: string;
  readonly label: string;
  readonly sublabel?: string;
  readonly layer: ArchNodeLayer;
  readonly x: number;
  readonly y: number;
}

export interface ArchEdge {
  readonly from: string;
  readonly to: string;
  readonly label?: string;
  readonly dashed?: boolean;
}

export interface EngineeringTradeoff {
  readonly decision: string;
  readonly alternative: string;
  readonly rationale: string;
}

export interface ArcadeProject {
  readonly id: ProjectId;
  readonly stage: Extract<StageId, 'arcade-lab'>;
  readonly title: string;
  readonly subtitle: string;
  readonly summary: string;
  readonly metrics: readonly ProjectMetric[];
  readonly stack: readonly string[];
  readonly githubUrl: string | null;
  readonly liveUrl: string | null;
  readonly widgetType: ArcadeWidgetType;
  readonly archNodes: readonly ArchNode[];
  readonly archEdges: readonly ArchEdge[];
  readonly tradeoffs: readonly EngineeringTradeoff[];
  readonly games?: readonly string[];
}

export type SkillCategoryId =
  | 'languages'
  | 'frontend'
  | 'backend-ml'
  | 'systems-tools';

export interface SkillGroup {
  readonly id: SkillCategoryId;
  readonly title: string;
  readonly items: readonly string[];
}

export interface PortfolioData {
  readonly profile: ProfileData;
  readonly education: EducationData;
  readonly courses: readonly CourseItem[];
  readonly experience: readonly ExperienceItem[];
  readonly projects: readonly ArcadeProject[];
  readonly skills: readonly SkillGroup[];
}

export const CV_DRIVE_URL =
  'https://drive.google.com/file/d/1GSoTOC1qUOiBGyB4D4MUAXIkznDrNUcq/view?usp=drive_link';

export const BITBOY_GAMES = [
  'Dino',
  'Pong',
  'Snake',
  'Maze',
  'Aim Trainer',
  'Tic Tac Toe',
  'Snake & Ladder',
  'Memory Game',
] as const;

export const PORTFOLIO_DATA: PortfolioData = {
  profile: {
    name: 'Ahmed Elnagar',
    role: 'Computer Engineering Student — Systems, Silicon & Full-Stack',
    location: 'Cairo, Egypt',
    email: 'naggar.ahm@gmail.com',
    phone: '+201119041533',
    linkedinUrl: 'https://www.linkedin.com/in/ahmed-elnagar01/',
    linkedinHandle: 'linkedin.com/in/ahmed-elnagar01',
    githubUrl: 'https://github.com/The-Naggar',
    githubHandle: 'github.com/The-Naggar',
    cvUrl: CV_DRIVE_URL,
  },

  education: {
    stage: 'cufe',
    institution: 'Cairo University — Faculty of Engineering',
    shortName: 'CUFE',
    degree: 'B.Sc. in Computer Engineering',
    period: 'Sept 2023 – May 2028',
    recognition: {
      title: "Dean's Recognition List",
      rank: 'Top 60 / 2,000',
      date: 'Oct 2025',
    },
    coursework: [
      'Digital Design & VLSI',
      'Computer Architecture',
      'Operating Systems',
      'Embedded Systems & Microprocessors',
      'Data Structures & Algorithms',
      'Computer Vision',
      'Software Engineering',
      'Database Systems',
    ],
  },

  courses: [
    {
      id: 'gci-tokyo',
      stage: 'cufe',
      title: 'GCI World',
      provider: 'University of Tokyo',
      detail: 'Matsuo-Iwasawa Lab',
      year: '2025',
    },
    {
      id: 'depi-web',
      stage: 'cufe',
      title: 'Web Development',
      provider: 'DEPI',
      detail: 'Digital Egypt Pioneers Initiative',
      year: '2025',
    },
    {
      id: 'cs50-harvard',
      stage: 'cufe',
      title: 'CS50',
      provider: 'Harvard University',
      detail: 'Introduction to Computer Science',
      year: '2024',
    },
    {
      id: 'udemy-js',
      stage: 'cufe',
      title: 'JavaScript',
      provider: 'Udemy',
      detail: 'Modern JavaScript & Async Patterns',
      year: '2025',
    },
  ],

  experience: [
    {
      id: 'ogtech-intern',
      stage: 'smart-village',
      role: 'Software Engineering Intern',
      organization: 'OGTech',
      period: 'Aug 2026',
      projectName: 'NurseryLink',
      summary:
        'Architected the system design and owned the entire frontend engineering of NurseryLink—a multi-role web platform unifying Admin, Teacher, and Parent workflows.',
      highlights: [
        'Architected the end-to-end system design, role-based access boundaries, and client-server data flow across Admin, Teacher, and Parent portals.',
        'Owned the full frontend architecture and implementation using React, TypeScript, Vite, and shadcn/ui with a modular, reusable component system.',
        'Engineered typed REST API integration, state management, and real-time operational workflows for attendance, parent updates, and nursery management.',
      ],
      stack: [
        'System Design',
        'Frontend Architecture',
        'React',
        'TypeScript',
        'Vite',
        'shadcn/ui',
        'REST APIs',
      ],
    },
    {
      id: 'cuert-autonomous',
      stage: 'smart-village',
      role: 'Path Planning Team Member',
      organization: 'CUERT Autonomous (Cairo University Eco-Racing Team)',
      period: 'Active',
      summary:
        'Developing autonomous robotics path planning and motion control pipelines for Cairo University Eco-Racing Team.',
      highlights: [
        'Designed track-constrained trajectory planning and spline/waypoint tracking logic.',
        'Implemented motion-control interfaces bridging perception outputs to vehicle actuation.',
        'Validated path stability across tight-curvature autonomous racing scenarios.',
      ],
      stack: ['C++', 'Python', 'Path Planning', 'Motion Control', 'Autonomous Robotics'],
    },
  ],

  projects: [
    {
      id: 'systolic',
      stage: 'arcade-lab',
      title: 'Systolic 2D Convolution Accelerator',
      subtitle: 'RTL-to-GDSII Sky130A 130nm ASIC',
      summary:
        'Custom Verilog 2D convolution systolic array hardened through LibreLane and OpenROAD on the Sky130A 130nm PDK with OpenRAM scratchpads and Icarus Verilog verification.',
      metrics: [
        { label: 'Process Node', value: 'Sky130A 130nm' },
        { label: 'Flow', value: 'LibreLane / OpenROAD' },
        { label: 'Memory', value: 'OpenRAM SRAM' },
        { label: 'Verification', value: 'Icarus Verilog' },
      ],
      stack: [
        'Verilog',
        'Sky130A 130nm',
        'LibreLane',
        'OpenROAD',
        'OpenRAM',
        'Icarus Verilog',
      ],
      githubUrl: null,
      liveUrl: 'https://systolic-accelerator-showcase.vercel.app',
      widgetType: 'systolic-array',
      archNodes: [
        { id: 'ifmap', label: 'OpenRAM IFMAP', sublabel: 'Input SRAM', layer: 'memory', x: 12, y: 30 },
        { id: 'weights', label: 'Weight Buffer', sublabel: 'Kernel Bank', layer: 'memory', x: 12, y: 74 },
        { id: 'ctrl', label: 'FSM Controller', sublabel: 'Address Gen', layer: 'control', x: 50, y: 18 },
        { id: 'array', label: 'PE Systolic Grid', sublabel: 'MAC Array', layer: 'compute', x: 50, y: 60 },
        { id: 'ofmap', label: 'OFMAP Accumulator', sublabel: 'Output Bus', layer: 'output', x: 86, y: 60 },
      ],
      archEdges: [
        { from: 'ifmap', to: 'array', label: 'skewed rows' },
        { from: 'weights', to: 'array', label: 'stationary/stream' },
        { from: 'ctrl', to: 'array', label: 'valid/flush', dashed: true },
        { from: 'array', to: 'ofmap', label: 'partial sums' },
      ],
      tradeoffs: [
        {
          decision: 'Local neighbor-to-neighbor PE dataflow over broadcast bus',
          alternative: 'Global fanout MAC tree',
          rationale:
            'Keeps routing short for Sky130A timing closure and amortizes OpenRAM reads across neighboring PEs.',
        },
        {
          decision: 'On-chip OpenRAM macros with explicit stall-free scheduling',
          alternative: 'Register-file synthesis from flip-flops',
          rationale:
            'Cuts standard-cell area and power dramatically while matching deterministic systolic timing.',
        },
      ],
    },
    {
      id: 'bitboy',
      stage: 'arcade-lab',
      title: 'Bitboy Handheld Console',
      subtitle: 'Bare-Metal STM32F103C8T6 + 8 Games',
      summary:
        'Custom bare-metal handheld game console running on STM32F103C8T6 in ARM Assembly and C, driving a 3.5" TFT display with 8 built-in playable games.',
      metrics: [
        { label: 'MCU', value: 'STM32F103C8T6' },
        { label: 'Display', value: '3.5" TFT' },
        { label: 'Library', value: '8 Built-in Games' },
        { label: 'Language', value: 'ARM Assembly + C' },
      ],
      stack: ['STM32F103C8T6', 'ARM Assembly', 'C', '3.5" TFT', 'Bare-Metal GPIO'],
      githubUrl: 'https://github.com/Ali-Said1/Bitboy',
      liveUrl: null,
      widgetType: 'bitboy-console',
      games: BITBOY_GAMES,
      archNodes: [
        { id: 'buttons', label: 'D-Pad & Buttons', sublabel: 'GPIO Input', layer: 'input', x: 9, y: 26 },
        { id: 'launcher', label: 'Menu Launcher', sublabel: '8-Game ROM', layer: 'control', x: 9, y: 74 },
        { id: 'engine', label: 'ARM/C Game Loop', sublabel: 'STM32F103', layer: 'compute', x: 36, y: 50 },
        { id: 'tft-drv', label: 'Parallel TFT Driver', sublabel: 'Dirty-Rect Push', layer: 'memory', x: 63, y: 50 },
        { id: 'screen', label: '3.5" TFT LCD', sublabel: 'Frame Output', layer: 'output', x: 90, y: 50 },
      ],
      archEdges: [
        { from: 'buttons', to: 'engine', label: 'debounced poll' },
        { from: 'launcher', to: 'engine', label: 'dispatch game' },
        { from: 'engine', to: 'tft-drv', label: 'draw primitives' },
        { from: 'tft-drv', to: 'screen', label: 'pixel bus' },
      ],
      tradeoffs: [
        {
          decision: 'Dirty-region rendering directly to the TFT controller',
          alternative: 'Full-screen RAM framebuffer',
          rationale:
            'STM32F103C8T6 has only 20 KB SRAM, making a full 3.5" RGB565 framebuffer impossible without external RAM.',
        },
        {
          decision: 'ARM Assembly routines for hot TFT/timing loops alongside C game logic',
          alternative: 'HAL-only C implementation',
          rationale:
            'Delivers crisp frame updates and tight register control without sacrificing maintainability across 8 games.',
        },
      ],
    },
    {
      id: 'tritrack',
      stage: 'arcade-lab',
      title: 'Tri-Track Automated Lecture Tracking',
      subtitle: 'Edge YOLOv8 + ESP32 Pan-Tilt Rig',
      summary:
        'Automated lecture camera system combining on-device YOLOv8 TFLite instructor detection in Flutter with low-latency UDP pan-tilt tracking on ESP32 and FFmpeg lecture recording.',
      metrics: [
        { label: 'Vision', value: 'YOLOv8 TFLite' },
        { label: 'App', value: 'Flutter / Dart' },
        { label: 'Hardware', value: 'ESP32 via UDP' },
        { label: 'Media', value: 'FFmpeg Pipeline' },
      ],
      stack: ['Flutter', 'Dart', 'YOLOv8 TFLite', 'ESP32', 'UDP', 'FFmpeg'],
      githubUrl: 'https://github.com/Tri-Track',
      liveUrl: null,
      widgetType: 'tritrack-vision',
      archNodes: [
        { id: 'cam', label: 'Phone Camera', sublabel: 'Live Frames', layer: 'input', x: 9, y: 50 },
        { id: 'yolo', label: 'YOLOv8 TFLite', sublabel: 'On-Device Detect', layer: 'compute', x: 36, y: 26 },
        { id: 'pid', label: 'Tracking Controller', sublabel: 'Error -> Angles', layer: 'control', x: 64, y: 26 },
        { id: 'esp', label: 'ESP32 Rig', sublabel: 'UDP Servo PWM', layer: 'output', x: 90, y: 26 },
        { id: 'ffmpeg', label: 'FFmpeg Encoder', sublabel: 'Lecture Export', layer: 'output', x: 36, y: 74 },
      ],
      archEdges: [
        { from: 'cam', to: 'yolo', label: 'YUV frames' },
        { from: 'yolo', to: 'pid', label: 'bbox centroid' },
        { from: 'pid', to: 'esp', label: 'UDP packets' },
        { from: 'cam', to: 'ffmpeg', label: 'video stream', dashed: true },
      ],
      tradeoffs: [
        {
          decision: 'UDP datagrams between Flutter host and ESP32 servos',
          alternative: 'TCP/HTTP control requests',
          rationale:
            'Eliminates head-of-line blocking so stale pan-tilt commands are dropped instead of causing tracking overshoot.',
        },
        {
          decision: 'On-device TFLite inference inside Flutter mobile hardware',
          alternative: 'Dedicated cloud GPU or Raspberry Pi vision stack',
          rationale:
            'Cuts hardware BOM cost for classrooms while maintaining responsive real-time instructor lock.',
        },
      ],
    },
    {
      id: 'scheduler',
      stage: 'arcade-lab',
      title: 'OS Process Scheduler Simulator',
      subtitle: 'Multi-Algorithm Kernel + NRU Demand Paging',
      summary:
        'Multi-process C operating system simulator featuring HPF, Round-Robin, and Distributed FCFS with work-stealing, an NRU demand-paging MMU, and System V IPC synchronization.',
      metrics: [
        { label: 'Schedulers', value: 'HPF / RR / Dist-FCFS' },
        { label: 'Load Balance', value: 'Work-Stealing' },
        { label: 'Memory', value: 'NRU Demand-Paging' },
        { label: 'IPC', value: 'System V IPC (C)' },
      ],
      stack: [
        'C',
        'HPF / RR / Distributed FCFS',
        'Work-Stealing',
        'NRU Demand-Paging MMU',
        'System V IPC',
      ],
      githubUrl: 'https://github.com/The-Naggar/os-process-scheduler',
      liveUrl: null,
      widgetType: 'os-scheduler',
      archNodes: [
        { id: 'gen', label: 'Process Generator', sublabel: 'Arrival Stream', layer: 'input', x: 10, y: 50 },
        { id: 'ipc', label: 'System V IPC', sublabel: 'MsgQ / Shm / Sem', layer: 'control', x: 36, y: 50 },
        { id: 'sched', label: 'Scheduler Core', sublabel: 'HPF · RR · Steal', layer: 'compute', x: 62, y: 50 },
        { id: 'mmu', label: 'NRU Paging MMU', sublabel: 'Page Table + Swap', layer: 'memory', x: 89, y: 26 },
        { id: 'metrics', label: 'Trace & Metrics', sublabel: 'WTA / Utilization', layer: 'output', x: 89, y: 74 },
      ],
      archEdges: [
        { from: 'gen', to: 'ipc', label: 'enqueue PCB' },
        { from: 'ipc', to: 'sched', label: 'clock ticks' },
        { from: 'sched', to: 'mmu', label: 'alloc / fault' },
        { from: 'sched', to: 'metrics', label: 'context log' },
      ],
      tradeoffs: [
        {
          decision: 'Distributed per-core queues with work-stealing for FCFS',
          alternative: 'Single global mutex-locked ready queue',
          rationale:
            'Models multi-core locality while preventing core starvation when bursty jobs cluster on one worker.',
        },
        {
          decision: 'NRU (Not Recently Used) page replacement with referenced/modified bits',
          alternative: 'Exact LRU timestamp tracking on every access',
          rationale:
            'Matches practical hardware MMU bit-clearing overheads with O(1) page-class bucketing.',
        },
      ],
    },
    {
      id: 'cv-signs',
      stage: 'arcade-lab',
      title: 'Classical CV Traffic Sign Detection',
      subtitle: 'Explainable Non-DL Pipeline on GTSRB',
      summary:
        'Classical computer vision and machine learning pipeline built on the German Traffic Sign Recognition Benchmark (GTSRB) with an interactive showcase.',
      metrics: [
        { label: 'Dataset', value: 'GTSRB' },
        { label: 'Paradigm', value: 'Classical CV + ML' },
        { label: 'Focus', value: 'Explainable Features' },
        { label: 'Demo', value: 'Live Web App' },
      ],
      stack: [
        'Python',
        'OpenCV',
        'Classical CV',
        'Feature Extraction',
        'Machine Learning',
        'GTSRB',
      ],
      githubUrl: 'https://github.com/The-Naggar/Classical_CV_Sign_Detection',
      liveUrl: 'https://gtsrd-project.vercel.app',
      widgetType: 'cv-sign-pipeline',
      archNodes: [
        { id: 'img', label: 'Road Scene', sublabel: 'GTSRB Input', layer: 'input', x: 9, y: 50 },
        { id: 'seg', label: 'Color / Shape ROI', sublabel: 'HSV + Contours', layer: 'control', x: 36, y: 50 },
        { id: 'feat', label: 'Descriptor Bank', sublabel: 'HOG / Geometry', layer: 'compute', x: 63, y: 50 },
        { id: 'clf', label: 'ML Classifier', sublabel: 'Sign Prediction', layer: 'output', x: 90, y: 50 },
      ],
      archEdges: [
        { from: 'img', to: 'seg', label: 'illumination norm' },
        { from: 'seg', to: 'feat', label: 'cropped ROIs' },
        { from: 'feat', to: 'clf', label: 'feature vector' },
      ],
      tradeoffs: [
        {
          decision: 'Handcrafted color/shape segmentation + gradient descriptors',
          alternative: 'End-to-end deep CNN detector',
          rationale:
            'Keeps every failure mode inspectable stage-by-stage and runs on CPU without GPU weights.',
        },
        {
          decision: 'HSV color-space thresholding with morphological cleanup',
          alternative: 'Raw RGB thresholding',
          rationale:
            'Improves robustness under shadow and outdoor daylight shifts across GTSRB road lighting.',
        },
      ],
    },
    {
      id: 'peerspace',
      stage: 'arcade-lab',
      title: 'PeerSpace Academic Collaboration Platform',
      subtitle: 'Full-Stack Student Workspace',
      summary:
        'Full-stack academic collaboration platform enabling students to organize courses, share resources, and collaborate through typed React/Next.js views backed by Node.js REST APIs.',
      metrics: [
        { label: 'Frontend', value: 'Next.js + React' },
        { label: 'Backend', value: 'Node.js REST APIs' },
        { label: 'Language', value: 'TypeScript' },
        { label: 'Status', value: 'Live Deployed' },
      ],
      stack: ['TypeScript', 'React', 'Next.js', 'Node.js', 'REST APIs'],
      githubUrl: 'https://github.com/The-Naggar/PeerSpace',
      liveUrl: 'https://peer-space-mocha.vercel.app',
      widgetType: 'peerspace-board',
      archNodes: [
        { id: 'ui', label: 'Next.js Client', sublabel: 'React + TS', layer: 'input', x: 13, y: 50 },
        { id: 'api', label: 'Node.js REST API', sublabel: 'Auth & Routes', layer: 'control', x: 50, y: 26 },
        { id: 'collab', label: 'Workspace Modules', sublabel: 'Courses & Feeds', layer: 'compute', x: 50, y: 74 },
        { id: 'store', label: 'Persistence Layer', sublabel: 'Structured Data', layer: 'memory', x: 87, y: 26 },
      ],
      archEdges: [
        { from: 'ui', to: 'api', label: 'typed JSON' },
        { from: 'ui', to: 'collab', label: 'client state', dashed: true },
        { from: 'api', to: 'store', label: 'CRUD queries' },
      ],
      tradeoffs: [
        {
          decision: 'Explicit REST API boundary with shared TypeScript contracts',
          alternative: 'Tightly coupled monolithic server templates',
          rationale:
            'Decouples frontend iteration from backend data models and simplifies testing across collaboration flows.',
        },
        {
          decision: 'Next.js routing with modular feature components',
          alternative: 'Unstructured SPA without route boundaries',
          rationale:
            'Keeps course dashboards, discussions, and shared resources cleanly isolated as the platform grows.',
        },
      ],
    },
    {
      id: 'nile-3d',
      stage: 'arcade-lab',
      title: 'Interactive 3D Nile Portfolio',
      subtitle: '60 FPS Zero-GC Three.js / R3F World',
      summary:
        'Interactive 3D Nile-themed portfolio built with React, TypeScript, Three.js, React Three Fiber, React Spring, and Zustand, engineered for steady 60 FPS with zero per-frame GC allocations.',
      metrics: [
        { label: 'Frame Target', value: '60 FPS Zero-GC' },
        { label: '3D Stack', value: 'Three.js + R3F' },
        { label: 'State', value: 'Zustand' },
        { label: 'Motion', value: 'React Spring' },
      ],
      stack: [
        'React',
        'TypeScript',
        'Three.js',
        'React Three Fiber',
        'React Spring',
        'Zustand',
      ],
      githubUrl: 'https://github.com/The-Naggar/Ahmed-Elnaggar-Portfolio',
      liveUrl: 'https://ahmed-elnaggar-portfolio.vercel.app',
      widgetType: 'nile-scene',
      archNodes: [
        { id: 'store', label: 'Zustand Store', sublabel: 'Scene State', layer: 'control', x: 13, y: 26 },
        { id: 'spring', label: 'React Spring', sublabel: 'Camera / Transitions', layer: 'control', x: 13, y: 74 },
        { id: 'loop', label: 'R3F useFrame', sublabel: 'Zero-GC Scratchpad', layer: 'compute', x: 51, y: 50 },
        { id: 'webgl', label: 'Three.js Canvas', sublabel: '60 FPS Nile Scene', layer: 'output', x: 87, y: 50 },
      ],
      archEdges: [
        { from: 'store', to: 'loop', label: 'transient read' },
        { from: 'spring', to: 'loop', label: 'interpolated pose' },
        { from: 'loop', to: 'webgl', label: 'mutated transforms' },
      ],
      tradeoffs: [
        {
          decision: 'Pre-allocated Vector3/Matrix4 scratch objects + Zustand transient subscriptions',
          alternative: 'React setState updates inside requestAnimationFrame',
          rationale:
            'Eliminates garbage-collection pauses and React reconciliation overhead to hold 60 FPS smoothly.',
        },
        {
          decision: 'Declarative R3F scene graph paired with imperative frame mutations',
          alternative: 'Pure vanilla Three.js boilerplate',
          rationale:
            'Combines clean React composition for UI overlays with raw Three.js frame-loop performance.',
        },
      ],
    },
  ],

  skills: [
    {
      id: 'languages',
      title: 'Languages',
      items: [
        'C',
        'C++',
        'TypeScript',
        'JavaScript',
        'Python',
        'Verilog',
        'ARM Assembly',
        'Dart',
        'SQL',
      ],
    },
    {
      id: 'frontend',
      title: 'Frontend',
      items: [
        'React',
        'Next.js',
        'Vite',
        'Tailwind CSS',
        'Framer Motion',
        'shadcn/ui',
        'Three.js',
        'React Three Fiber',
        'React Spring',
        'Zustand',
      ],
    },
    {
      id: 'backend-ml',
      title: 'Backend & ML',
      items: [
        'Node.js',
        'REST APIs',
        'Flutter',
        'YOLOv8 TFLite',
        'OpenCV',
        'Classical CV & ML',
        'FFmpeg',
        'UDP Networking',
      ],
    },
    {
      id: 'systems-tools',
      title: 'Systems & Tools',
      items: [
        'Sky130A 130nm',
        'LibreLane',
        'OpenROAD',
        'OpenRAM',
        'Icarus Verilog',
        'STM32F103C8T6',
        'System V IPC',
        'Autonomous Path Planning',
        'Git & Linux',
      ],
    },
  ],
};

export function getProjectById(id: ProjectId): ArcadeProject {
  const found = PORTFOLIO_DATA.projects.find((project) => project.id === id);
  if (!found) {
    throw new Error(`Unknown project id: ${id}`);
  }
  return found;
}
