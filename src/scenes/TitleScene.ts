import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { gameState, getCurrentMission, resetMissionRun } from '../state/gameState';
import { clearOverlay, showTitleOverlay } from '../ui/overlay';

const TITLE_BACKDROPS = ['chai_tapri_bokeh', 'metro_dog_bokeh'] as const;
const BOOT_BACKDROP = TITLE_BACKDROPS[Math.floor(Math.random() * TITLE_BACKDROPS.length)];

export class TitleScene extends Phaser.Scene {
  private rays!: Phaser.GameObjects.Graphics;
  private elapsed = 0;
  private launching = false;
  private rayBoost = 1;
  private enterKey?: Phaser.Input.Keyboard.Key;

  constructor() {
    super('TitleScene');
  }

  create(): void {
    this.elapsed = 0;
    this.launching = false;
    this.rayBoost = 1;

    this.cameras.main.setZoom(1);
    this.cameras.main.fadeIn(350, 20, 12, 20);

    // Pick one soft-focus backdrop at boot and keep it steady (no cross-fade)
    const bg = this.add.image(240, 135, BOOT_BACKDROP).setDisplaySize(480, 270);
    this.tweens.add({
      targets: bg,
      scaleX: bg.scaleX * 1.025,
      scaleY: bg.scaleY * 1.025,
      duration: 7000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Rotating golden-hour light beams radiating from behind the POV phone
    this.rays = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);

    const triggerLaunch = () => {
      if (this.launching) return;
      this.launching = true;
      sfx.unlock();
      sfx.playPickup();

      this.tweens.add({
        targets: this,
        rayBoost: 2.8,
        duration: 420,
        ease: 'Quad.easeIn',
      });

      this.time.delayedCall(120, () => {
        this.cameras.main.zoomTo(2.3, 460, 'Cubic.easeIn');
        this.cameras.main.fadeOut(440, 255, 244, 218);
      });

      this.time.delayedCall(580, () => {
        const mission = getCurrentMission();
        resetMissionRun(mission);
        clearOverlay();
        this.scene.start('CutsceneScene');
      });
    };

    this.enterKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);

    showTitleOverlay(
      gameState.deliveriesDone,
      gameState.totalTips,
      gameState.bestStreak,
      gameState.unlockedNeighbors,
      sfx.muted,
      () => triggerLaunch(),
      () => {
        sfx.muted = !sfx.muted;
        if (!sfx.muted) {
          sfx.unlock();
          sfx.playBlip();
        }
        return sfx.muted;
      },
    );
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.elapsed += dt;

    if (!this.launching && this.enterKey && Phaser.Input.Keyboard.JustDown(this.enterKey)) {
      const btn = document.getElementById('btn-play');
      btn?.click();
    }

    // Draw rotating radial light beams from behind the phone (240, 138)
    this.rays.clear();
    const cx = 240;
    const cy = 138;
    const rayCount = 10;
    for (let i = 0; i < rayCount; i++) {
      const angle = (i / rayCount) * Math.PI * 2 + this.elapsed * 0.14;
      const spread = 0.11 + Math.sin(this.elapsed * 1.8 + i) * 0.03;
      const len = 290;
      const alpha = Math.min(0.45, (0.045 + Math.sin(this.elapsed * 2.4 + i * 1.3) * 0.02) * this.rayBoost);
      this.rays.fillStyle(i % 2 === 0 ? 0xfff3d6 : 0xffcb66, alpha);
      this.rays.fillTriangle(
        cx,
        cy,
        cx + Math.cos(angle - spread) * len,
        cy + Math.sin(angle - spread) * len,
        cx + Math.cos(angle + spread) * len,
        cy + Math.sin(angle + spread) * len,
      );
    }
  }
}
