import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { clearOverlay, showCelebrationOverlay } from '../ui/overlay';

interface Confetti {
  rect: Phaser.GameObjects.Rectangle;
  vx: number;
  vy: number;
  rotSpeed: number;
}

/**
 * Plays a warm golden-hour celebratory light burst when all 4 main
 * cutscenes have been completed, unlocking the 2-part finale cutscene.
 */
export class CelebrationScene extends Phaser.Scene {
  private confetti: Confetti[] = [];
  private rays!: Phaser.GameObjects.Graphics;
  private elapsed = 0;

  constructor() {
    super('CelebrationScene');
  }

  create(): void {
    this.confetti = [];
    this.elapsed = 0;
    clearOverlay();
    sfx.playCelebration();

    this.cameras.main.setBackgroundColor('#241624');
    this.cameras.main.flash(550, 255, 224, 150);

    this.rays = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);

    const palette = [0xf4b41a, 0xfff3d6, 0xf59e42, 0xd96b43, 0x57a773, 0x8c4256];
    for (let i = 0; i < 42; i++) {
      const rect = this.add.rectangle(
        240,
        135,
        Phaser.Math.Between(3, 6),
        Phaser.Math.Between(3, 6),
        palette[i % palette.length],
        1,
      );
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const speed = Phaser.Math.FloatBetween(45, 175);
      this.confetti.push({
        rect,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        rotSpeed: Phaser.Math.FloatBetween(-6, 6),
      });
    }

    showCelebrationOverlay(() => {
      clearOverlay();
      this.cameras.main.fadeOut(380, 20, 12, 22);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('SmokeBreakScene');
      });
    });
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.elapsed += dt;

    this.rays.clear();
    const cx = 240;
    const cy = 135;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + this.elapsed * 0.45;
      const spread = 0.09;
      this.rays.fillStyle(i % 2 === 0 ? 0xf4b41a : 0xfff3d6, 0.14);
      this.rays.fillTriangle(
        cx,
        cy,
        cx + Math.cos(a - spread) * 280,
        cy + Math.sin(a - spread) * 280,
        cx + Math.cos(a + spread) * 280,
        cy + Math.sin(a + spread) * 280,
      );
    }

    this.confetti.forEach((c) => {
      c.vy += 95 * dt;
      c.rect.x += c.vx * dt;
      c.rect.y += c.vy * dt;
      c.rect.rotation += c.rotSpeed * dt;
    });
  }
}
