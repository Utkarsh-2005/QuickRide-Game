/**
 * Procedural zero-asset Web Audio SFX synthesizer for QuickRide.
 * Unlocks cleanly on first user interaction.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private burnSource: AudioBufferSourceNode | null = null;
  private burnGain: GainNode | null = null;
  private burnFilter: BiquadFilterNode | null = null;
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
    this.tone(540, 0.06, 'sine', 0.024, 580, 0);
    this.tone(760, 0.09, 'triangle', 0.022, 820, 0.055);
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

  public playClinicQuiet(): void {
    // Somber, heavy minor-key descent + lonely distant phone ring
    this.tone(110.0, 1.9, 'sine', 0.045, 108.0, 0);        // Low A2 drone
    this.tone(261.63, 1.1, 'sine', 0.028, 258.0, 0.05);     // C4 (minor 3rd)
    this.tone(329.63, 0.9, 'triangle', 0.018, 311.13, 0.1); // E4 -> Eb4 ache
    this.tone(246.94, 1.35, 'sine', 0.026, 220.0, 0.72);    // B3 -> A3 sigh
    // Distant, muffled missed-call tone
    this.tone(392.0, 0.16, 'sine', 0.014, 388.0, 1.25);
    this.tone(349.23, 0.24, 'sine', 0.012, 345.0, 1.48);
  }

  public playLighterSpark(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    // Soft, muted flint click
    const len = Math.floor(ctx.sampleRate * 0.03);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    const gain = ctx.createGain();
    gain.gain.value = 0.025;
    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  public updateLighterBurn(active: boolean, burningPaper: boolean): void {
    if (!active || this.muted) {
      this.stopLighterBurn();
      return;
    }
    const ctx = this.ensure();
    if (!ctx) return;

    if (!this.burnSource) {
      // Pure stochastic fire/ember noise (zero synthetic oscillators):
      // soft low flame air + organic decaying micro-crackles of burning paper/tobacco
      const len = Math.floor(ctx.sampleRate * 2.0);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let brown = 0;
      let crackleEnv = 0;
      let crackleSign = 1;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        // Soft natural flame air movement
        brown = (brown + 0.025 * w) / 1.025;
        // Organic irregular paper/tobacco micro-crackles (exponentially decaying impulses)
        if (Math.random() < 0.0022) {
          crackleEnv = 0.35 + Math.random() * 0.55;
          crackleSign = Math.random() < 0.5 ? 1 : -1;
        }
        crackleEnv *= 0.965;
        const sizzle = w * crackleEnv * 0.32 * crackleSign;
        data[i] = brown * 1.1 + sizzle;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 0.55;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.015, ctx.currentTime + 0.08);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      this.burnSource = src;
      this.burnFilter = filter;
      this.burnGain = gain;
    }

    if (this.burnFilter && this.burnGain) {
      const targetFreq = burningPaper ? 1850 : 950;
      const targetGain = burningPaper ? 0.028 : 0.014;
      this.burnFilter.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.06);
      this.burnGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.06);
    }
  }

  public stopLighterBurn(): void {
    if (this.burnSource) {
      try {
        this.burnSource.stop();
        this.burnSource.disconnect();
      } catch {
        // ignore if already stopped
      }
      this.burnSource = null;
    }
    this.burnFilter = null;
    this.burnGain = null;
  }

  public playCelebration(): void {
    // Warm golden-hour unlock fanfare
    this.tone(392.0, 0.14, 'triangle', 0.07, 392.0, 0);
    this.tone(493.88, 0.14, 'triangle', 0.07, 493.88, 0.11);
    this.tone(587.33, 0.14, 'triangle', 0.075, 587.33, 0.22);
    this.tone(783.99, 0.42, 'triangle', 0.09, 783.99, 0.34);
    this.tone(987.77, 0.46, 'sine', 0.06, 987.77, 0.42);
  }

  public playSuccess(): void {
    this.tone(523, 0.12, 'triangle', 0.09, 523, 0);
    this.tone(659, 0.12, 'triangle', 0.09, 659, 0.11);
    this.tone(784, 0.14, 'triangle', 0.09, 784, 0.22);
    this.tone(1046, 0.3, 'triangle', 0.11, 1046, 0.34);
  }
}

export const sfx = new SoundEngine();
