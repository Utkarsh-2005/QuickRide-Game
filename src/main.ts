import Phaser from 'phaser';
import './styles.css';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { CutsceneScene } from './scenes/CutsceneScene';
import { DarkStoreScene } from './scenes/DarkStoreScene';
import { TrafficRiderScene } from './scenes/TrafficRiderScene';
import { ApartmentScene } from './scenes/ApartmentScene';
import { ClinicScene } from './scenes/ClinicScene';
import { CelebrationScene } from './scenes/CelebrationScene';
import { SmokeBreakScene } from './scenes/SmokeBreakScene';
import { DevFinaleScene } from './scenes/DevFinaleScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: 480,
  height: 270,
  backgroundColor: '#1f1520',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [
    BootScene,
    TitleScene,
    CutsceneScene,
    DarkStoreScene,
    TrafficRiderScene,
    ApartmentScene,
    ClinicScene,
    CelebrationScene,
    SmokeBreakScene,
    DevFinaleScene,
  ],
};

new Phaser.Game(config);
