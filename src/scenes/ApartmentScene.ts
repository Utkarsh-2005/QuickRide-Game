import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import {
  advanceMission,
  gameState,
  getCurrentMission,
  recordDeliveryResult,
  resetMissionRun,
  shouldTriggerFinaleCelebration,
  unlockNeighbor,
} from '../state/gameState';
import type { MissionDef } from '../types';
import {
  clearOverlay,
  showApartmentHUD,
  showMissionScorecard,
  spawnToast,
} from '../ui/overlay';

const DOOR_CENTERS = [134, 213, 301, 388];
const FLAT_NUMBERS = ['301', '302', '303', '304'];
const WRONG_DOOR_LINES = [
  'Wrong door — that uncle is practicing tabla!',
  'Not here! Slippers outside look way too calm.',
  'Wrong flat — someone just yelled "no parcels!"',
];

export class ApartmentScene extends Phaser.Scene {
  private mission!: MissionDef;
  private player!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private px = 38;
  private py = 152;
  private facing: 'down' | 'up' | 'left' | 'right' = 'right';
  private walkPhase = 0;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };
  private delivered = false;
  private hint = '';
  private hudTick = 0;
  private doorCooldown = 0;

  constructor() {
    super('ApartmentScene');
  }

  create(): void {
    this.mission = getCurrentMission();
    this.px = 38;
    this.py = 152;
    this.facing = 'right';
    this.walkPhase = 0;
    this.delivered = false;
    this.hudTick = 0;
    this.doorCooldown = 0;
    this.hint = `FIND ${this.mission.customerFlat.toUpperCase()} & HAND OFF ORDER!`;

    this.cameras.main.fadeIn(280, 20, 12, 22);
    this.add.image(240, 135, 'apartment_corridor').setDisplaySize(480, 270);

    // Draw brass flat number labels cleanly above each wooden door
    DOOR_CENTERS.forEach((dx, idx) => {
      const isTarget = idx === this.mission.doorIndex;
      this.add
        .text(dx, 25, FLAT_NUMBERS[idx], {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: '7px',
          color: isTarget ? '#23171c' : '#3a2218',
        })
        .setOrigin(0.5);

      if (isTarget) {
        // Golden target marker pulsing gently above the customer's doormat!
        const matGlow = this.add.ellipse(dx, 114, 34, 14, 0xf4b41a, 0.35);
        matGlow.setStrokeStyle(2, 0xfff3d6, 0.9);
        this.tweens.add({
          targets: matGlow,
          scaleX: 1.28,
          scaleY: 1.35,
          alpha: 0.6,
          duration: 500,
          yoyo: true,
          repeat: -1,
        });
        const arrow = this.add
          .text(dx, 12, '▼', {
            fontFamily: '"Press Start 2P", monospace',
            fontSize: '9px',
            color: '#f4b41a',
          })
          .setOrigin(0.5);
        this.tweens.add({
          targets: arrow,
          y: 16,
          duration: 380,
          yoyo: true,
          repeat: -1,
        });
      }
    });

    this.playerShadow = this.add.ellipse(this.px, this.py + 1, 16, 6, 0x23171c, 0.42);
    this.player = this.add.image(this.px, this.py, 'rider_right').setOrigin(0.5, 1).setScale(0.95);

    this.cursors = this.input.keyboard?.createCursorKeys();
    if (this.input.keyboard) {
      this.wasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      };
    }

    showApartmentHUD(this.mission, gameState.timeRemaining, this.hint);
    spawnToast(`HEAD TO ${this.mission.customerFlat.toUpperCase()}!`);
  }

  private completeMission(): void {
    this.delivered = true;
    gameState.timerActive = false;
    sfx.playDoorbell();
    this.time.delayedCall(380, () => {
      sfx.playSuccess();
      const onTime = gameState.timeRemaining > 0;
      const tipEarned =
        this.mission.baseTip +
        gameState.nearMissCount * 10 +
        (onTime ? Math.round(gameState.timeRemaining * 1.2) : 0);
      recordDeliveryResult(onTime, tipEarned);
      if (this.mission.customerName.toLowerCase().includes('ananya')) unlockNeighbor('ananya');
      if (this.mission.customerName.toLowerCase().includes('rohit')) unlockNeighbor('rohit');

      showMissionScorecard(
        this.mission,
        gameState.timeRemaining,
        gameState.nearMissCount,
        tipEarned,
        () => {
          advanceMission();
          clearOverlay();
          if (shouldTriggerFinaleCelebration()) {
            this.scene.start('CelebrationScene');
            return;
          }
          resetMissionRun(getCurrentMission());
          this.scene.start('CutsceneScene');
        },
        () => {
          advanceMission();
          clearOverlay();
          this.scene.start('TitleScene');
        },
      );
    });
  }

  update(_time: number, delta: number): void {
    if (this.delivered) return;
    const dt = delta / 1000;

    if (gameState.timerActive) {
      gameState.timeRemaining = Math.max(0, gameState.timeRemaining - dt);
    }

    this.doorCooldown = Math.max(0, this.doorCooldown - dt);

    let vx = 0;
    let vy = 0;
    if (this.cursors?.left.isDown || this.wasd?.A.isDown) vx -= 1;
    if (this.cursors?.right.isDown || this.wasd?.D.isDown) vx += 1;
    if (this.cursors?.up.isDown || this.wasd?.W.isDown) vy -= 1;
    if (this.cursors?.down.isDown || this.wasd?.S.isDown) vy += 1;

    const moving = vx !== 0 || vy !== 0;
    if (moving) {
      const len = Math.hypot(vx, vy);
      vx /= len;
      vy /= len;
      this.px = Phaser.Math.Clamp(this.px + vx * 124 * dt, 50, 434);
      this.py = Phaser.Math.Clamp(this.py + vy * 116 * dt, 110, 218);
      if (Math.abs(vx) > Math.abs(vy)) {
        this.facing = vx > 0 ? 'right' : 'left';
      } else {
        this.facing = vy > 0 ? 'down' : 'up';
      }
      this.walkPhase += dt * 15;
    } else {
      this.walkPhase = 0;
    }

    if (this.facing === 'up') this.player.setTexture('rider_up').setFlipX(false);
    else if (this.facing === 'down') this.player.setTexture('rider_down').setFlipX(false);
    else if (this.facing === 'right') this.player.setTexture('rider_right').setFlipX(false);
    else this.player.setTexture('rider_right').setFlipX(true);

    const bob = moving ? Math.abs(Math.sin(this.walkPhase)) * 3.5 : 0;
    const tilt = moving ? Math.sin(this.walkPhase) * 0.08 : 0;
    this.player.setPosition(this.px, this.py - bob).setRotation(tilt);
    this.playerShadow.setPosition(this.px, this.py + 1);

    // Check proximity to doors along top wall
    if (this.py < 126) {
      DOOR_CENTERS.forEach((dx, idx) => {
        if (Math.abs(this.px - dx) < 22) {
          if (idx === this.mission.doorIndex) {
            this.completeMission();
          } else if (this.doorCooldown <= 0) {
            this.doorCooldown = 2.0;
            this.hint = WRONG_DOOR_LINES[idx % WRONG_DOOR_LINES.length];
            spawnToast(`FLAT ${FLAT_NUMBERS[idx]}: WRONG DOOR!`);
            showApartmentHUD(this.mission, gameState.timeRemaining, this.hint);
          }
        }
      });
    }

    this.hudTick += dt;
    if (this.hudTick > 0.14) {
      this.hudTick = 0;
      showApartmentHUD(this.mission, gameState.timeRemaining, this.hint);
    }
  }
}
