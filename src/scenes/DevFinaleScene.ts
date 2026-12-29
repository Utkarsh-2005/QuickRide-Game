import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import {
  advanceMission,
  getCurrentMission,
  markFinalePlayed,
  resetMissionRun,
} from '../state/gameState';
import { clearOverlay, showDevFinaleOverlay } from '../ui/overlay';

/**
 * Developer cameo epilogue after completing all 4 main stories + finale:
 * Displays your pixelated creator portrait (when `dev_creator_cameo.png` is
 * added, or a clean golden-hour backdrop until then), shares a thank-you &
 * feedback note, and triggers the browser Notification permission prompt.
 */
export class DevFinaleScene extends Phaser.Scene {
  constructor() {
    super('DevFinaleScene');
  }

  create(): void {
    markFinalePlayed();
    this.cameras.main.fadeIn(450, 20, 12, 22);

    const hasCameo = this.textures.exists('dev_creator_cameo');
    const bgKey = hasCameo ? 'dev_creator_cameo' : 'chai_tapri_bokeh';
    const bg = this.add.image(240, 135, bgKey).setDisplaySize(480, 270);

    this.tweens.add({
      targets: bg,
      scaleX: bg.scaleX * 1.02,
      scaleY: bg.scaleY * 1.02,
      duration: 7500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    showDevFinaleOverlay(
      hasCameo,
      async () => {
        sfx.unlock();
        if (!('Notification' in window)) {
          return 'unsupported';
        }
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          sfx.playSuccess();
          try {
            new Notification('QuickRide — JaldiDrop', {
              body: "You're subscribed! We'll notify you when new stories & deliveries drop.",
            });
          } catch {
            // ignore notification constructor restrictions on some browsers
          }
        }
        return perm;
      },
      () => {
        advanceMission();
        resetMissionRun(getCurrentMission());
        clearOverlay();
        this.scene.start('CutsceneScene');
      },
      () => {
        advanceMission();
        clearOverlay();
        this.scene.start('TitleScene');
      },
    );
  }
}
