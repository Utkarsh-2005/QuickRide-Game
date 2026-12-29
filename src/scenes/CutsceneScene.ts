import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import {
  gameState,
  getConversationsForCutscene,
  getCurrentMission,
  getCutsceneForMission,
  recordMainCutsceneSeen,
  unlockNeighbor,
} from '../state/gameState';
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
  driftX: number;
  rise: number;
  phase: number;
  speed: number;
}

interface TwinkleNode {
  circle: Phaser.GameObjects.Arc;
  baseAlpha: number;
  phase: number;
  rate: number;
}

/**
 * Reusable layered pixel cutscene engine.
 * Rotates life-sim backdrops & comic speech-bubble dialogue pools,
 * bringing still illustrations to life with rising steam curls (momos & chai!),
 * twinkling fairy lights, warm sunset glow, pulsing phones, and golden dust motes.
 */
export class CutsceneScene extends Phaser.Scene {
  private cutscene!: CutsceneDef;
  private lines: DialogueLine[] = [];
  private lineIdx = 0;
  private orderShown = false;
  private puffs: AmbientPuff[] = [];
  private twinkles: TwinkleNode[] = [];
  private sunGlow: Phaser.GameObjects.Arc | null = null;
  private phoneGlow: Phaser.GameObjects.Arc | null = null;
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
    recordMainCutsceneSeen(this.cutscene.id);
    if (this.cutscene.id === 'momo_date') unlockNeighbor('meera');
    if (this.cutscene.id === 'metro_dog') unlockNeighbor('biscuit');
    const pool = getConversationsForCutscene(this.cutscene.id);
    this.lines = pool[gameState.activeDialogueIndex % Math.max(1, pool.length)] ?? [];
    this.lineIdx = 0;
    this.orderShown = false;
    this.puffs = [];
    this.twinkles = [];
    this.sunGlow = null;
    this.phoneGlow = null;
    this.dust = [];
    this.elapsed = 0;
    this.canAdvance = true;

    this.cameras.main.fadeIn(350, 20, 12, 22);

    const bg = this.add.image(240, 135, this.cutscene.sceneKey).setDisplaySize(480, 270);
    // Subtle cinema breathing pan/zoom (small so animated overlays stay aligned!)
    this.tweens.add({
      targets: bg,
      scaleX: bg.scaleX * 1.018,
      scaleY: bg.scaleY * 1.018,
      duration: 8500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Optional soft sunset sun pulse
    if (this.cutscene.sunGlow) {
      const s = this.cutscene.sunGlow;
      const color = Phaser.Display.Color.HexStringToColor(s.color).color;
      this.sunGlow = this.add.circle(s.x, s.y, s.radius, color, s.alpha);
      this.sunGlow.setBlendMode(Phaser.BlendModes.ADD);
    }

    // Twinkling fairy lights / tapri bulb / metro strip lights
    (this.cutscene.twinkleLights ?? []).forEach((l, idx) => {
      const color = Phaser.Display.Color.HexStringToColor(l.color).color;
      const circle = this.add.circle(l.x, l.y, l.radius, color, l.alpha);
      circle.setBlendMode(Phaser.BlendModes.ADD);
      this.twinkles.push({
        circle,
        baseAlpha: l.alpha,
        phase: idx * 1.13,
        rate: 2.4 + (idx % 4) * 0.65,
      });
    });

    // Optional smartphone glow (pulses softly, brightens when order pings!)
    if (this.cutscene.phoneGlow) {
      const p = this.cutscene.phoneGlow;
      const color = Phaser.Display.Color.HexStringToColor(p.color).color;
      this.phoneGlow = this.add.circle(p.x, p.y, p.radius, color, 0.08);
      this.phoneGlow.setBlendMode(Phaser.BlendModes.ADD);
    }

    // Warm golden dust motes drifting across the air
    for (let i = 0; i < 16; i++) {
      const mote = this.add.rectangle(
        Phaser.Math.Between(12, 468),
        Phaser.Math.Between(20, 232),
        2,
        2,
        0xffe4a0,
        Phaser.Math.FloatBetween(0.16, 0.44),
      );
      this.dust.push(mote);
    }

    // Layered pixel steam wisps (momo plate, chai kettle, chai glass!)
    (this.cutscene.steamAnchor ?? []).forEach((anchor) => {
      const count = anchor.count ?? 7;
      const driftX = anchor.driftX ?? 2;
      const rise = anchor.rise ?? 28;
      for (let i = 0; i < count; i++) {
        const w = i % 2 === 0 ? 4 : 3;
        const rect = this.add.rectangle(anchor.x, anchor.y, w, w, 0xfff5e0, 0.42);
        this.puffs.push({
          rect,
          baseX: anchor.x + Phaser.Math.Between(-3, 3),
          baseY: anchor.y,
          driftX,
          rise,
          phase: i / count,
          speed: Phaser.Math.FloatBetween(0.45, 0.68),
        });
      }
    });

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

    // Soft rising steam curls (pixel-snapped!)
    this.puffs.forEach((p) => {
      const t = (this.elapsed * p.speed + p.phase) % 1;
      const sway = Math.sin(this.elapsed * 3.1 + p.phase * 9) * (1.8 + t * 4.5);
      p.rect.x = Math.round(p.baseX + sway + t * p.driftX);
      p.rect.y = Math.round(p.baseY - t * p.rise);
      p.rect.setScale(0.75 + t * 1.45);
      p.rect.setAlpha(Math.sin(t * Math.PI) * 0.42);
    });

    // Twinkling warm fairy lights & hanging bulb
    this.twinkles.forEach((t) => {
      const pulse = Math.sin(this.elapsed * t.rate + t.phase);
      t.circle.setAlpha(t.baseAlpha + pulse * (t.baseAlpha * 0.42));
      t.circle.setScale(0.95 + pulse * 0.12);
    });

    // Sunset sun gentle breathing halo
    if (this.sunGlow) {
      this.sunGlow.setAlpha(0.14 + Math.sin(this.elapsed * 1.6) * 0.045);
    }

    // Phone notification pulse (stronger once order actually rings!)
    if (this.phoneGlow) {
      const fast = this.orderShown ? Math.abs(Math.sin(this.elapsed * 10)) : 0.12 + 0.08 * Math.sin(this.elapsed * 2);
      this.phoneGlow.setAlpha(this.orderShown ? 0.18 + fast * 0.42 : fast);
      this.phoneGlow.setScale(this.orderShown ? 1 + fast * 0.45 : 1);
    }

    // Drifting golden dust motes
    this.dust.forEach((m, i) => {
      m.x += Math.sin(this.elapsed * 0.8 + i) * 6 * dt;
      m.y -= 3.2 * dt;
      if (m.y < 14) m.y = 232;
      if (m.x > 474) m.x = 12;
      if (m.x < 8) m.x = 468;
    });
  }
}
