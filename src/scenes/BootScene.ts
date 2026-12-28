import Phaser from 'phaser';
import type { AssetManifest } from '../types';

/**
 * Loads all scenes, portraits, and sprites dynamically from
 * `public/assets/manifest.json` so asset swaps never require code edits.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    this.load.json('asset_manifest', 'assets/manifest.json');
    this.cameras.main.setBackgroundColor('#1f1520');
  }

  create(): void {
    const manifest = this.cache.json.get('asset_manifest') as AssetManifest | undefined;
    if (!manifest) {
      this.scene.start('TitleScene');
      return;
    }

    const loadEntries = (group: Record<string, { key: string; url: string }>) => {
      Object.values(group).forEach((entry) => {
        this.load.image(entry.key, entry.url);
      });
    };

    loadEntries(manifest.scenes);
    loadEntries(manifest.portraits);
    loadEntries(manifest.sprites);

    // Subtle pixel loading bar
    const bar = this.add.rectangle(140, 135, 0, 8, 0xf4b41a).setOrigin(0, 0.5);
    this.add.rectangle(240, 135, 204, 12).setStrokeStyle(2, 0xfff3d6);

    this.load.on('progress', (p: number) => {
      bar.width = 200 * p;
    });

    this.load.once('complete', () => {
      this.scene.start('TitleScene');
    });

    this.load.start();
  }
}
