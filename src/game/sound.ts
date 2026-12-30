import { readItem, writeItem } from "./helper/storage.ts";
import { PACE_ZONE_ORDER, PaceZone } from "./pace.ts";

// Every sound is made in code with the browser's synthesizer, in the style
// of an old game console, so there are no audio files to download
const storageKey = "cubs-run:muted";
const masterVolume = 0.35;
// A sound that couldn't start within this many seconds is dropped
const maxLateness = 0.3;

interface Tone {
  // Hz; slides from the first to the second when `to` is set
  from: number;
  to?: number;
  duration: number;
  volume?: number;
  type?: OscillatorType;
  // Seconds from now
  delay?: number;
  // Hz the pitch wobbles up and down, like the pea in a whistle
  trill?: number;
}

interface Noise {
  // Hz of the filter that colors the noise; low is a thud, high a hiss
  from: number;
  to?: number;
  duration: number;
  volume?: number;
  filter?: BiquadFilterType;
  delay?: number;
  // Seconds to swell up to full volume
  attack?: number;
}

// Notes in Hz
const C5 = 523;
const E5 = 659;
const G5 = 784;
const C6 = 1047;
const E6 = 1319;

class Sound {
  public isMuted = readItem(storageKey) === "1";

  // Called after muting or unmuting
  public onToggle: (() => void) | null = null;

  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    // Browsers only allow sound after the player taps or presses a key
    ["pointerdown", "pointerup", "keydown"].forEach((type) => {
      document.addEventListener(type, () => this.unlock(), { capture: true });
    });
  }

  public toggleMute() {
    this.isMuted = !this.isMuted;
    writeItem(storageKey, this.isMuted ? "1" : "0");
    if (this.isMuted) {
      this.master?.gain.setValueAtTime(0, this.context!.currentTime);
    } else {
      this.unlock();
      this.master?.gain.setValueAtTime(masterVolume, this.context!.currentTime);
      this.select();
    }
    this.onToggle?.();
  }

  public select() {
    this.play(() => this.tone({ from: G5, duration: 0.06, volume: 0.35 }));
  }

  public start() {
    this.play(() => {
      this.tone({ from: C5, duration: 0.09, volume: 0.4 });
      this.tone({ from: G5, duration: 0.09, volume: 0.4, delay: 0.09 });
      this.tone({ from: C6, duration: 0.18, volume: 0.4, delay: 0.18 });
    });
  }

  // Soft enough to run along to
  public step() {
    this.play(() =>
      this.noise({
        from: 420,
        duration: 0.045,
        volume: 0.22,
        filter: "lowpass",
      })
    );
  }

  public jump() {
    this.play(() =>
      this.tone({ from: 260, to: 620, duration: 0.16, volume: 0.3 })
    );
  }

  public land() {
    this.play(() =>
      this.noise({ from: 300, duration: 0.09, volume: 0.5, filter: "lowpass" })
    );
  }

  public pickup() {
    this.play(() => {
      this.tone({ from: E5, duration: 0.07, volume: 0.4 });
      this.tone({ from: C6, duration: 0.16, volume: 0.4, delay: 0.07 });
    });
  }

  public hit() {
    this.play(() => {
      this.tone({
        from: 220,
        to: 70,
        duration: 0.25,
        volume: 0.5,
        type: "sawtooth",
      });
      this.noise({
        from: 900,
        to: 200,
        duration: 0.15,
        volume: 0.5,
        filter: "lowpass",
      });
    });
  }

  // Higher for a faster pace
  public pace(zone: PaceZone) {
    const from = [330, 415, 494, 622][PACE_ZONE_ORDER.indexOf(zone)];
    this.play(() => this.tone({ from, duration: 0.08, volume: 0.3 }));
  }

  public exhausted() {
    this.play(() => {
      this.tone({
        from: 392,
        to: 330,
        duration: 0.18,
        volume: 0.35,
        type: "triangle",
      });
      this.tone({
        from: 294,
        to: 196,
        duration: 0.4,
        volume: 0.35,
        type: "triangle",
        delay: 0.2,
      });
    });
  }

  public recovered() {
    this.play(() => {
      this.tone({ from: 392, duration: 0.1, volume: 0.35, type: "triangle" });
      this.tone({
        from: C5,
        duration: 0.18,
        volume: 0.35,
        type: "triangle",
        delay: 0.1,
      });
    });
  }

  // Settling into a pace
  public rhythm(delay = 0) {
    this.play(() => {
      [G5, C6, E6].forEach((from, i) => {
        this.tone({
          from,
          duration: 0.12,
          volume: 0.25,
          type: "triangle",
          delay: delay + i * 0.08,
        });
      });
    });
  }

  // One quiet beep per count, so the whistle stands out
  public countdown() {
    this.play(() => this.tone({ from: C5, duration: 0.09, volume: 0.25 }));
  }

  // One long, sharp blow: go
  public turboWhistle() {
    this.play(() => this.whistle(2700, 0.6, 0.4));
  }

  // Two short, softer ones: ease off
  public chillWhistle() {
    this.play(() => {
      this.whistle(2150, 0.14, 0.25);
      this.whistle(2150, 0.18, 0.25, 0.22);
    });
  }

  public redLight() {
    this.play(() => this.tone({ from: 196, duration: 0.2, volume: 0.3 }));
  }

  public greenLight() {
    this.play(() => {
      this.tone({ from: E5, duration: 0.07, volume: 0.3 });
      this.tone({ from: E5, duration: 0.07, volume: 0.3, delay: 0.12 });
    });
  }

  // Clapping and a roar that swells up and fades
  public cheer(volume = 0.35) {
    this.play(() => {
      this.noise({
        from: 700,
        to: 1100,
        duration: 2.4,
        volume,
        filter: "bandpass",
        attack: 0.6,
      });
      for (let i = 0; i < 40; i++) {
        this.noise({
          from: 1500 + Math.random() * 1200,
          duration: 0.03,
          volume: volume * (0.4 + Math.random() * 0.6),
          filter: "bandpass",
          delay: 0.2 + Math.random() * 2,
        });
      }
    });
  }

  // One rising note per star, as they pop in on the results
  public stars(count: number) {
    this.play(() => {
      for (let i = 0; i < count; i++) {
        this.tone({
          from: [G5, C6, E6][i],
          duration: 0.2,
          volume: 0.4,
          delay: 2.1 + i * 0.25,
        });
      }
    });
  }

  public finish() {
    this.play(() => {
      [C5, E5, G5, C6, G5, C6, E6].forEach((from, i) => {
        const isLast = i === 6;
        const duration = isLast ? 0.5 : 0.1;
        const delay = i * 0.12;
        this.tone({ from, duration, volume: 0.4, delay });
        this.tone({
          from: from / 2,
          duration,
          volume: 0.3,
          type: "triangle",
          delay,
        });
      });
    });
    this.cheer(0.5);
  }

  private unlock() {
    if (this.isMuted) {
      return;
    }
    if (!this.context) {
      // Very old browsers simply stay silent
      if (!globalThis.AudioContext) {
        return;
      }
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = masterVolume;
      this.master.connect(this.context.destination);
    }
    if (this.context.state !== "running") {
      this.context.resume().catch(() => {});
    }
  }

  private play(schedule: () => void) {
    if (this.isMuted || !this.context) {
      return;
    }
    if (this.context.state === "running") {
      schedule();
      return;
    }
    // The first tap both allows sound and asks for one
    const askedAt = performance.now();
    this.context.resume().then(() => {
      if (performance.now() - askedAt < maxLateness * 1000) {
        schedule();
      }
    }).catch(() => {});
  }

  // A coach's whistle: a high wobbling note with some breath in it
  private whistle(from: number, duration: number, volume: number, delay = 0) {
    this.tone({ from, duration, volume, type: "sine", delay, trill: 140 });
    this.noise({
      from,
      duration,
      volume: volume * 0.5,
      filter: "bandpass",
      delay,
    });
  }

  private tone(
    {
      from,
      to = from,
      duration,
      volume = 0.5,
      type = "square",
      delay = 0,
      trill = 0,
    }: Tone,
  ) {
    const start = this.context!.currentTime + delay;
    const oscillator = this.context!.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
    oscillator.connect(this.createFade(start, duration, volume, 0.005));
    if (trill > 0) {
      const wobble = this.context!.createOscillator();
      const depth = this.context!.createGain();
      wobble.frequency.value = 32;
      depth.gain.value = trill;
      wobble.connect(depth);
      depth.connect(oscillator.frequency);
      wobble.start(start);
      wobble.stop(start + duration);
    }
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  private noise(
    {
      from,
      to = from,
      duration,
      volume = 0.5,
      filter = "lowpass",
      delay = 0,
      attack = 0.003,
    }: Noise,
  ) {
    const start = this.context!.currentTime + delay;
    const source = this.context!.createBufferSource();
    source.buffer = this.getNoiseBuffer();
    source.loop = true;
    const color = this.context!.createBiquadFilter();
    color.type = filter;
    color.frequency.setValueAtTime(from, start);
    color.frequency.exponentialRampToValueAtTime(to, start + duration);
    source.connect(color);
    color.connect(this.createFade(start, duration, volume, attack));
    source.start(start, Math.random());
    source.stop(start + duration);
  }

  // Up to full volume, then down to nothing, so sounds don't click
  private createFade(
    start: number,
    duration: number,
    volume: number,
    attack: number,
  ) {
    const gain = this.context!.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    gain.connect(this.master!);
    return gain;
  }

  private getNoiseBuffer() {
    if (!this.noiseBuffer) {
      const { sampleRate } = this.context!;
      this.noiseBuffer = this.context!.createBuffer(1, sampleRate, sampleRate);
      const samples = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        samples[i] = Math.random() * 2 - 1;
      }
    }
    return this.noiseBuffer;
  }
}

export const sound = new Sound();
