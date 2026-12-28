import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { gameState, getCurrentMission } from '../state/gameState';
import type { MissionDef, OrderItem } from '../types';
import { showDarkStoreHUD, spawnToast } from '../ui/overlay';

interface ShelfRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PickupNode {
  item: OrderItem;
  beacon: Phaser.GameObjects.Arc;
  dot: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
}

/**
 * Top-down dark store scramble: grab ordered items from glowing shelves,
 * pack them at the central counter, and sprint out the glass entrance!
 */
export class DarkStoreScene extends Phaser.Scene {
  private mission!: MissionDef;
  private player!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private px = 240;
  private py = 228;
  private facing: 'down' | 'up' | 'left' | 'right' = 'up';
  private walkPhase = 0;
  private shelves: ShelfRect[] = [];
  private pickups: PickupNode[] = [];
  private packMarker!: Phaser.GameObjects.Arc;
  private exitMarker!: Phaser.GameObjects.Rectangle;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };
  private hudTick = 0;
  private dustTimer = 0;
  private transitioning = false;

  constructor() {
    super('DarkStoreScene');
  }

  create(): void {
    this.mission = getCurrentMission();
    this.pickups = [];
    this.transitioning = false;
    this.hudTick = 0;
    this.dustTimer = 0;
    this.px = 240;
    this.py = 228;
    this.facing = 'up';
    this.cameras.main.fadeIn(260, 20, 12, 22);

    this.add.image(240, 135, 'dark_store').setDisplaySize(480, 270);

    // Forgiving shelf collision boxes aligned to dark_store.png aisles
    this.shelves = [
      // Left racks (rows 1, 2, 3)
      { x: 60, y: 88, w: 148, h: 20 },
      { x: 60, y: 140, w: 148, h: 20 },
      { x: 60, y: 188, w: 94, h: 20 },
      // Right racks (rows 1, 2, 3)
      { x: 268, y: 88, w: 148, h: 20 },
      { x: 268, y: 140, w: 148, h: 20 },
      { x: 332, y: 188, w: 86, h: 20 },
      // Central packing counter (player stops right beside it)
      { x: 200, y: 192, w: 90, h: 18 },
    ];

    // Glowing item pickup markers placed in open walkable aisles
    this.mission.orderItems.forEach((item) => {
      const hex = Phaser.Display.Color.HexStringToColor(item.color).color;
      const beacon = this.add.circle(item.x, item.y, 10, hex, 0.28);
      beacon.setStrokeStyle(2, 0xfff3d6, 0.9);
      const dot = this.add.rectangle(item.x, item.y - 3, 6, 6, hex, 1);
      dot.setStrokeStyle(1, 0x23171c);
      const label = this.add
        .text(item.x, item.y - 16, item.shortLabel.toUpperCase(), {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: '6px',
          color: '#fff3d6',
          backgroundColor: '#23171c',
          padding: { x: 2, y: 1 },
        })
        .setOrigin(0.5);

      this.tweens.add({
        targets: beacon,
        scaleX: 1.35,
        scaleY: 1.35,
        alpha: 0.55,
        duration: 600,
        yoyo: true,
        repeat: -1,
      });
      this.tweens.add({
        targets: dot,
        y: item.y - 7,
        duration: 500,
        yoyo: true,
        repeat: -1,
      });

      this.pickups.push({ item, beacon, dot, label });
    });

    // Packing counter beacon (activates after all items collected)
    this.packMarker = this.add.circle(244, 180, 12, 0x57a773, 0.0);
    this.packMarker.setStrokeStyle(2, 0x8ee09e, 0.0);

    // Exit door glow (activates after packing)
    this.exitMarker = this.add.rectangle(240, 232, 66, 16, 0xf4b41a, 0.0);
    this.exitMarker.setStrokeStyle(2, 0xfff3d6, 0.0);

    // Player shadow + crisp custom sprite
    this.playerShadow = this.add.ellipse(this.px, this.py + 1, 14, 6, 0x23171c, 0.42);
    this.player = this.add.image(this.px, this.py, 'rider_up').setOrigin(0.5, 1);
    this.player.setScale(0.76);

    // Input setup
    this.cursors = this.input.keyboard?.createCursorKeys();
    if (this.input.keyboard) {
      this.wasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      };
    }

    this.updateHUD();
    spawnToast('GRAB ALL ITEMS!');
  }

  private getHintText(): string {
    const remaining = this.mission.orderItems.length - gameState.collectedItemIds.length;
    if (remaining > 0) return `WASD / ARROWS · GRAB ${remaining} MORE ITEM${remaining === 1 ? '' : 'S'}`;
    if (!gameState.bagPacked) return '▸ WALK TO THE PACKING COUNTER';
    return '▸ RUN OUT THE FRONT DOOR TO YOUR SCOOTER!';
  }

  private updateHUD(): void {
    showDarkStoreHUD(
      this.mission,
      gameState.timeRemaining,
      gameState.collectedItemIds,
      gameState.bagPacked,
      this.getHintText(),
    );
  }

  private collides(nx: number, ny: number): boolean {
    if (nx < 34 || nx > 446 || ny < 76 || ny > 236) return true;
    const hw = 7;
    const hh = 5;
    for (const s of this.shelves) {
      if (nx + hw > s.x && nx - hw < s.x + s.w && ny > s.y && ny - hh < s.y + s.h) {
        return true;
      }
    }
    return false;
  }

  update(_time: number, delta: number): void {
    if (this.transitioning) return;
    const dt = delta / 1000;

    if (gameState.timerActive) {
      gameState.timeRemaining = Math.max(0, gameState.timeRemaining - dt);
    }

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
      const speed = 112;
      const tryX = this.px + vx * speed * dt;
      const tryY = this.py + vy * speed * dt;
      if (!this.collides(tryX, this.py)) this.px = tryX;
      if (!this.collides(this.px, tryY)) this.py = tryY;

      if (Math.abs(vx) > Math.abs(vy)) {
        this.facing = vx > 0 ? 'right' : 'left';
      } else {
        this.facing = vy > 0 ? 'down' : 'up';
      }

      this.walkPhase += dt * 15;
      this.dustTimer += dt;
      if (this.dustTimer > 0.14) {
        this.dustTimer = 0;
        const puff = this.add.circle(this.px, this.py, 2.5, 0xfbd38d, 0.5);
        this.tweens.add({
          targets: puff,
          alpha: 0,
          scale: 2,
          y: this.py - 3,
          duration: 280,
          onComplete: () => puff.destroy(),
        });
      }
    } else {
      this.walkPhase = 0;
    }

    // Update rider sprite texture & snappy indie bob/tilt
    if (this.facing === 'up') {
      this.player.setTexture('rider_up').setFlipX(false);
    } else if (this.facing === 'down') {
      this.player.setTexture('rider_down').setFlipX(false);
    } else if (this.facing === 'right') {
      this.player.setTexture('rider_right').setFlipX(false);
    } else {
      this.player.setTexture('rider_right').setFlipX(true);
    }

    const bob = moving ? Math.abs(Math.sin(this.walkPhase)) * 3.5 : 0;
    const tilt = moving ? Math.sin(this.walkPhase) * 0.08 : 0;
    this.player.setPosition(this.px, this.py - bob);
    this.player.setRotation(tilt);
    this.playerShadow.setPosition(this.px, this.py + 1);
    this.player.setDepth(this.py);
    this.playerShadow.setDepth(this.py - 1);

    // Check pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (Math.hypot(this.px - p.item.x, this.py - p.item.y) < 22) {
        gameState.collectedItemIds.push(p.item.id);
        sfx.playPickup();
        spawnToast(`+ ${p.item.shortLabel.toUpperCase()}`);
        p.beacon.destroy();
        p.dot.destroy();
        p.label.destroy();
        this.pickups.splice(i, 1);

        if (this.pickups.length === 0) {
          this.packMarker.setFillStyle(0x57a773, 0.35);
          this.packMarker.setStrokeStyle(2, 0x8ee09e, 1);
          this.tweens.add({
            targets: this.packMarker,
            scale: 1.35,
            duration: 450,
            yoyo: true,
            repeat: -1,
          });
          spawnToast('BAG READY -> PACK COUNTER!');
        }
        this.updateHUD();
      }
    }

    // Check packing counter once all items picked
    if (
      !gameState.bagPacked &&
      this.pickups.length === 0 &&
      Math.hypot(this.px - 244, this.py - 180) < 30
    ) {
      gameState.bagPacked = true;
      sfx.playPackBag();
      this.packMarker.setVisible(false);
      this.exitMarker.setFillStyle(0xf4b41a, 0.35);
      this.exitMarker.setStrokeStyle(2, 0xfff3d6, 1);
      this.tweens.add({
        targets: this.exitMarker,
        alpha: 0.7,
        duration: 400,
        yoyo: true,
        repeat: -1,
      });
      spawnToast('PACKED! HIT THE ROAD!');
      this.updateHUD();
    }

    // Check exit door after packing
    if (gameState.bagPacked && this.py > 220 && this.px > 198 && this.px < 284) {
      this.transitioning = true;
      sfx.playHorn();
      this.cameras.main.fadeOut(260, 20, 12, 22);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('TrafficRiderScene');
      });
      return;
    }

    // Throttle HUD refreshes
    this.hudTick += dt;
    if (this.hudTick > 0.12) {
      this.hudTick = 0;
      this.updateHUD();
    }
  }
}
