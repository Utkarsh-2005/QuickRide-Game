import cutscenesData from '../data/cutscenes.json';
import dialoguesData from '../data/dialogues.json';
import missionsData from '../data/missions.json';
import storeItemsData from '../data/storeItems.json';
import type { CutsceneDef, DialogueLine, MissionDef, OrderItem } from '../types';

export const CUTSCENES = cutscenesData as CutsceneDef[];
export const MISSIONS = missionsData as MissionDef[];

type DialogueMap = Record<string, { conversations: DialogueLine[][] } | string>;
const DIALOGUES = dialoguesData as unknown as DialogueMap;

interface StoreCatalog {
  items: Record<string, OrderItem>;
  orderThemes: Record<string, { pool: string[]; count: number }>;
}

const STORE_CATALOG = storeItemsData as StoreCatalog;

const MISSION_THEMES: Record<string, string> = {
  mission_ananya: 'guests_snacks',
  mission_rohit: 'hostel_fuel',
  mission_metro: 'home_kitchen',
  mission_late: 'party_chill',
};

export interface NeighborBio {
  id: 'ananya' | 'rohit' | 'meera' | 'biscuit' | 'kabir';
  name: string;
  tag: string;
  portraitKey?: string;
  initials: string;
  bio: string;
}

export const NEIGHBOR_BIOS: NeighborBio[] = [
  {
    id: 'ananya',
    name: 'Ananya M.',
    tag: 'FLAT 301 / 302',
    portraitKey: 'ananya_urgent',
    initials: 'AM',
    bio: 'Always hosting surprise guests with an empty fridge. Tips well if you beat the doorbell.',
  },
  {
    id: 'rohit',
    name: 'Rohit K.',
    tag: 'FLAT 303 / 304',
    portraitKey: 'rohit_urgent',
    initials: 'RK',
    bio: 'Surviving engineering finals on masala noodles and watered-down coffee. Actually tells you to drive safe.',
  },
  {
    id: 'meera',
    name: 'Meera',
    tag: 'CORNER MOMO CART',
    initials: 'ME',
    bio: 'Still waiting for an evening where Aarav puts his phone on silent. Tired of hearing about house deposits.',
  },
  {
    id: 'biscuit',
    name: 'Biscuit',
    tag: 'RING ROAD PILLAR',
    initials: '🐶',
    bio: 'Sector 4 stray. Never complains about late deliveries, never leaves a 2-star rating.',
  },
  {
    id: 'kabir',
    name: 'Kabir',
    tag: 'KIOSK OUTSIDE STORE',
    initials: 'KB',
    bio: 'Rides the evening shift for a rival app. Same knee pain, same pay cuts, same tea stall.',
  },
];

const STATS_STORAGE_KEY = 'quickride_shift_stats_v1';

interface PersistedStats {
  deliveriesDone: number;
  totalTips: number;
  bestStreak: number;
  unlockedIds: string[];
  cutsceneQueue: string[];
  visitedDialogues: Record<string, number[]>;
  lastCutsceneId: string;
  mainCutscenesSeen: string[];
  finalePlayed: boolean;
}

function loadStats(): PersistedStats {
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedStats>;
      return {
        deliveriesDone: parsed.deliveriesDone ?? 0,
        totalTips: parsed.totalTips ?? 0,
        bestStreak: parsed.bestStreak ?? 0,
        unlockedIds: Array.isArray(parsed.unlockedIds) ? parsed.unlockedIds : ['biscuit'],
        cutsceneQueue: Array.isArray(parsed.cutsceneQueue) ? parsed.cutsceneQueue : [],
        visitedDialogues:
          parsed.visitedDialogues && typeof parsed.visitedDialogues === 'object'
            ? parsed.visitedDialogues
            : {},
        lastCutsceneId: parsed.lastCutsceneId ?? '',
        mainCutscenesSeen: Array.isArray(parsed.mainCutscenesSeen) ? parsed.mainCutscenesSeen : [],
        finalePlayed: Boolean(parsed.finalePlayed),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    deliveriesDone: 0,
    totalTips: 0,
    bestStreak: 0,
    unlockedIds: ['biscuit'],
    cutsceneQueue: [],
    visitedDialogues: {},
    lastCutsceneId: '',
    mainCutscenesSeen: [],
    finalePlayed: false,
  };
}

export function saveStats(): void {
  try {
    const payload: PersistedStats = {
      deliveriesDone: gameState.deliveriesDone,
      totalTips: gameState.totalTips,
      bestStreak: gameState.bestStreak,
      unlockedIds: gameState.unlockedNeighbors,
      cutsceneQueue: gameState.cutsceneQueue,
      visitedDialogues: gameState.visitedDialogues,
      lastCutsceneId: gameState.lastCutsceneId,
      mainCutscenesSeen: gameState.mainCutscenesSeen,
      finalePlayed: gameState.finalePlayed,
    };
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export interface SessionState {
  missionIndex: number;
  activeCutsceneId: string;
  activeDialogueIndex: number;
  cutsceneQueue: string[];
  visitedDialogues: Record<string, number[]>;
  lastCutsceneId: string;
  mainCutscenesSeen: string[];
  finalePlayed: boolean;
  activeOrderItems: OrderItem[];
  timeRemaining: number;
  collectedItemIds: string[];
  bagPacked: boolean;
  nearMissCount: number;
  crashes: number;
  totalTips: number;
  deliveriesDone: number;
  currentStreak: number;
  bestStreak: number;
  unlockedNeighbors: string[];
  timerActive: boolean;
  midCallTriggered: boolean;
}

function pickRandomIndex(length: number, avoidIndex: number): number {
  if (length <= 1) return 0;
  let next = Math.floor(Math.random() * length);
  if (next === avoidIndex) {
    next = (next + 1 + Math.floor(Math.random() * (length - 1))) % length;
  }
  return next;
}

function pickSensibleOrderItems(mission: MissionDef): OrderItem[] {
  const themeKey = MISSION_THEMES[mission.id] ?? 'guests_snacks';
  const theme = STORE_CATALOG.orderThemes[themeKey];
  if (!theme) return mission.orderItems;

  const pool = [...theme.pool];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool
    .slice(0, theme.count)
    .map((id) => STORE_CATALOG.items[id])
    .filter((item): item is OrderItem => Boolean(item));
}

const initial = loadStats();

export const gameState: SessionState = {
  missionIndex: 0,
  activeCutsceneId: CUTSCENES[0].id,
  activeDialogueIndex: 0,
  cutsceneQueue: initial.cutsceneQueue,
  visitedDialogues: initial.visitedDialogues,
  lastCutsceneId: initial.lastCutsceneId,
  mainCutscenesSeen: initial.mainCutscenesSeen,
  finalePlayed: initial.finalePlayed,
  activeOrderItems: MISSIONS[0].orderItems,
  timeRemaining: 75,
  collectedItemIds: [],
  bagPacked: false,
  nearMissCount: 0,
  crashes: 0,
  totalTips: initial.totalTips,
  deliveriesDone: initial.deliveriesDone,
  currentStreak: 0,
  bestStreak: initial.bestStreak,
  unlockedNeighbors: initial.unlockedIds,
  timerActive: false,
  midCallTriggered: false,
};

export function unlockNeighbor(id: NeighborBio['id']): void {
  if (!gameState.unlockedNeighbors.includes(id)) {
    gameState.unlockedNeighbors.push(id);
    saveStats();
  }
}

export function recordMainCutsceneSeen(cutsceneId: string): void {
  if (
    CUTSCENES.some((c) => c.id === cutsceneId) &&
    !gameState.mainCutscenesSeen.includes(cutsceneId)
  ) {
    gameState.mainCutscenesSeen.push(cutsceneId);
    saveStats();
  }
}

export function shouldTriggerFinaleCelebration(): boolean {
  const validSeen = gameState.mainCutscenesSeen.filter((id) =>
    CUTSCENES.some((c) => c.id === id),
  );
  return !gameState.finalePlayed && validSeen.length >= CUTSCENES.length;
}

export function markFinalePlayed(): void {
  gameState.finalePlayed = true;
  saveStats();
}

export function recordDeliveryResult(onTime: boolean, tipEarned: number): void {
  gameState.totalTips += tipEarned;
  gameState.deliveriesDone += 1;
  if (onTime) {
    gameState.currentStreak += 1;
    if (gameState.currentStreak > gameState.bestStreak) {
      gameState.bestStreak = gameState.currentStreak;
    }
  } else {
    gameState.currentStreak = 0;
  }
  saveStats();
}

export function getCurrentMission(): MissionDef {
  const base = MISSIONS[gameState.missionIndex % MISSIONS.length];
  return {
    ...base,
    orderItems: gameState.activeOrderItems,
  };
}

export function getCutsceneForMission(_mission: MissionDef): CutsceneDef {
  return CUTSCENES.find((c) => c.id === gameState.activeCutsceneId) ?? CUTSCENES[0];
}

export function getConversationsForCutscene(cutsceneId: string): DialogueLine[][] {
  const entry = DIALOGUES[cutsceneId];
  if (entry && typeof entry !== 'string' && entry.conversations.length > 0) {
    return entry.conversations;
  }
  const fallback = CUTSCENES.find((c) => c.id === cutsceneId);
  return fallback?.dialogueSets ?? [];
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getUnvisitedDialogueIndices(cutsceneId: string): number[] {
  const convos = getConversationsForCutscene(cutsceneId);
  const visited = new Set(gameState.visitedDialogues[cutsceneId] ?? []);
  const unvisited: number[] = [];
  for (let i = 0; i < convos.length; i++) {
    if (!visited.has(i)) unvisited.push(i);
  }
  return unvisited;
}

function drawNextCutsceneAndDialogue(): { cutsceneId: string; dialogueIndex: number } {
  // Keep only queued cutscenes that still have unvisited dialogues
  gameState.cutsceneQueue = gameState.cutsceneQueue.filter(
    (id) => getUnvisitedDialogueIndices(id).length > 0,
  );

  // If the current round's queue is empty, build a fresh shuffled round of remaining cutscenes
  if (gameState.cutsceneQueue.length === 0) {
    let available = CUTSCENES.map((c) => c.id).filter(
      (id) => getUnvisitedDialogueIndices(id).length > 0,
    );

    // Every dialogue in every cutscene has been visited -> reset to a blank slate!
    if (available.length === 0) {
      gameState.visitedDialogues = {};
      available = CUTSCENES.map((c) => c.id);
    }

    const shuffled = shuffleArray(available);
    // Avoid repeating the exact last cutscene right across a round boundary
    if (shuffled.length > 1 && shuffled[0] === gameState.lastCutsceneId) {
      const swapIdx = 1 + Math.floor(Math.random() * (shuffled.length - 1));
      [shuffled[0], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[0]];
    }
    gameState.cutsceneQueue = shuffled;
  }

  const cutsceneId = gameState.cutsceneQueue.shift() ?? CUTSCENES[0].id;
  gameState.lastCutsceneId = cutsceneId;

  const unvisited = getUnvisitedDialogueIndices(cutsceneId);
  const dialogueIndex =
    unvisited.length > 0
      ? unvisited[Math.floor(Math.random() * unvisited.length)]
      : 0;

  if (!gameState.visitedDialogues[cutsceneId]) {
    gameState.visitedDialogues[cutsceneId] = [];
  }
  if (!gameState.visitedDialogues[cutsceneId].includes(dialogueIndex)) {
    gameState.visitedDialogues[cutsceneId].push(dialogueIndex);
  }

  saveStats();
  return { cutsceneId, dialogueIndex };
}

export function resetMissionRun(mission: MissionDef): void {
  const { cutsceneId, dialogueIndex } = drawNextCutsceneAndDialogue();
  gameState.activeCutsceneId = cutsceneId;
  gameState.activeDialogueIndex = dialogueIndex;

  gameState.activeOrderItems = pickSensibleOrderItems(mission);
  gameState.timeRemaining = mission.timeLimitSec;
  gameState.collectedItemIds = [];
  gameState.bagPacked = false;
  gameState.nearMissCount = 0;
  gameState.crashes = 0;
  gameState.timerActive = false;
  gameState.midCallTriggered = false;
}

export function advanceMission(): void {
  gameState.missionIndex = pickRandomIndex(MISSIONS.length, gameState.missionIndex);
}
