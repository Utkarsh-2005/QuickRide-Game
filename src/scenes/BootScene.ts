import Phaser from 'phaser';
import { gameState, getCurrentMission, resetMissionRun } from '../state/gameState';
import type { AssetManifest } from '../types';
import { showDev911Menu } from '../ui/overlay';

interface DevTarget {
  scene: string;
  needsTimer?: boolean;
  cutsceneId?: string;
}

const DEV_SCENE_MAP: Record<string, DevTarget> = {
  title: { scene: 'TitleScene' },
  cutscene: { scene: 'CutsceneScene' },
  chai: { scene: 'CutsceneScene', cutsceneId: 'chai_golden' },
  momo: { scene: 'CutsceneScene', cutsceneId: 'momo_date' },
  metro: { scene: 'CutsceneScene', cutsceneId: 'metro_dog' },
  store: { scene: 'DarkStoreScene', needsTimer: true },
  darkstore: { scene: 'DarkStoreScene', needsTimer: true },
  road: { scene: 'TrafficRiderScene', needsTimer: true },
  traffic: { scene: 'TrafficRiderScene', needsTimer: true },
  apartment: { scene: 'ApartmentScene', needsTimer: true },
  clinic: { scene: 'ClinicScene' },
  celebration: { scene: 'CelebrationScene' },
  smoke: { scene: 'SmokeBreakScene' },
  finale: { scene: 'DevFinaleScene' },
  dev: { scene: 'DevFinaleScene' },
};

/**
 * Loads all scenes, portraits, and sprites dynamically from
 * `public/assets/manifest.json` and supports `/dev911/<scene>` jump routes.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    this.load.json('asset_manifest', 'assets/manifest.json');
    this.cameras.main.setBackgroundColor('#1f1520');
  }

  private launchTarget(target: DevTarget): void {
    const mission = getCurrentMission();
    resetMissionRun(mission);
    if (target.cutsceneId) {
      gameState.activeCutsceneId = target.cutsceneId;
    }
    if (target.needsTimer) {
      gameState.timerActive = true;
    }
    this.scene.start(target.scene);
  }

  private handleDevRoute(): boolean {
    const path = window.location.pathname.replace(/\/+$/, '');
    if (!path.startsWith('/dev911')) return false;

    const parts = path.split('/').filter(Boolean); // ['dev911', ...]
    const key = (parts[1] ?? '').toLowerCase();
    const subId = parts[2];

    if (key && DEV_SCENE_MAP[key]) {
      const target = { ...DEV_SCENE_MAP[key] };
      if (key === 'cutscene' && subId) {
        target.cutsceneId = subId;
      }
      this.launchTarget(target);
      return true;
    }

    // `/dev911` with no sub-route opens an interactive quick-jump menu
    showDev911Menu((routeKey) => {
      const target = DEV_SCENE_MAP[routeKey];
      if (target) {
        window.history.replaceState(null, '', `/dev911/${routeKey}`);
        this.launchTarget(target);
      }
    });
    return true;
  }

  create(): void {
    const manifest = this.cache.json.get('asset_manifest') as AssetManifest | undefined;
    if (!manifest) {
      this.scene.start('TitleScene');
      return;
    }

    const loadEntries = (group: Record<string, { key: string; url: string }>) => {
      Object.values(group).forEach((entry) => {
        this.load.image(entry.key, entry.url);
      });
    };

    loadEntries(manifest.scenes);
    loadEntries(manifest.portraits);
    loadEntries(manifest.sprites);

    // Subtle pixel loading bar
    const bar = this.add.rectangle(140, 135, 0, 8, 0xf4b41a).setOrigin(0, 0.5);
    this.add.rectangle(240, 135, 204, 12).setStrokeStyle(2, 0xfff3d6);

    this.load.on('progress', (p: number) => {
      bar.width = 200 * p;
    });

    this.load.once('complete', () => {
      if (!this.handleDevRoute()) {
        this.scene.start('TitleScene');
      }
    });

    this.load.start();
  }
}
