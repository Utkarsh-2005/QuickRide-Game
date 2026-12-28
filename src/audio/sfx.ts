/**
 * Procedural zero-asset Web Audio SFX synthesizer for QuickRide.
 * Unlocks cleanly on first user interaction.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensure();
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.08,
    endFreq?: number,
    delay = 0,
  ): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playBlip(): void {
    this.tone(420 + Math.random() * 140, 0.045, 'square', 0.03);
  }

  public playPhoneRing(): void {
    this.tone(660, 0.12, 'triangle', 0.09, 680, 0);
    this.tone(880, 0.12, 'triangle', 0.09, 900, 0.13);
    this.tone(660, 0.12, 'triangle', 0.09, 680, 0.34);
    this.tone(880, 0.12, 'triangle', 0.09, 900, 0.47);
  }

  public playPickup(): void {
    this.tone(520, 0.09, 'square', 0.06, 540, 0);
    this.tone(780, 0.14, 'square', 0.06, 860, 0.08);
  }

  public playPackBag(): void {
    this.tone(440, 0.08, 'triangle', 0.09, 440, 0);
    this.tone(660, 0.1, 'triangle', 0.09, 660, 0.08);
    this.tone(880, 0.18, 'triangle', 0.1, 900, 0.16);
  }

  public playHorn(): void {
    // Classic cheerful Indian scooter double-beep!
    this.tone(490, 0.11, 'sawtooth', 0.075, 485, 0);
    this.tone(490, 0.15, 'sawtooth', 0.075, 470, 0.15);
  }

  public playNearMiss(): void {
    this.tone(360, 0.18, 'sine', 0.08, 920, 0);
    this.tone(920, 0.09, 'triangle', 0.05, 1180, 0.1);
  }

  public playCrash(): void {
    this.tone(150, 0.25, 'sawtooth', 0.13, 45, 0);
    this.tone(95, 0.22, 'square', 0.1, 40, 0.02);
  }

  public playDoorbell(): void {
    this.tone(784, 0.22, 'sine', 0.1, 784, 0);
    this.tone(659, 0.36, 'sine', 0.1, 650, 0.22);
  }

  public playSuccess(): void {
    this.tone(523, 0.12, 'triangle', 0.09, 523, 0);
    this.tone(659, 0.12, 'triangle', 0.09, 659, 0.11);
    this.tone(784, 0.14, 'triangle', 0.09, 784, 0.22);
    this.tone(1046, 0.3, 'triangle', 0.11, 1046, 0.34);
  }
}

export const sfx = new SoundEngine();
