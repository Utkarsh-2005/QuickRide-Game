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
  id: 'ananya' | 'rohit' | 'meera' | 'biscuit';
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
];

const STATS_STORAGE_KEY = 'quickride_shift_stats_v1';

interface PersistedStats {
  deliveriesDone: number;
  totalTips: number;
  bestStreak: number;
  unlockedIds: string[];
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
      };
    }
  } catch {
    // ignore storage errors
  }
  return { deliveriesDone: 0, totalTips: 0, bestStreak: 0, unlockedIds: ['biscuit'] };
}

export function saveStats(): void {
  try {
    const payload: PersistedStats = {
      deliveriesDone: gameState.deliveriesDone,
      totalTips: gameState.totalTips,
      bestStreak: gameState.bestStreak,
      unlockedIds: gameState.unlockedNeighbors,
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

export function resetMissionRun(mission: MissionDef): void {
  const prevCutIdx = CUTSCENES.findIndex((c) => c.id === gameState.activeCutsceneId);
  const nextCutIdx = pickRandomIndex(CUTSCENES.length, prevCutIdx);
  const nextCutscene = CUTSCENES[nextCutIdx];
  gameState.activeCutsceneId = nextCutscene.id;

  const convos = getConversationsForCutscene(nextCutscene.id);
  gameState.activeDialogueIndex = convos.length > 0 ? Math.floor(Math.random() * convos.length) : 0;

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
