import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { gameState, getCurrentMission } from '../state/gameState';
import type { MissionDef, PhoneCallBeat } from '../types';
import { showRoadHUD, spawnToast } from '../ui/overlay';

interface TrafficCar {
  lane: number; // -1, 0, +1
  z: number; // 0 (camera) .. 1 (horizon)
  speed: number; // world units/sec (slower than player)
  spriteKey: 'traffic_auto' | 'traffic_car' | 'traffic_bus';
  baseWidth: number;
  baseHeight: number;
  nearMissed: boolean;
  hit: boolean;
}

/**
 * 2.5D behind-the-rider pseudo-3D Traffic Rider / OutRun sunset dash!
 * Native 480x270 canvas rendered with crisp strip projection, curves,
 * roadside neem trees & lamps, auto-rickshaws/cars/buses, near-miss
 * time bonuses, horn shockwave, and mid-ride customer phone calls!
 */
export class TrafficRiderScene extends Phaser.Scene {
  private mission!: MissionDef;
  private graphics!: Phaser.GameObjects.Graphics;
  private playerSprite!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private exhausts: Phaser.GameObjects.Rectangle[] = [];
  private hornRings: Phaser.GameObjects.Ellipse[] = [];

  // Pool of dynamic Phaser images for traffic (avoids recreating each frame)
  private trafficSprites: Phaser.GameObjects.Image[] = [];
  private trafficShadows: Phaser.GameObjects.Ellipse[] = [];
  private cars: TrafficCar[] = [];

  private playerX = 0; // -1..+1 across road lanes
  private speed = 52; // realistic city scooter km/h (0..92 -> green/orange/red!)
  private maxSpeed = 92;
  private roadScroll = 0;
  private distanceTraveled = 0;
  private roadCurve = 0;
  private curveTarget = 0;
  private curveTimer = 0;
  private spawnTimer = 0.6;
  private hudTick = 0;
  private shakeTime = 0;
  private exhaustTimer = 0;
  private activeCall: PhoneCallBeat | null = null;
  private callTimer = 0;
  private transitioning = false;

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };
  private spaceKey?: Phaser.Input.Keyboard.Key;
  private hKey?: Phaser.Input.Keyboard.Key;
  private hornCooldown = 0;

  constructor() {
    super('TrafficRiderScene');
  }

  create(): void {
    this.mission = getCurrentMission();
    this.cars = [];
    this.trafficSprites = [];
    this.trafficShadows = [];
    this.exhausts = [];
    this.hornRings = [];
    this.playerX = 0;
    this.speed = 48;
    this.roadScroll = 0;
    this.distanceTraveled = 0;
    this.roadCurve = 0;
    this.curveTarget = 0;
    this.curveTimer = 2.0;
    this.spawnTimer = 0.5;
    this.hudTick = 0;
    this.shakeTime = 0;
    this.exhaustTimer = 0;
    this.activeCall = null;
    this.callTimer = 0;
    this.hornCooldown = 0;
    this.transitioning = false;

    this.cameras.main.fadeIn(260, 20, 12, 22);

    this.graphics = this.add.graphics().setDepth(1);

    // Pre-allocate pool of 10 traffic vehicle sprites
    for (let i = 0; i < 10; i++) {
      const sh = this.add.ellipse(0, 0, 10, 4, 0x1c1218, 0.45).setVisible(false);
      const sp = this.add.image(0, 0, 'traffic_auto').setOrigin(0.5, 1).setVisible(false);
      this.trafficShadows.push(sh);
      this.trafficSprites.push(sp);
    }

    // Player shadow & rear scooter sprite
    this.playerShadow = this.add.ellipse(240, 260, 48, 12, 0x1c1218, 0.55).setDepth(500);
    this.playerSprite = this.add
      .image(240, 261, 'rider_rear_center')
      .setOrigin(0.5, 1)
      .setScale(0.95)
      .setDepth(505);

    this.cursors = this.input.keyboard?.createCursorKeys();
    if (this.input.keyboard) {
      this.wasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      };
      this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.hKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.H);
    }

    this.updateHUD();
    spawnToast('WEAVE THROUGH TRAFFIC!');
  }

  private updateHUD(): void {
    const progress = Math.min(1, this.distanceTraveled / this.mission.roadDistanceM);
    showRoadHUD(
      this.mission,
      gameState.timeRemaining,
      progress,
      this.speed,
      gameState.nearMissCount,
      this.activeCall,
    );
  }

  private triggerHorn(): void {
    if (this.hornCooldown > 0) return;
    this.hornCooldown = 0.55;
    sfx.playHorn();
    const ring = this.add.ellipse(this.playerSprite.x, this.playerSprite.y - 36, 18, 8);
    ring.setStrokeStyle(2, 0xffe37a, 0.9).setDepth(510);
    this.hornRings.push(ring);
    this.tweens.add({
      targets: ring,
      scaleX: 4.2,
      scaleY: 3.6,
      alpha: 0,
      y: this.playerSprite.y - 68,
      duration: 380,
      onComplete: () => {
        ring.destroy();
      },
    });
    // Nudge autos gently to show reaction!
    this.cars.forEach((c) => {
      if (c.z < 0.45 && c.lane === Math.round(this.playerX)) {
        c.speed += 7;
      }
    });
  }

  private spawnTraffic(): void {
    if (this.cars.length >= 6) return;
    const lanes = [-0.72, 0, 0.72];
    const laneIdx = Phaser.Math.Between(0, 2);
    const lane = lanes[laneIdx];

    // Don't stack on top of another car near the horizon
    if (this.cars.some((c) => Math.abs(c.lane - lane) < 0.25 && c.z > 0.78)) return;

    const roll = Math.random();
    let spriteKey: TrafficCar['spriteKey'] = 'traffic_auto';
    let baseWidth = 50;
    let baseHeight = 58;
    let speed = 26;
    if (roll > 0.68) {
      spriteKey = 'traffic_bus';
      baseWidth = 63;
      baseHeight = 78;
      speed = 20;
    } else if (roll > 0.36) {
      spriteKey = 'traffic_car';
      baseWidth = 56;
      baseHeight = 52;
      speed = 32;
    }

    this.cars.push({
      lane,
      z: 1.02,
      speed,
      spriteKey,
      baseWidth,
      baseHeight,
      nearMissed: false,
      hit: false,
    });
  }

  private drawWorld(): void {
    const g = this.graphics;
    g.clear();

    const horizonY = 108;
    const screenW = 480;
    const screenH = 270;

    // 1. Golden-hour sunset sky bands
    const skyBands: [number, number, number][] = [
      [0, 22, 0x3d2944],
      [22, 42, 0x6b3a54],
      [42, 62, 0xa84e4c],
      [62, 80, 0xd96b43],
      [80, 96, 0xf59e42],
      [96, horizonY, 0xfbd38d],
    ];
    for (const [y0, y1, color] of skyBands) {
      g.fillStyle(color, 1);
      g.fillRect(0, y0, screenW, y1 - y0);
    }

    // Glowing sunset sun hovering behind the skyline
    const sunX = 240 - this.roadCurve * 42;
    g.fillStyle(0xffefc2, 0.35);
    g.fillCircle(sunX, 88, 36);
    g.fillStyle(0xfff3d6, 1);
    g.fillCircle(sunX, 90, 22);

    // Distant Indian skyline silhouette (shifts subtly with road curve!)
    const skylineShift = -this.roadCurve * 55;
    g.fillStyle(0x523144, 1);
    const buildings = [
      [-40, 28, 32],
      [-10, 34, 42],
      [24, 24, 26],
      [50, 36, 48],
      [88, 28, 30],
      [118, 42, 54],
      [162, 26, 28],
      [190, 38, 34],
      [230, 30, 22],
      [262, 42, 46],
      [306, 28, 34],
      [336, 36, 52],
      [374, 30, 30],
      [406, 44, 40],
      [452, 34, 32],
      [486, 40, 38],
    ];
    buildings.forEach(([bx, bw, bh]) => {
      const rx = Math.round(bx + skylineShift);
      g.fillRect(rx, horizonY - bh, bw, bh + 4);
      // Warm rooftop water tank hint
      if (bh > 42) g.fillRect(rx + 8, horizonY - bh - 5, 7, 5);
    });

    // Subtle warm sunset ground base
    g.fillStyle(0x6e4a3d, 1);
    g.fillRect(0, horizonY, screenW, screenH - horizonY);

    // 2. Pseudo-3D perspective road strips
    const strips = 54;
    for (let i = 0; i < strips; i++) {
      const t0 = i / strips;
      const t1 = (i + 1) / strips;
      // Non-linear projection curve for authentic 2.5D speed feel
      const p0 = t0 * t0;
      const p1 = t1 * t1;
      const y0 = Math.floor(horizonY + p0 * (screenH - horizonY));
      const y1 = Math.ceil(horizonY + p1 * (screenH - horizonY));
      const bandH = Math.max(1, y1 - y0);

      // Perspective road width & lateral curve offset
      const halfW = 18 + p0 * 176;
      const curveOffset = this.roadCurve * (1 - p0) * (1 - p0) * 115;
      const steerOffset = -this.playerX * p0 * 60;
      const cx = screenW / 2 + curveOffset + steerOffset;

      // Striped band index scrolling toward viewer
      const stripeVal = Math.floor((1 / (t0 + 0.14)) * 1.45 - this.roadScroll * 0.24);
      const isAlt = ((stripeVal % 2) + 2) % 2 === 0;

      // Roadside dirt/grass shoulder
      g.fillStyle(isAlt ? 0x7a513e : 0x6b4537, 1);
      g.fillRect(0, y0, screenW, bandH);

      // Sidewalk/curb strip
      const curbW = Math.max(3, 4 + p0 * 16);
      g.fillStyle(isAlt ? 0xf4b41a : 0x2f2328, 1);
      g.fillRect(cx - halfW - curbW, y0, curbW, bandH);
      g.fillRect(cx + halfW, y0, curbW, bandH);

      // Warm twilight asphalt road
      g.fillStyle(isAlt ? 0x5d5052 : 0x514649, 1);
      g.fillRect(cx - halfW, y0, halfW * 2, bandH);

      // 2 inner dashed lane dividers (creating 3 crisp lanes!)
      if (isAlt && i > 3) {
        const dashW = Math.max(1, Math.floor(1 + p0 * 3));
        const laneOffset = halfW * 0.34;
        g.fillStyle(0xffe9be, 0.82);
        g.fillRect(cx - laneOffset - dashW / 2, y0, dashW, bandH);
        g.fillRect(cx + laneOffset - dashW / 2, y0, dashW, bandH);
      }

      // Parallax neem trees & golden streetlights along road edges
      if (((stripeVal % 4) + 4) % 4 === 0 && i > 2 && i < strips - 2 && i % 4 === 0) {
        const sideDist = halfW + curbW + 10 + p0 * 44;
        const propScale = 0.25 + p0 * 1.15;
        [-1, 1].forEach((side) => {
          const px = cx + side * sideDist;
          if (px < -40 || px > screenW + 40) return;
          // Streetlight pole + amber halo
          const poleH = Math.round(38 * propScale);
          g.fillStyle(0x2d2129, 1);
          g.fillRect(px - 1, y0 - poleH, Math.max(2, Math.round(3 * propScale)), poleH);
          g.fillStyle(0xffd27a, 0.45);
          g.fillCircle(px, y0 - poleH, Math.max(2, 7 * propScale));
          g.fillStyle(0xfff4c2, 1);
          g.fillRect(px - 1, y0 - poleH - 1, Math.max(2, Math.round(4 * propScale)), Math.max(2, Math.round(3 * propScale)));

          // Cozy neem tree further out
          const tx = px + side * Math.round(28 * propScale);
          const trunkH = Math.round(22 * propScale);
          g.fillStyle(0x472d25, 1);
          g.fillRect(tx - 2, y0 - trunkH, Math.max(2, Math.round(4 * propScale)), trunkH);
          g.fillStyle(0x2e4c36, 1);
          g.fillCircle(tx, y0 - trunkH - Math.round(8 * propScale), Math.max(3, Math.round(14 * propScale)));
          g.fillStyle(0x477045, 1);
          g.fillCircle(tx - Math.round(4 * propScale), y0 - trunkH - Math.round(11 * propScale), Math.max(2, Math.round(9 * propScale)));
        });
      }
    }
  }

  private projectPoint(lane: number, z: number): { x: number; y: number; scale: number } {
    const horizonY = 108;
    const screenH = 270;
    const t = Math.max(0.02, 1 - z); // 0 at horizon -> 1 near camera
    const p = t * t;
    const y = horizonY + p * (screenH - horizonY);
    const halfW = 18 + p * 176;
    const curveOffset = this.roadCurve * (1 - p) * (1 - p) * 115;
    const steerOffset = -this.playerX * p * 60;
    const cx = 240 + curveOffset + steerOffset;
    const x = cx + lane * halfW * 0.72;
    const scale = 0.16 + p * 0.96;
    return { x, y, scale };
  }

  update(_time: number, delta: number): void {
    if (this.transitioning) return;
    const dt = Math.min(0.05, delta / 1000);

    // Timer ticks continuously!
    if (gameState.timerActive) {
      gameState.timeRemaining = Math.max(0, gameState.timeRemaining - dt);
    }

    // Steering, boost, brake, horn
    let steer = 0;
    if (this.cursors?.left.isDown || this.wasd?.A.isDown) steer -= 1;
    if (this.cursors?.right.isDown || this.wasd?.D.isDown) steer += 1;
    const boosting = !!(this.cursors?.up.isDown || this.wasd?.W.isDown);
    const braking = !!(this.cursors?.down.isDown || this.wasd?.S.isDown);

    this.playerX = Phaser.Math.Clamp(this.playerX + steer * 1.9 * dt, -0.95, 0.95);

    const targetSpeed = braking ? 22 : boosting ? this.maxSpeed : 56;
    this.speed = Phaser.Math.Linear(this.speed, targetSpeed, dt * (braking ? 5 : 2.4));

    // Gentle golden-hour road curves
    this.curveTimer -= dt;
    if (this.curveTimer <= 0) {
      this.curveTimer = Phaser.Math.FloatBetween(2.8, 5.0);
      this.curveTarget = Phaser.Math.FloatBetween(-0.65, 0.65);
    }
    this.roadCurve = Phaser.Math.Linear(this.roadCurve, this.curveTarget, dt * 0.75);

    // Gentle centrifugal pull on curves (feels super satisfying!)
    this.playerX = Phaser.Math.Clamp(
      this.playerX - this.roadCurve * (this.speed / this.maxSpeed) * 0.18 * dt,
      -0.95,
      0.95,
    );

    // Horn cooldown & trigger
    this.hornCooldown = Math.max(0, this.hornCooldown - dt);
    if (
      (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) ||
      (this.hKey && Phaser.Input.Keyboard.JustDown(this.hKey))
    ) {
      this.triggerHorn();
    }

    // Progress along road (scaled cleanly for 0..92 km/h feel)
    this.roadScroll += this.speed * dt * 1.1;
    this.distanceTraveled += (this.speed / 3.6) * dt * 4.2;

    // Trigger mid-ride customer phone call!
    const progress = this.distanceTraveled / this.mission.roadDistanceM;
    if (!gameState.midCallTriggered && progress >= this.mission.midRideCall.triggerProgress) {
      gameState.midCallTriggered = true;
      this.activeCall = this.mission.midRideCall;
      this.callTimer = 5.6;
      sfx.playPhoneRing();
      spawnToast('📞 CUSTOMER CALLING!');
    }
    if (this.callTimer > 0) {
      this.callTimer -= dt;
      if (this.callTimer <= 0) this.activeCall = null;
    }

    // Spawn traffic based on mission density
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = Phaser.Math.FloatBetween(0.75, 1.45) / this.mission.trafficDensity;
      this.spawnTraffic();
    }

    // Update traffic positions, near-misses & collisions
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      const relSpeed = Math.max(8, this.speed - car.speed);
      car.z -= (relSpeed / 100) * dt;

      // Check collision & near-miss zone right near player
      if (!car.hit && car.z < 0.12 && car.z > -0.02) {
        const laneDiff = Math.abs(car.lane - this.playerX);
        if (laneDiff < 0.34) {
          car.hit = true;
          this.speed = 18;
          this.shakeTime = 0.28;
          gameState.crashes += 1;
          sfx.playCrash();
          if (gameState.crashes >= 3) {
            // Rare, quiet, respectful clinic-exterior moment!
            this.transitioning = true;
            this.cameras.main.fadeOut(650, 14, 10, 18);
            this.cameras.main.once('camerafadeoutcomplete', () => {
              this.scene.start('ClinicScene');
            });
            return;
          }
          spawnToast(`OUCH! (${gameState.crashes}/3) SLOW DOWN!`);
        } else if (!car.nearMissed && laneDiff < 0.64 && this.speed > 45) {
          car.nearMissed = true;
          gameState.nearMissCount += 1;
          gameState.timeRemaining += 3;
          sfx.playNearMiss();
          spawnToast('NEAR MISS! +3s');
        }
      }

      if (car.z < -0.1) {
        this.cars.splice(i, 1);
      }
    }

    // Draw pseudo-3D road + sky
    this.drawWorld();

    // Update traffic sprites sorted back-to-front
    this.cars.sort((a, b) => b.z - a.z);
    for (let i = 0; i < this.trafficSprites.length; i++) {
      const sp = this.trafficSprites[i];
      const sh = this.trafficShadows[i];
      if (i < this.cars.length) {
        const car = this.cars[i];
        const proj = this.projectPoint(car.lane, car.z);
        sp.setTexture(car.spriteKey)
          .setPosition(proj.x, proj.y)
          .setScale(proj.scale * 0.92)
          .setDepth(100 + Math.round((1 - car.z) * 350))
          .setVisible(car.z > 0.01 && car.z < 1.0);
        sh.setPosition(proj.x, proj.y - 1)
          .setDisplaySize(car.baseWidth * proj.scale * 0.92, Math.max(3, 10 * proj.scale))
          .setDepth(99 + Math.round((1 - car.z) * 350))
          .setVisible(car.z > 0.01 && car.z < 1.0);
      } else {
        sp.setVisible(false);
        sh.setVisible(false);
      }
    }

    // Player lean sprite & scooter engine vibration
    const spriteKey =
      steer < -0.1 ? 'rider_rear_left' : steer > 0.1 ? 'rider_rear_right' : 'rider_rear_center';
    const vibeY = Math.sin(this.roadScroll * 1.4) * (boosting ? 1.8 : 0.9);
    const shakeX = this.shakeTime > 0 ? Math.sin(this.shakeTime * 75) * 6 : 0;
    if (this.shakeTime > 0) this.shakeTime -= dt;

    const px = 240 + this.playerX * 12 + shakeX;
    this.playerSprite.setTexture(spriteKey).setPosition(px, 261 + vibeY);
    this.playerShadow.setPosition(px, 260);

    // Exhaust puffs
    this.exhaustTimer += dt;
    if (this.exhaustTimer > (boosting ? 0.05 : 0.11)) {
      this.exhaustTimer = 0;
      const puff = this.add.rectangle(px + 9, 248, 4, 4, boosting ? 0xffcb66 : 0xe8d8c8, 0.55).setDepth(502);
      this.exhausts.push(puff);
      this.tweens.add({
        targets: puff,
        x: px + 14 + Phaser.Math.Between(-3, 5),
        y: 266,
        alpha: 0,
        scale: 2.2,
        duration: 280,
        onComplete: () => puff.destroy(),
      });
    }

    // Check arrival at apartment building!
    if (progress >= 1) {
      this.transitioning = true;
      sfx.playPickup();
      spawnToast('REACHED BUILDING!');
      this.cameras.main.fadeOut(300, 20, 12, 22);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('ApartmentScene');
      });
      return;
    }

    // Throttled HUD refresh
    this.hudTick += dt;
    if (this.hudTick > 0.08) {
      this.hudTick = 0;
      this.updateHUD();
    }
  }
}
