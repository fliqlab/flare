import { config, GUYS, type Guy, type Node, type Timeline, type PUCat, type Rarity, type ResultKey, type Slot } from '../content';
import type { Breakdown } from '../game/scoring';

export interface PUOption { key: string; cat: PUCat; stars: number; itemId: string | null; rolled?: boolean; text?: string; reply?: string; thought?: string; loading?: boolean }
export interface ChoiceView { node: Extract<Node, { t: 'choice' }>; pus: PUOption[]; canRoll: boolean }
export interface DateRun {
  id: string;
  worn: Partial<Record<Slot, string>>;
  freePullDone: boolean;
  rerollUsed: boolean;
  score?: Breakdown;
  liveUrl?: string;
  puUsed: string[];
  look?: { key: string; url: string };   // the latest live render of the current look      // PUOption keys already fired this date
}
export interface Run {
  ep: string;
  queue: Node[];
  img: string | null;          // media code or a live image URL
  line: Node | null;           // say / nar / placeholder / puReply on screen
  choice: ChoiceView | null;
  loc: string | null;
  date: DateRun | null;
  lastDate: { date: Node; result: Node | null } | null;
  fx: { name: string; key: number } | null;
  block: null | 'avatar' | 'styling' | 'reveal' | 'dateprep' | 'pull' | 'memory' | 'split' | 'tutorial' | 'place' | 'timeline' | 'memcard';
  place: { code: string | null; name: string } | null;
  timelineCard: Timeline | null;
  skipping: boolean;
  pull: { kind: 'FREE' | 'PAID' | 'GIFT'; fixed?: string } | null;
  memory: string | null;
  tutorial: string[] | null;
}

export interface Settings {
  muted: boolean;
  live: boolean;
  proxyUrl: string;
  legendaryOnN: number | null;
  forceRarity: Rarity | null;
  forceResult: ResultKey | null;
}

export interface Save {
  v: 2;
  wallet: { gems: number; coins: number };
  chem: Record<Guy, number>;
  stab: number;
  stabVisible: boolean;
  owned: Record<string, { charges: number | null; seen: boolean }>;
  memories: string[];
  lockedMem: string[];           // items pulled before the split: their memories unlock in his timeline
  pity: number;
  totalPulls: number;
  hadLegendary: boolean;
  episodes: Record<string, { done: boolean; best?: ResultKey; score?: number; plays: number }>;
  firstGuy: Guy | null;
  hubIntroDone: boolean;
  basicsGranted: boolean;
  studio: { design: string; owned: string[]; freeUsed: boolean };
  flags: Record<string, number>;
  starterBought: boolean;
  run: Run | null;
  settings: Settings;
  seen: Record<string, boolean>;
  avatar: string | null;          // CGI copy: alicia / nia / rose, picked after the intro
  name: string;                  // what the story calls her (default Alicia)
}

export function newSave(): Save {
  return {
    v: 2,
    wallet: { ...config.wallet },
    chem: Object.fromEntries(GUYS.map((g) => [g, 0])) as Record<Guy, number>,
    stab: config.stability.start,
    stabVisible: false,
    owned: {},
    memories: [],
    lockedMem: [],
    pity: 0,
    totalPulls: 0,
    hadLegendary: false,
    episodes: {},
    firstGuy: null,
    hubIntroDone: false,
    basicsGranted: false,
    studio: { design: '000', owned: [], freeUsed: false },
    flags: {},
    starterBought: false,
    run: null,
    settings: { muted: false, live: true, proxyUrl: config.live.proxyUrl, legendaryOnN: config.testLegendaryOnPull, forceRarity: null, forceResult: null },
    seen: {},
    avatar: null,
    name: 'Alicia',
  };
}
