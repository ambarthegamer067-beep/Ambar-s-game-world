export class BMWSoundEngine {
  private ctx: AudioContext | null = null;
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private screechNode: AudioBufferSourceNode | null = null;
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private muted = false;
  private initialized = false;
  private isElectric = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Engine harmonic synth (Inline-6 / V8 rumble or EV whine)
      this.osc1 = this.ctx.createOscillator();
      this.osc2 = this.ctx.createOscillator();
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineGain = this.ctx.createGain();

      this.osc1.type = 'sawtooth';
      this.osc2.type = 'triangle';
      this.osc1.frequency.value = 60;
      this.osc2.frequency.value = 120;

      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 280;
      this.engineGain.gain.value = 0;

      this.osc1.connect(this.engineFilter);
      this.osc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);

      this.osc1.start();
      this.osc2.start();

      // Tire screech noise loop
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      this.screechNode = this.ctx.createBufferSource();
      this.screechNode.buffer = noiseBuf;
      this.screechNode.loop = true;

      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1350;
      this.screechFilter.Q.value = 5.5;

      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;

      this.screechNode.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.ctx.destination);
      this.screechNode.start();

      this.initialized = true;
    } catch {
      // Web Audio unavailable
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.muted && this.engineGain && this.screechGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      this.screechGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setEngineProfile(isElectric: boolean): void {
    this.isElectric = isElectric;
    if (!this.osc1 || !this.osc2) return;
    if (isElectric) {
      this.osc1.type = 'sine';
      this.osc2.type = 'triangle';
    } else {
      this.osc1.type = 'sawtooth';
      this.osc2.type = 'triangle';
    }
  }

  public update(speedRatio: number, rpmRatio: number, throttle: number, driftIntensity: number, active: boolean): void {
    if (!this.initialized || !this.ctx || !this.osc1 || !this.osc2 || !this.engineGain || !this.engineFilter || !this.screechGain) return;
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    if (this.isElectric) {
      const f1 = 180 + speedRatio * 560;
      this.osc1.frequency.setTargetAtTime(f1, now, 0.06);
      this.osc2.frequency.setTargetAtTime(f1 * 1.5, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(600 + speedRatio * 1200, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.015 + speedRatio * 0.025 + Math.abs(throttle) * 0.015, now, 0.06);
    } else {
      const baseF = 54 + rpmRatio * 155 + speedRatio * 35;
      this.osc1.frequency.setTargetAtTime(baseF, now, 0.045);
      this.osc2.frequency.setTargetAtTime(baseF * 1.498, now, 0.045); // Sporty I6/V8 growl fifth
      this.engineFilter.frequency.setTargetAtTime(220 + rpmRatio * 780 + Math.abs(throttle) * 280, now, 0.05);
      this.engineGain.gain.setTargetAtTime(0.032 + Math.abs(throttle) * 0.032 + rpmRatio * 0.018, now, 0.05);
    }

    const screechLevel = Math.min(0.045, driftIntensity * 0.04);
    this.screechGain.gain.setTargetAtTime(screechLevel, now, 0.05);
  }

  public playHorn(): void {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    for (const freq of [392, 494]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1200;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.025);
      gain.gain.setValueAtTime(0.045, now + 0.22);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.34);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  public playCashChime(): void {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880, 1174.66];
    notes.forEach((f, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      const t = now + i * 0.075;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.07, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenActive = false;

  public updateSiren(active: boolean, tSec: number): void {
    if (!this.initialized || !this.ctx || this.muted || !active) {
      if (this.sirenGain && this.ctx) {
        this.sirenGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      this.sirenActive = false;
      return;
    }
    if (!this.sirenOsc || !this.sirenGain) {
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenGain = this.ctx.createGain();
      this.sirenOsc.type = 'triangle';
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.ctx.destination);
      this.sirenOsc.start();
    }
    const now = this.ctx.currentTime;
    const wail = 640 + Math.sin(tSec * 5.2) * 260;
    this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.05);
    this.sirenGain.gain.setTargetAtTime(this.sirenActive ? 0.022 : 0.018, now, 0.08);
    this.sirenActive = true;
  }

  public playTrafficHorn(kind: 'auto' | 'car' | 'heavy'): void {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (kind === 'auto') {
      // Classic Indian auto-rickshaw quick double beep-beep
      for (const offset of [0, 0.14]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = 540;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1100;
        filter.Q.value = 2;
        const t = now + offset;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.022, t + 0.015);
        gain.gain.setValueAtTime(0.02, t + 0.085);
        gain.gain.linearRampToValueAtTime(0.001, t + 0.11);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.12);
      }
      return;
    }
    if (kind === 'heavy') {
      // Deep Indian bus / truck dual air horn
      for (const freq of [196, 246.9]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 720;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.028, now + 0.04);
        gain.gain.setValueAtTime(0.026, now + 0.36);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.5);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.52);
      }
      return;
    }
    // Indian car horn (crisp dual-tone)
    for (const freq of [440, 554.37]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1150;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.022, now + 0.02);
      gain.gain.setValueAtTime(0.02, now + 0.18);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.28);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  public playTrainHorn(): void {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Iconic deep Indian Railways WAP-7 twin-chime horn
    for (const freq of [164.8, 220, 277.2]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 540;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.026, now + 0.12);
      gain.gain.setValueAtTime(0.024, now + 0.85);
      gain.gain.linearRampToValueAtTime(0.001, now + 1.35);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.4);
    }
  }

  public playArrestSlam(): void {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Heavy iron prison cell door clang + low thud
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.38);
    subGain.gain.setValueAtTime(0.18, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    sub.connect(subGain);
    subGain.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.48);

    // Metallic bar clang overtones
    for (const freq of [420, 635, 980]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = 7;
      g.gain.setValueAtTime(0.045, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + 0.02);
      osc.stop(now + 0.58);
    }
  }

  public dispose(): void {
    try {
      this.osc1?.stop();
      this.osc2?.stop();
      this.screechNode?.stop();
      this.sirenOsc?.stop();
      this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
  }
}
