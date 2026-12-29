import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import {
  getConversationsForCutscene,
  unlockNeighbor,
} from '../state/gameState';
import type { DialogueLine } from '../types';
import {
  clearOverlay,
  showCutsceneBubble,
  showSmokeInteractiveHUD,
} from '../ui/overlay';

interface SmokePuff {
  rect: Phaser.GameObjects.Rectangle;
  baseX: number;
  baseY: number;
  phase: number;
  rise: number;
}

/**
 * 2-Part Interactive Smoke-Break Cutscene:
 *   Part 1: Close-up POV — move Aarav's hand & cigarette with cursor, hold [F]
 *           to spark the lighter and hold the tip in the flame until lit.
 *   Part 2: Zoomed-out kiosk scene outside the dark store — Aarav & Kabir
 *           share a short, grounded deadpan conversation before the creator finale.
 */
export class SmokeBreakScene extends Phaser.Scene {
  private part: 1 | 2 = 1;
  private handCig!: Phaser.GameObjects.Image;
  private flameOuter!: Phaser.GameObjects.Triangle;
  private flameInner!: Phaser.GameObjects.Triangle;
  private flameHalo!: Phaser.GameObjects.Arc;
  private targetRing!: Phaser.GameObjects.Arc;
  private emberDot!: Phaser.GameObjects.Arc;

  private fKey?: Phaser.Input.Keyboard.Key;
  private enterKey?: Phaser.Input.Keyboard.Key;
  private spaceKey?: Phaser.Input.Keyboard.Key;

  private targetX = 300;
  private targetY = 120;
  private sparkPlayed = false;
  private lightProgress = 0; // 0..1
  private litDone = false;
  private smokeTimer = 0;
  private elapsed = 0;

  // Part 2 state
  private lines: DialogueLine[] = [];
  private lineIdx = 0;
  private puffs: SmokePuff[] = [];
  private bulbGlow?: Phaser.GameObjects.Arc;
  private part2Ember?: Phaser.GameObjects.Arc;

  constructor() {
    super('SmokeBreakScene');
  }

  create(): void {
    this.part = 1;
    this.sparkPlayed = false;
    this.lightProgress = 0;
    this.litDone = false;
    this.smokeTimer = 0;
    this.elapsed = 0;
    this.puffs = [];

    this.fKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.F);
    this.enterKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.spaceKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.events.once('shutdown', () => sfx.stopLighterBurn());
    this.startPart1();
  }

  private startPart1(): void {
    this.part = 1;
    this.cameras.main.fadeIn(400, 20, 12, 22);

    this.add.image(240, 135, 'smoke_closeup_bg').setDisplaySize(480, 270);

    // Left hand holding lighter (flipped horizontally so it's a left hand!)
    this.add.image(128, 270, 'smoke_lighter').setOrigin(0.5, 1).setFlipX(true).setDepth(10);

    const nozzleX = 176;
    const nozzleY = 148;

    // Subtle pulsing guide ring above lighter nozzle
    this.targetRing = this.add
      .circle(nozzleX, nozzleY - 12, 13, 0xf4b41a, 0.12)
      .setStrokeStyle(1.5, 0xfff3d6, 0.55)
      .setDepth(11);

    // Pixel flame (hidden until F is held)
    this.flameHalo = this.add
      .circle(nozzleX, nozzleY - 12, 26, 0xffaa3b, 0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(12);
    this.flameOuter = this.add
      .triangle(nozzleX, nozzleY - 11, 0, 22, 7, 0, 14, 22, 0xf59e42, 0)
      .setDepth(13);
    this.flameInner = this.add
      .triangle(nozzleX, nozzleY - 9, 0, 14, 4, 0, 8, 14, 0xfff6cf, 0)
      .setDepth(14);

    // Hand holding cigarette: origin at the cigarette tip (3px, 47px inside 171x118)!
    this.targetX = 300;
    this.targetY = 118;
    this.handCig = this.add
      .image(this.targetX, this.targetY, 'smoke_hand_cig')
      .setOrigin(0.03, 0.40)
      .setDepth(20);

    // Glowing ember dot right at the tip
    this.emberDot = this.add
      .circle(this.targetX, this.targetY, 3, 0xff6229, 0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(21);

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.part !== 1) return;
      this.targetX = Phaser.Math.Clamp(pointer.x, 36, 456);
      this.targetY = Phaser.Math.Clamp(pointer.y, 28, 250);
    });

    showSmokeInteractiveHUD(0, false, false);
  }

  private startPart2(): void {
    this.part = 2;
    this.children.removeAll(true);
    this.puffs = [];
    this.elapsed = 0;
    clearOverlay();

    unlockNeighbor('kabir');
    this.cameras.main.fadeIn(450, 20, 12, 22);

    const bg = this.add.image(240, 135, 'smoke_friends_bg').setDisplaySize(480, 270);
    this.tweens.add({
      targets: bg,
      scaleX: bg.scaleX * 1.018,
      scaleY: bg.scaleY * 1.018,
      duration: 9000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Kiosk warm bulb glow
    this.bulbGlow = this.add.circle(147, 102, 24, 0xffd07a, 0.22).setBlendMode(Phaser.BlendModes.ADD);

    // Pulsing cigarette ember at Aarav's hand + rising smoke wisps
    this.part2Ember = this.add.circle(276, 154, 3, 0xff682c, 0.65).setBlendMode(Phaser.BlendModes.ADD);

    [
      { x: 276, y: 152, rise: 26, count: 6 }, // Cigarette smoke
      { x: 102, y: 126, rise: 22, count: 5 }, // Kettle steam
    ].forEach((a) => {
      for (let i = 0; i < a.count; i++) {
        const rect = this.add.rectangle(a.x, a.y, 3, 3, 0xfff5e0, 0.42);
        this.puffs.push({
          rect,
          baseX: a.x,
          baseY: a.y,
          phase: i / a.count,
          rise: a.rise,
        });
      }
    });

    const convos = getConversationsForCutscene('smoke_friends');
    this.lines =
      convos.length > 0
        ? convos[Math.floor(Math.random() * convos.length)]
        : [
            {
              speaker: 'Aarav',
              text: "Hope Meera doesn't smell this on my jacket later.",
              x: 28,
              y: 16,
              tail: 'left',
            },
          ];
    this.lineIdx = 0;
    this.renderPart2Line();
  }

  private renderPart2Line(): void {
    if (this.lineIdx < this.lines.length) {
      sfx.playBlip();
      const label =
        this.lineIdx === this.lines.length - 1
          ? 'CLICK / ENTER ▸'
          : `NEXT (${this.lineIdx + 1}/${this.lines.length}) ▸`;
      showCutsceneBubble(
        'OUTSIDE DARK STORE · 7:15 PM',
        this.lines[this.lineIdx],
        label,
        () => this.advancePart2(),
      );
    } else {
      clearOverlay();
      this.cameras.main.fadeOut(420, 20, 12, 22);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('DevFinaleScene');
      });
    }
  }

  private advancePart2(): void {
    if (this.part !== 2) return;
    this.lineIdx += 1;
    this.renderPart2Line();
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.elapsed += dt;

    if (this.part === 1) {
      if (this.litDone) return;

      // Smoothly follow cursor
      this.handCig.x = Phaser.Math.Linear(this.handCig.x, this.targetX, Math.min(1, dt * 18));
      this.handCig.y = Phaser.Math.Linear(this.handCig.y, this.targetY, Math.min(1, dt * 18));
      this.emberDot.setPosition(this.handCig.x, this.handCig.y);

      const fHeld = Boolean(this.fKey?.isDown || this.input.activePointer.isDown);
      if (fHeld && !this.sparkPlayed) {
        this.sparkPlayed = true;
        sfx.playLighterSpark();
      } else if (!fHeld) {
        this.sparkPlayed = false;
      }

      const flameX = 176;
      const flameY = 136;
      const inFlame = Math.hypot(this.handCig.x - flameX, this.handCig.y - flameY) < 26;
      sfx.updateLighterBurn(fHeld, inFlame);

      if (fHeld) {
        const flicker = 0.85 + Math.sin(this.elapsed * 42) * 0.16;
        this.flameOuter.setAlpha(0.92).setScale(flicker, 0.9 + Math.cos(this.elapsed * 31) * 0.18);
        this.flameInner.setAlpha(0.95).setScale(flicker, flicker);
        this.flameHalo.setAlpha(0.28 + Math.sin(this.elapsed * 25) * 0.06);
      } else {
        this.flameOuter.setAlpha(0);
        this.flameInner.setAlpha(0);
        this.flameHalo.setAlpha(0);
      }

      if (fHeld && inFlame) {
        this.lightProgress = Math.min(1, this.lightProgress + dt * 0.72);
        this.smokeTimer += dt;
        if (this.smokeTimer > 0.14) {
          this.smokeTimer = 0;
          const puff = this.add.rectangle(this.handCig.x, this.handCig.y - 2, 3, 3, 0xfff3d6, 0.45).setDepth(22);
          this.tweens.add({
            targets: puff,
            y: puff.y - 22,
            x: puff.x + Phaser.Math.Between(-5, 6),
            alpha: 0,
            scale: 2,
            duration: 480,
            onComplete: () => puff.destroy(),
          });
        }
      } else {
        this.lightProgress = Math.max(0, this.lightProgress - dt * 0.35);
      }

      this.emberDot.setAlpha(this.lightProgress * 0.9);
      this.targetRing.setAlpha(inFlame ? 0.85 : 0.45);
      showSmokeInteractiveHUD(this.lightProgress, fHeld, inFlame);

      if (this.lightProgress >= 1) {
        this.litDone = true;
        sfx.stopLighterBurn();
        sfx.playPickup();
        this.time.delayedCall(450, () => {
          this.cameras.main.fadeOut(420, 20, 12, 22);
          this.cameras.main.once('camerafadeoutcomplete', () => {
            this.startPart2();
          });
        });
      }
      return;
    }

    // Part 2 update
    if (
      (this.enterKey && Phaser.Input.Keyboard.JustDown(this.enterKey)) ||
      (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey))
    ) {
      this.advancePart2();
    }

    if (this.bulbGlow) {
      this.bulbGlow.setAlpha(0.18 + Math.sin(this.elapsed * 4.5) * 0.04);
    }
    if (this.part2Ember) {
      this.part2Ember.setAlpha(0.45 + Math.sin(this.elapsed * 3.2) * 0.25);
    }
    this.puffs.forEach((p) => {
      const t = (this.elapsed * 0.55 + p.phase) % 1;
      p.rect.x = Math.round(p.baseX + Math.sin(this.elapsed * 2.8 + p.phase * 8) * (1.5 + t * 4));
      p.rect.y = Math.round(p.baseY - t * p.rise);
      p.rect.setAlpha(Math.sin(t * Math.PI) * 0.4);
    });
  }
}
