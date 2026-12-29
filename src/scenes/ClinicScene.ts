import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { gameState, getCurrentMission, resetMissionRun } from '../state/gameState';
import { clearOverlay, showClinicMoment } from '../ui/overlay';

interface Moth {
  rect: Phaser.GameObjects.Rectangle;
  angle: number;
  radiusX: number;
  radiusY: number;
  speed: number;
}

/**
 * Rare, quiet, respectful exterior-only cutscene triggered after 3 crashes
 * in a single shift. Zero gore, zero lecturing — just a parked marigold
 * scooter beneath a glowing clinic streetlight, drifting moths, and a missed
 * call from home reminding players of the real people behind the timer.
 */
export class ClinicScene extends Phaser.Scene {
  private moths: Moth[] = [];
  private lampHalo!: Phaser.GameObjects.Arc;
  private phoneHalo!: Phaser.GameObjects.Arc;
  private doorHalo!: Phaser.GameObjects.Rectangle;
  private elapsed = 0;

  constructor() {
    super('ClinicScene');
  }

  create(): void {
    this.moths = [];
    this.elapsed = 0;
    gameState.timerActive = false;

    this.cameras.main.fadeIn(900, 14, 10, 18);
    sfx.playClinicQuiet();

    this.add.image(240, 135, 'clinic_twilight').setDisplaySize(480, 270);

    // Subtle warm fluorescent clinic doorway pulse
    this.doorHalo = this.add.rectangle(216, 148, 70, 82, 0xffd27a, 0.08);
    this.doorHalo.setBlendMode(Phaser.BlendModes.ADD);

    // Warm streetlight halo (top-right)
    this.lampHalo = this.add.circle(356, 28, 34, 0xffbe66, 0.22);
    this.lampHalo.setBlendMode(Phaser.BlendModes.ADD);

    // Cool-blue pulsing missed-call glow from the phone resting on the scooter seat
    this.phoneHalo = this.add.circle(353, 181, 14, 0x76c2ff, 0.26);
    this.phoneHalo.setBlendMode(Phaser.BlendModes.ADD);

    // Tiny pixel moths orbiting softly around the streetlight
    for (let i = 0; i < 6; i++) {
      const rect = this.add.rectangle(356, 28, 2, 2, 0xfff0c8, 0.8);
      this.moths.push({
        rect,
        angle: i * 1.05,
        radiusX: Phaser.Math.Between(12, 28),
        radiusY: Phaser.Math.Between(6, 15),
        speed: Phaser.Math.FloatBetween(1.4, 2.8) * (i % 2 === 0 ? 1 : -1),
      });
    }

    showClinicMoment(
      () => {
        // Take a breath and continue safely (resets crash count & tops up timer)
        gameState.crashes = 0;
        gameState.timeRemaining = Math.max(gameState.timeRemaining, 45);
        clearOverlay();
        this.cameras.main.fadeOut(400, 14, 10, 18);
        this.cameras.main.once('camerafadeoutcomplete', () => {
          const mission = getCurrentMission();
          resetMissionRun(mission);
          this.scene.start('CutsceneScene');
        });
      },
      () => {
        gameState.crashes = 0;
        clearOverlay();
        this.cameras.main.fadeOut(380, 14, 10, 18);
        this.cameras.main.once('camerafadeoutcomplete', () => {
          this.scene.start('TitleScene');
        });
      },
    );
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.elapsed += dt;

    this.lampHalo.setAlpha(0.19 + Math.sin(this.elapsed * 3.1) * 0.03);
    this.doorHalo.setAlpha(0.06 + Math.sin(this.elapsed * 1.5) * 0.02);

    const phonePulse = 0.5 + 0.5 * Math.sin(this.elapsed * 2.6);
    this.phoneHalo.setAlpha(0.12 + phonePulse * 0.28);
    this.phoneHalo.setScale(0.9 + phonePulse * 0.25);

    this.moths.forEach((m, idx) => {
      m.angle += m.speed * dt;
      m.rect.x = Math.round(356 + Math.cos(m.angle) * m.radiusX);
      m.rect.y = Math.round(32 + Math.sin(m.angle * 1.4 + idx) * m.radiusY);
    });
  }
}
