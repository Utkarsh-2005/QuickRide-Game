import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { gameState, getCurrentMission, getCutsceneForMission } from '../state/gameState';
import type { CutsceneDef, DialogueLine } from '../types';
import {
  clearOverlay,
  showCutsceneBubble,
  showIncomingOrderAlert,
} from '../ui/overlay';

interface AmbientPuff {
  rect: Phaser.GameObjects.Rectangle;
  baseX: number;
  baseY: number;
  phase: number;
  rise: number;
}

/**
 * Reusable layered pixel cutscene engine.
 * Rotates backdrops & comic speech-bubble dialogue pools across missions!
 */
export class CutsceneScene extends Phaser.Scene {
  private cutscene!: CutsceneDef;
  private lines: DialogueLine[] = [];
  private lineIdx = 0;
  private orderShown = false;
  private puffs: AmbientPuff[] = [];
  private dust: Phaser.GameObjects.Rectangle[] = [];
  private elapsed = 0;
  private enterKey?: Phaser.Input.Keyboard.Key;
  private spaceKey?: Phaser.Input.Keyboard.Key;
  private canAdvance = true;

  constructor() {
    super('CutsceneScene');
  }

  create(): void {
    const mission = getCurrentMission();
    this.cutscene = getCutsceneForMission(mission);
    const pool = this.cutscene.dialogueSets;
    this.lines = pool[gameState.dialogueCycle % pool.length];
    this.lineIdx = 0;
    this.orderShown = false;
    this.puffs = [];
    this.dust = [];
    this.elapsed = 0;
    this.canAdvance = true;

    this.cameras.main.fadeIn(350, 20, 12, 22);

    const bg = this.add.image(240, 135, this.cutscene.sceneKey).setDisplaySize(480, 270);
    // Gentle cinema pan/zoom
    this.tweens.add({
      targets: bg,
      x: 234,
      scaleX: bg.scaleX * 1.045,
      scaleY: bg.scaleY * 1.045,
      duration: 9000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Warm golden dust motes floating in sunset air
    for (let i = 0; i < 16; i++) {
      const mote = this.add.rectangle(
        Phaser.Math.Between(12, 468),
        Phaser.Math.Between(20, 230),
        2,
        2,
        0xffe4a0,
        Phaser.Math.FloatBetween(0.18, 0.48),
      );
      this.dust.push(mote);
    }

    // Optional steam particles for chai stall scenes
    (this.cutscene.steamAnchor ?? []).forEach((anchor) => {
      for (let i = 0; i < 6; i++) {
        const rect = this.add.rectangle(anchor.x, anchor.y, 3, 3, 0xfff3d6, 0.45);
        this.puffs.push({
          rect,
          baseX: anchor.x,
          baseY: anchor.y,
          phase: i * 0.42,
          rise: 22,
        });
      }
    });

    // Keyboard shortcuts
    this.enterKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.spaceKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.renderCurrentStep();
  }

  private renderCurrentStep(): void {
    const mission = getCurrentMission();
    if (this.lineIdx < this.lines.length) {
      sfx.playBlip();
      const label =
        this.lineIdx === this.lines.length - 1
          ? 'CLICK / ENTER ▸'
          : `NEXT (${this.lineIdx + 1}/${this.lines.length}) ▸`;
      showCutsceneBubble(this.cutscene.locationLabel, this.lines[this.lineIdx], label, () => {
        this.advanceStep();
      });
    } else if (!this.orderShown) {
      this.orderShown = true;
      sfx.playPhoneRing();
      showIncomingOrderAlert(this.cutscene.locationLabel, mission, () => {
        this.acceptOrder();
      });
    }
  }

  private advanceStep(): void {
    if (!this.canAdvance) return;
    if (this.orderShown) {
      this.acceptOrder();
      return;
    }
    this.lineIdx += 1;
    this.renderCurrentStep();
  }

  private acceptOrder(): void {
    if (!this.canAdvance) return;
    this.canAdvance = false;
    sfx.playPickup();
    clearOverlay();
    this.cameras.main.fadeOut(280, 20, 12, 22);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      gameState.timerActive = true;
      this.scene.start('DarkStoreScene');
    });
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.elapsed += dt;

    if (
      (this.enterKey && Phaser.Input.Keyboard.JustDown(this.enterKey)) ||
      (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey))
    ) {
      this.advanceStep();
    }

    this.puffs.forEach((p) => {
      const t = (this.elapsed * 0.72 + p.phase) % 1;
      p.rect.x = p.baseX + Math.sin(this.elapsed * 2.6 + p.phase * 5) * (2 + t * 5);
      p.rect.y = p.baseY - t * p.rise;
      p.rect.setAlpha((1 - t) * 0.5);
    });

    this.dust.forEach((m, i) => {
      m.x += Math.sin(this.elapsed * 0.8 + i) * 6 * dt;
      m.y -= 3 * dt;
      if (m.y < 14) m.y = 232;
      if (m.x > 474) m.x = 12;
      if (m.x < 8) m.x = 468;
    });
  }
}
