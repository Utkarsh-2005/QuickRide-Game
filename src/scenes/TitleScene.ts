import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { gameState, getCurrentMission, resetMissionRun } from '../state/gameState';
import { clearOverlay, showTitleOverlay } from '../ui/overlay';

interface SteamPuff {
  g: Phaser.GameObjects.Rectangle;
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
}

export class TitleScene extends Phaser.Scene {
  private puffs: SteamPuff[] = [];
  private bulbGlow!: Phaser.GameObjects.Arc;
  private elapsed = 0;

  constructor() {
    super('TitleScene');
  }

  create(): void {
    this.puffs = [];
    this.elapsed = 0;
    this.cameras.main.fadeIn(350, 24, 14, 22);

    const bg = this.add.image(240, 135, 'chai_tapri').setDisplaySize(480, 270);
    // Gentle slow breathing zoom on the golden-hour tapri
    this.tweens.add({
      targets: bg,
      scaleX: bg.scaleX * 1.035,
      scaleY: bg.scaleY * 1.035,
      duration: 6000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Warm hanging bulb halo
    this.bulbGlow = this.add.circle(171, 101, 22, 0xffd07a, 0.22);

    // Rising pixel steam from kettle & chai glass
    const anchors = [
      { x: 124, y: 118 },
      { x: 284, y: 154 },
    ];
    anchors.forEach((a) => {
      for (let i = 0; i < 6; i++) {
        const rect = this.add.rectangle(a.x, a.y, 3, 3, 0xfff3d6, 0.45);
        this.puffs.push({
          g: rect,
          baseX: a.x,
          baseY: a.y,
          phase: i * 0.45,
          speed: 14 + i * 2,
        });
      }
    });

    showTitleOverlay(gameState.deliveriesDone, gameState.totalTips, () => {
      sfx.unlock();
      sfx.playPickup();
      const mission = getCurrentMission();
      resetMissionRun(mission);
      clearOverlay();
      this.scene.start('CutsceneScene');
    });
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.elapsed += dt;

    this.bulbGlow.setAlpha(0.18 + Math.sin(this.elapsed * 5.2) * 0.04);
    this.puffs.forEach((p) => {
      const t = (this.elapsed * p.speed * 0.055 + p.phase) % 1;
      p.g.x = p.baseX + Math.sin(this.elapsed * 2.5 + p.phase * 4) * (2 + t * 4);
      p.g.y = p.baseY - t * 24;
      p.g.setAlpha((1 - t) * 0.5);
      p.g.setScale(0.7 + t * 1.1);
    });
  }
}
