import cutscenesData from '../data/cutscenes.json';
import missionsData from '../data/missions.json';
import type { CutsceneDef, MissionDef } from '../types';

export const CUTSCENES = cutscenesData as CutsceneDef[];
export const MISSIONS = missionsData as MissionDef[];

export interface SessionState {
  missionIndex: number;
  dialogueCycle: number;
  timeRemaining: number;
  collectedItemIds: string[];
  bagPacked: boolean;
  nearMissCount: number;
  crashes: number;
  totalTips: number;
  deliveriesDone: number;
  timerActive: boolean;
  midCallTriggered: boolean;
}

export const gameState: SessionState = {
  missionIndex: 0,
  dialogueCycle: 0,
  timeRemaining: 75,
  collectedItemIds: [],
  bagPacked: false,
  nearMissCount: 0,
  crashes: 0,
  totalTips: 0,
  deliveriesDone: 0,
  timerActive: false,
  midCallTriggered: false,
};

export function getCurrentMission(): MissionDef {
  return MISSIONS[gameState.missionIndex % MISSIONS.length];
}

export function getCutsceneForMission(mission: MissionDef): CutsceneDef {
  return CUTSCENES.find((c) => c.id === mission.cutsceneId) ?? CUTSCENES[0];
}

export function resetMissionRun(mission: MissionDef): void {
  gameState.timeRemaining = mission.timeLimitSec;
  gameState.collectedItemIds = [];
  gameState.bagPacked = false;
  gameState.nearMissCount = 0;
  gameState.crashes = 0;
  gameState.timerActive = false;
  gameState.midCallTriggered = false;
}

export function advanceMission(): void {
  gameState.missionIndex = (gameState.missionIndex + 1) % MISSIONS.length;
  gameState.dialogueCycle += 1;
}
