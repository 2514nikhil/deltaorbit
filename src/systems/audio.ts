// Procedural Web Audio Engine for Delta Orbit
// High-fidelity spatial SFX, zero-allocation noise buffers (lag-free), and dynamic adaptive space music
import { MusicTheme } from '../types';

class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  // Continuous Engine Nodes
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineNoiseNode: AudioBufferSourceNode | null = null;
  private engineNoiseGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  // Pre-allocated static noise buffers (Crucial for eliminating GC pauses & audio thread lag)
  private shortNoiseBuffer: AudioBuffer | null = null;
  private medNoiseBuffer: AudioBuffer | null = null;
  private longNoiseBuffer: AudioBuffer | null = null;
  private rumbleNoiseBuffer: AudioBuffer | null = null;

  // Background Music State
  private ambientGain: GainNode | null = null;
  private combatGain: GainNode | null = null;
  private mathGain: GainNode | null = null;
  private mathTrigWave: PeriodicWave | null = null;
  private mathChebyshevWave: PeriodicWave | null = null;
  private activeMathPadOscs: { osc: OscillatorNode; gain: GainNode }[] = [];
  private mathTelemetry = {
    step: 0,
    sin1: 0,
    cos1: 0,
    carrierFreq: 220,
    modFreq: 356,
    ratio: 1.618,
    pan: 0,
    formula: 'y(t) = sin(2π·fc·t + I(t)·sin(2π·fm·t))'
  };

  private musicTimer: number | null = null;
  private musicStep = 0;
  private currentChordIndex = 0;
  private musicTheme: MusicTheme = 'adaptive';
  private isInCombat = false;
  private isBossActive = false;
  private threatCount = 0;
  private combatCooldownUntil = 0;
  private nextNoteTime = 0;

  // Active ambient drone oscillators for chord pads
  private activePadOscs: { osc: OscillatorNode; gain: GainNode }[] = [];

  // Concurrency & Rate Limiting (Polyphony capping to prevent audio hitching)
  private lastSoundTimes: Record<string, number> = {};
  private activeExplosions = 0;

  private outputBooster: GainNode | null = null;

  private initialized = false;
  private isMuted = false;
  private masterVolume = 1.0;
  private sfxVolume = 0.95;
  private musicVolume = 0.90;

  init() {
    if (this.initialized && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Immediately attempt to resume AudioContext if created suspended
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      // Re-align scheduler clock when transitioning from suspended to running
      this.ctx.onstatechange = () => {
        if (this.ctx && this.ctx.state === 'running') {
          if (this.nextNoteTime < this.ctx.currentTime) {
            this.nextNoteTime = this.ctx.currentTime + 0.05;
          }
        }
      };

      // Dedicated SFX Dynamics Compressor: prevents loud explosions from ducking or clipping music
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-10, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(12, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4.0, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.09, this.ctx.currentTime);

      // Clean Master Output Stage
      this.outputBooster = this.ctx.createGain();
      this.outputBooster.gain.setValueAtTime(1.15, this.ctx.currentTime);

      // Master Gain feeds output booster directly (music stays un-ducked by SFX transients)
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.masterVolume, this.ctx.currentTime);
      this.masterGain.connect(this.outputBooster);
      this.outputBooster.connect(this.ctx.destination);

      // SFX Bus passes through its own compressor before Master Gain
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
      this.sfxGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);

      // Music Bus connects directly to Master Gain so explosions never pause/duck music
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(this.musicVolume, this.ctx.currentTime);
      this.musicGain.connect(this.masterGain);

      // Ambient Sub-Bus
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
      this.ambientGain.connect(this.musicGain);

      // Combat Sub-Bus
      this.combatGain = this.ctx.createGain();
      this.combatGain.gain.setValueAtTime(0.0, this.ctx.currentTime);
      this.combatGain.connect(this.musicGain);

      // Mathematical Generative Music Bus (Pure Trigonometric, Fourier & FM Math)
      this.mathGain = this.ctx.createGain();
      this.mathGain.gain.setValueAtTime(0.0, this.ctx.currentTime);
      this.mathGain.connect(this.musicGain);

      // Pre-compute static noise buffers once to eliminate in-flight allocations
      this.generateNoiseBuffers();

      // Synthesize custom Fourier PeriodicWaves mathematically using Sine and Cosine series
      this.generateMathematicalWavetables();

      // Continuous flight engine drone
      this.startEngineDrone();
      // Keep engine hum quiet until actual flight begins
      this.silenceEngine();

      // Set initial sub-bus volumes according to initial music theme
      this.updateCombatState(this.isInCombat, this.isBossActive);

      // Dynamic space music engine
      this.startMusicEngine();

      this.initialized = true;
    } catch (e) {
      console.warn('AudioContext initialization deferred or unavailable', e);
    }
  }

  getContext(): AudioContext | null {
    return this.ctx;
  }

  isContextRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  async resumeAudio(): Promise<void> {
    if (!this.initialized || !this.ctx) {
      this.init();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
        if (this.nextNoteTime < this.ctx.currentTime) {
          this.nextNoteTime = this.ctx.currentTime + 0.05;
        }
      } catch {}
    }
  }

  // Generate reusable noise buffers once on init (Zero GC pauses during combat)
  private generateNoiseBuffers() {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;

    // 1. Short noise buffer (0.15s) for kinetic shots, laser cracks, and bullet impacts
    const shortLen = Math.floor(sampleRate * 0.15);
    this.shortNoiseBuffer = this.ctx.createBuffer(1, shortLen, sampleRate);
    const shortData = this.shortNoiseBuffer.getChannelData(0);
    for (let i = 0; i < shortLen; i++) {
      shortData[i] = Math.random() * 2 - 1;
    }

    // 2. Medium noise buffer (0.8s) for medium explosions and missile thrusters
    const medLen = Math.floor(sampleRate * 0.8);
    this.medNoiseBuffer = this.ctx.createBuffer(1, medLen, sampleRate);
    const medData = this.medNoiseBuffer.getChannelData(0);
    for (let i = 0; i < medLen; i++) {
      medData[i] = Math.random() * 2 - 1;
    }

    // 3. Long noise buffer (2.2s) for massive capital explosions and planetary roar
    const longLen = Math.floor(sampleRate * 2.2);
    this.longNoiseBuffer = this.ctx.createBuffer(1, longLen, sampleRate);
    const longData = this.longNoiseBuffer.getChannelData(0);
    for (let i = 0; i < longLen; i++) {
      longData[i] = Math.random() * 2 - 1;
    }

    // 4. Low-frequency Brown/Rumble noise (1.8s) for engine afterburners & sub-explosions
    const rumbleLen = Math.floor(sampleRate * 1.8);
    this.rumbleNoiseBuffer = this.ctx.createBuffer(1, rumbleLen, sampleRate);
    const rumbleData = this.rumbleNoiseBuffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < rumbleLen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      rumbleData[i] = lastOut * 3.5;
    }
  }

  // Generate custom PeriodicWaves using Fourier Sine and Cosine series
  // x(t) = sum_{k=1}^N [ a_k * cos(k*omega*t) + b_k * sin(k*omega*t) ]
  private generateMathematicalWavetables() {
    if (!this.ctx) return;
    try {
      const N = 32;
      const real = new Float32Array(N);
      const imag = new Float32Array(N);

      // 1. Trigonometric Shimmer Pad: Harmonic series modulated by Sine & Cosine phases
      // a_k = cos(k * pi / 4) / k^1.25,  b_k = sin(k * pi / 3) / k^0.85
      real[0] = 0;
      imag[0] = 0;
      for (let k = 1; k < N; k++) {
        real[k] = Math.cos((k * Math.PI) / 4) / Math.pow(k, 1.25);
        imag[k] = Math.sin((k * Math.PI) / 3) / Math.pow(k, 0.85);
      }
      this.mathTrigWave = this.ctx.createPeriodicWave(real, imag, { disableNormalization: false });

      // 2. Chebyshev Polynomial Harmonic Wave: T_k(x) = cos(k * arccos(x))
      // Creates warm acoustic resonance via non-linear mathematical polynomial projection
      const realCheby = new Float32Array(N);
      const imagCheby = new Float32Array(N);
      realCheby[0] = 0;
      imagCheby[0] = 0;
      const x0 = 0.65;
      for (let k = 1; k < N; k++) {
        realCheby[k] = (Math.cos(k * Math.acos(x0)) / Math.sqrt(k)) * 0.45;
        imagCheby[k] = (Math.sin(k * Math.asin(x0)) / Math.pow(k, 1.15)) * 0.45;
      }
      this.mathChebyshevWave = this.ctx.createPeriodicWave(realCheby, imagCheby, { disableNormalization: false });
    } catch (e) {
      console.warn('Mathematical PeriodicWave initialization fallback', e);
    }
  }

  // Rate-limiting helper to prevent audio graph saturation & frame drops
  private throttleSound(key: string, minIntervalMs: number): boolean {
    const now = performance.now();
    const last = this.lastSoundTimes[key] || 0;
    if (now - last < minIntervalMs) {
      return false;
    }
    this.lastSoundTimes[key] = now;
    return true;
  }

  // -------------------------------------------------------------
  // ENGINE DRONE & THRUSTERS (Continuous & Dynamic)
  // -------------------------------------------------------------
  private startEngineDrone() {
    if (!this.ctx || !this.sfxGain) return;

    // Dual oscillator engine hum with low-pass filter
    this.engineOsc = this.ctx.createOscillator();
    this.engineSubOsc = this.ctx.createOscillator();
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineGain = this.ctx.createGain();

    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.setValueAtTime(44, this.ctx.currentTime);

    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.setValueAtTime(22, this.ctx.currentTime);

    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.setValueAtTime(120, this.ctx.currentTime);
    this.engineFilter.Q.setValueAtTime(3.2, this.ctx.currentTime);

    this.engineGain.gain.setValueAtTime(0.03, this.ctx.currentTime);

    this.engineOsc.connect(this.engineFilter);
    this.engineSubOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOsc.start();
    this.engineSubOsc.start();
  }

  updateEngine(speedNormalized: number, isBoosting: boolean) {
    if (!this.ctx || !this.engineOsc || !this.engineFilter || !this.engineGain) return;

    const t = this.ctx.currentTime;
    const clampedSpeed = Math.max(0, Math.min(1, speedNormalized));

    const baseFreq = 40 + clampedSpeed * 55 + (isBoosting ? 35 : 0);
    const filterFreq = 110 + clampedSpeed * 380 + (isBoosting ? 500 : 0);
    const targetGain = 0.04 + clampedSpeed * 0.12 + (isBoosting ? 0.14 : 0);

    this.engineOsc.frequency.setTargetAtTime(baseFreq, t, 0.08);
    if (this.engineSubOsc) {
      this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.08);
    }
    this.engineFilter.frequency.setTargetAtTime(filterFreq, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.isMuted ? 0 : targetGain, t, 0.08);
  }

  silenceEngine() {
    if (!this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0, t, 0.05);
  }

  // -------------------------------------------------------------
  // PROCEDURAL DYNAMIC SCI-FI SPACE SYNTHWAVE MUSIC ENGINE
  // Adaptive Flight: Interstellar Cruise Groove -> Intense Dogfight Combat
  // -------------------------------------------------------------
  private startMusicEngine() {
    if (!this.ctx || !this.musicGain) return;

    // Epic Sci-Fi Space Chord Progression (D Dorian / Aeolian Cinematic Suite)
    // 0: D minor 9  (D3, F3, A3, C4, E4) - Deep space starfield exploration
    // 1: Bb Major 7 (Bb2, D3, F3, A3, D4) - Expansive nebula transit
    // 2: C add9     (C3, E3, G3, D4, G4)  - Acceleration & orbital momentum
    // 3: G minor 9  (G2, D3, F3, Bb3, D4) - Distant planetary ring system
    // 4: A minor 7  (A2, E3, G3, C4, E4)  - High-orbit sector boundary
    // 5: F add9     (F2, C3, G3, A3, C4)  - Hyperspace jump staging
    const chords = [
      { name: 'Dm9',  bass: 73.42, notes: [146.83, 174.61, 220.0, 261.63, 329.63] }, // D3, F3, A3, C4, E4
      { name: 'BbM7', bass: 58.27, notes: [116.54, 146.83, 174.61, 220.0, 293.66] }, // Bb2, D3, F3, A3, D4
      { name: 'Cadd9',bass: 65.41, notes: [130.81, 164.81, 196.0, 293.66, 392.0] },  // C3, E3, G3, D4, G4
      { name: 'Gm9',  bass: 98.00, notes: [146.83, 174.61, 233.08, 293.66, 349.23] }, // G2, D3, F3, Bb3, D4
      { name: 'Am7',  bass: 110.0, notes: [164.81, 196.0, 261.63, 329.63, 440.0] },  // A2, E3, G3, C4, E4
      { name: 'Fadd9',bass: 87.31, notes: [130.81, 196.0, 220.0, 261.63, 392.0] }   // F2, G3, A3, C4, G4
    ];

    const BPM = 124; // Classic space dogfight & flight tempo
    const sixteenthDuration = 60 / (BPM * 4); // ~0.121s per 16th step
    const stepsPerBar = 16;
    const barsPerChord = 2;
    const totalChordSteps = stepsPerBar * barsPerChord;

    this.nextNoteTime = this.ctx.currentTime + 0.1;

    // Scheduler tick using lookahead (sample-accurate Web Audio timing, immune to minor frame jitter)
    const scheduleAheadTime = 0.45;

    const tick = () => {
      if (!this.ctx || !this.ambientGain || !this.combatGain || !this.mathGain) return;

      // If AudioContext is suspended, attempt to wake it up and do not queue stale events
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
        return;
      }

      // If scheduler fell behind (due to initial load, tab change, or paused AudioContext),
      // resync nextNoteTime immediately to prevent queuing dozens of overdue notes in the past!
      if (this.nextNoteTime < this.ctx.currentTime) {
        this.nextNoteTime = this.ctx.currentTime + 0.05;
      }

      while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
        try {
          if (this.musicTheme !== 'off' && !this.isMuted) {
            if (this.musicTheme === 'math_trig') {
              // Pure Mathematical Generative Soundtrack (Trigonometric, Fourier & FM Math)
              this.playMathMusicStep(this.musicStep, this.nextNoteTime, sixteenthDuration);
            } else {
              const chordIndex = Math.floor(this.musicStep / totalChordSteps) % chords.length;
              const currentChord = chords[chordIndex];
              const stepInChord = this.musicStep % totalChordSteps;
              const stepInBar = this.musicStep % stepsPerBar;
              const isCombatActive = this.musicTheme === 'combat' || ((this.musicTheme === 'adaptive') && (this.isInCombat || this.isBossActive));

              // 1. Lush Cinematic Space Pad Chords (Swells smoothly at start of each 2-bar chord cycle)
              if (stepInChord === 0) {
                this.playAmbientPadChord(currentChord, totalChordSteps * sixteenthDuration);
              }

              // 2. Rolling Space Synthwave Bassline (Propels ship through space!)
              // In cruise: warm, hypnotic analog roll at 480Hz cutoff.
              // In combat: biting, aggressive acid bass with high resonance at 1150Hz cutoff!
              if (this.musicTheme !== 'ambient') {
                let bassPitch = currentChord.bass;
                if (stepInBar === 6 || stepInBar === 14) {
                  bassPitch = currentChord.bass * 1.5; // Perfect 5th accent
                } else if (stepInBar === 10) {
                  bassPitch = currentChord.bass * 2.0; // Octave leap
                } else if (stepInBar === 15) {
                  bassPitch = currentChord.bass * 1.05946; // Semitone transition
                }
                this.playSpaceRollingBass(bassPitch, this.nextNoteTime, sixteenthDuration * 0.92, isCombatActive);
              } else {
                // Ambient mode: deep, slow resonant sub pulses on quarter notes
                if (stepInBar % 4 === 0) {
                  this.playSpaceRollingBass(currentChord.bass, this.nextNoteTime, sixteenthDuration * 3.6, false);
                }
              }

              // 3. Sci-Fi Space Arpeggiator Lead with Stereo Ping-Pong Echo
              // Weaves crystalline, soaring melodies through the starfield
              if (stepInBar % 2 === 0 || stepInBar === 7 || stepInBar === 11 || (isCombatActive && stepInBar % 2 === 1)) {
                const patternIndex = (Math.floor(this.musicStep / 2) + (stepInBar === 7 ? 3 : 0)) % currentChord.notes.length;
                const octave = (this.musicStep % 16 > 8) ? 2 : 1;
                const arpFreq = currentChord.notes[patternIndex] * octave;
                const pan = Math.sin(this.musicStep * 0.35) * 0.65;
                this.playSpaceArp(arpFreq, this.nextNoteTime, sixteenthDuration * 1.6, pan, stepInBar % 4 === 0, isCombatActive);
              }

              // 4. Rhythm & Space Drums
              if (isCombatActive) {
                // Combat: Punchy 4-on-the-floor electro kick (beats 1, 2, 3, 4)
                if (stepInBar % 4 === 0) {
                  this.playCombatKick(this.nextNoteTime, false, stepInBar === 0);
                }
                // Snappy cyber snare/clap on beats 2 & 4 (steps 4, 12)
                if (stepInBar === 4 || stepInBar === 12) {
                  this.playCombatSnare(this.nextNoteTime);
                }
                // Driving cyber hi-hats on 16th notes
                if (stepInBar % 2 === 1) {
                  const isOpen = stepInBar === 2 || stepInBar === 10 || stepInBar === 14;
                  this.playCyberHat(this.nextNoteTime, isOpen ? 0.28 : 0.20, isOpen, true);
                }
                // Dramatic boss brass stab on bar downbeats when boss dreadnought is active
                if (this.isBossActive && (stepInBar === 0 || stepInBar === 8)) {
                  this.playBossBrassStab(currentChord.notes, this.nextNoteTime, sixteenthDuration * 3.2);
                }
              } else {
                // Cruise Exploration Mode (No Enemies):
                // Steady, cosmic synthwave kickdrum beat keeps the game moving!
                // Kick on beats 1 and 3 (steps 0 and 8) with a syncopated groove pulse on step 10:
                if (stepInBar === 0 || stepInBar === 8 || stepInBar === 10) {
                  const isAccent = stepInBar === 0;
                  this.playCombatKick(this.nextNoteTime, true, isAccent);
                }
                // Smooth cyber hi-hat ticks on offbeats for spaceship momentum
                if (stepInBar % 4 === 2 || stepInBar === 6 || stepInBar === 14) {
                  this.playCyberHat(this.nextNoteTime, 0.22, false, false);
                }
              }
            }
          }
        } catch (stepErr) {
          console.warn('Audio scheduler step warning', stepErr);
        }

        this.musicStep++;
        this.nextNoteTime += sixteenthDuration;
      }
    };

    // Run scheduler timer every 40ms to keep queue full
    this.musicTimer = window.setInterval(tick, 40);
  }

  // Ambient Lush Space Pad Chord - Cinematic analog poly-synth voices with slow lowpass sweep
  private playAmbientPadChord(chord: { bass: number; notes: number[] }, duration: number) {
    if (!this.ctx || !this.ambientGain) return;
    const t = this.nextNoteTime;

    // Dispose old pads gracefully
    this.activePadOscs.forEach(({ osc, gain }) => {
      try {
        gain.gain.setTargetAtTime(0, t, 0.35);
        osc.stop(t + 0.5);
        osc.onended = () => {
          try {
            osc.disconnect();
            gain.disconnect();
          } catch {}
        };
      } catch {}
    });
    this.activePadOscs = [];

    // Filtered pad voices (Lush, rich, cinematic and clearly audible)
    chord.notes.forEach((freq, idx) => {
      if (!this.ctx || !this.ambientGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      // Subtle detune for lush analog chorus effect
      osc.detune.setValueAtTime((idx - 2) * 6, t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, t);
      filter.frequency.linearRampToValueAtTime(780, t + duration * 0.5);
      filter.frequency.linearRampToValueAtTime(380, t + duration);
      filter.Q.setValueAtTime(1.8, t);

      const targetVol = 0.38 / chord.notes.length;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(targetVol, t + 0.7);
      gain.gain.setValueAtTime(targetVol, t + duration - 0.5);
      gain.gain.linearRampToValueAtTime(0.0001, t + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ambientGain);

      osc.start(t);
      osc.stop(t + duration);

      this.activePadOscs.push({ osc, gain });
    });

    // Deep warm resonant bass drone
    const sub = this.ctx.createOscillator();
    const subFilter = this.ctx.createBiquadFilter();
    const subGain = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(chord.bass, t);
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(240, t);
    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.linearRampToValueAtTime(0.26, t + 0.8);
    subGain.gain.linearRampToValueAtTime(0.0001, t + duration);

    sub.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(this.ambientGain);
    sub.start(t);
    sub.stop(t + duration);
    this.activePadOscs.push({ osc: sub, gain: subGain });
  }

  // Hypnotic 16th-note Rolling Space Bassline (Dual-Oscillator: Sawtooth + Sub-Triangle)
  private playSpaceRollingBass(freq: number, startTime: number, duration: number, isCombat: boolean) {
    const targetBus = isCombat ? this.combatGain : this.ambientGain;
    if (!this.ctx || !targetBus) return;

    const osc = this.ctx.createOscillator();
    const subOsc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);

    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(freq * 0.5, startTime);

    filter.type = 'lowpass';
    const initCutoff = isCombat ? 1200 : 500;
    const endCutoff = isCombat ? 260 : 180;
    filter.frequency.setValueAtTime(initCutoff, startTime);
    filter.frequency.exponentialRampToValueAtTime(endCutoff, startTime + duration);
    filter.Q.setValueAtTime(isCombat ? 5.0 : 2.8, startTime);

    const maxVol = isCombat ? 0.46 : 0.36;
    gain.gain.setValueAtTime(maxVol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(filter);
    subOsc.connect(filter);
    filter.connect(gain);
    gain.connect(targetBus);

    osc.start(startTime);
    subOsc.start(startTime);
    osc.stop(startTime + duration);
    subOsc.stop(startTime + duration);

    osc.onended = () => {
      try {
        osc.disconnect();
        subOsc.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // Sci-Fi Space Arpeggiator Lead with Stereo Ping-Pong Echo
  private playSpaceArp(freq: number, startTime: number, duration: number, pan: number, isAccent: boolean, isCombat: boolean) {
    const targetBus = isCombat ? this.combatGain : this.ambientGain;
    if (!this.ctx || !targetBus) return;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = isCombat ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isCombat ? 2100 : 1500, startTime);
    filter.Q.setValueAtTime(2.2, startTime);

    const baseVol = (isAccent ? 0.28 : 0.20) * (isCombat ? 1.2 : 1.0);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(baseVol, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    // Stereo Panning (if StereoPannerNode supported in browser)
    let panner: StereoPannerNode | null = null;
    if (typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.8, Math.min(0.8, pan)), startTime);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(panner);
      panner.connect(targetBus);
    } else {
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(targetBus);
    }

    osc.start(startTime);
    osc.stop(startTime + duration);

    // Simulated stereo ping-pong delay echo (half-beat later, panned to opposite side)
    const echoTime = startTime + duration * 0.45;
    const echoOsc = this.ctx.createOscillator();
    const echoGain = this.ctx.createGain();
    const echoFilter = this.ctx.createBiquadFilter();

    echoOsc.type = 'sine';
    echoOsc.frequency.setValueAtTime(freq, echoTime);
    echoFilter.type = 'lowpass';
    echoFilter.frequency.setValueAtTime(1100, echoTime);

    echoGain.gain.setValueAtTime(baseVol * 0.35, echoTime);
    echoGain.gain.exponentialRampToValueAtTime(0.0001, echoTime + duration * 0.7);

    if (typeof this.ctx.createStereoPanner === 'function') {
      const echoPanner = this.ctx.createStereoPanner();
      echoPanner.pan.setValueAtTime(-pan * 0.8, echoTime);
      echoOsc.connect(echoFilter);
      echoFilter.connect(echoGain);
      echoGain.connect(echoPanner);
      echoPanner.connect(targetBus);
    } else {
      echoOsc.connect(echoFilter);
      echoFilter.connect(echoGain);
      echoGain.connect(targetBus);
    }

    echoOsc.start(echoTime);
    echoOsc.stop(echoTime + duration * 0.75);

    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
        if (panner) panner.disconnect();
      } catch {}
    };
    echoOsc.onended = () => {
      try {
        echoOsc.disconnect();
        echoFilter.disconnect();
        echoGain.disconnect();
      } catch {}
    };
  }

  // Punchy electro cyber kick (combat & propulsion rhythm)
  // Punchy electro cyber kick (combat & propulsion rhythm)
  private playCombatKick(startTime: number, isGentle = false, isAccent = true) {
    const targetBus = isGentle ? this.ambientGain : this.combatGain;
    if (!this.ctx || !targetBus) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Balanced electronic kick frequency envelope:
    // Tight 160Hz -> 52Hz drop delivers punch on all speakers without drowning the sub bus
    osc.type = 'sine';
    const startFreq = isGentle ? (isAccent ? 140 : 120) : (isAccent ? 175 : 155);
    const bodyFreq = isGentle ? 48 : 52;
    const dropTime = isGentle ? 0.038 : 0.042;
    const totalDuration = isGentle ? 0.12 : 0.16;

    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(bodyFreq, startTime + dropTime);
    osc.frequency.exponentialRampToValueAtTime(32, startTime + totalDuration);

    // Calibrated volume: when many enemies are present, slightly trim the kick so it doesn't clip/pump
    let vol = isGentle ? (isAccent ? 0.32 : 0.22) : (isAccent ? 0.44 : 0.38);
    if (!isGentle && this.threatCount > 4) {
      vol *= Math.max(0.72, 1.0 - (this.threatCount - 4) * 0.035);
    }

    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + totalDuration);

    // Fast acoustic click transient for clean mix separation
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(260, startTime);
    clickOsc.frequency.exponentialRampToValueAtTime(80, startTime + 0.015);
    clickGain.gain.setValueAtTime(vol * 0.32, startTime);
    clickGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.018);

    osc.connect(gain);
    gain.connect(targetBus);

    clickOsc.connect(clickGain);
    clickGain.connect(targetBus);

    osc.start(startTime);
    clickOsc.start(startTime);
    osc.stop(startTime + totalDuration + 0.02);
    clickOsc.stop(startTime + 0.025);

    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
        clickOsc.disconnect();
        clickGain.disconnect();
      } catch {}
    };
  }

  // Snappy cyber electro snare / clap
  private playCombatSnare(startTime: number) {
    if (!this.ctx || !this.combatGain || !this.medNoiseBuffer) return;

    // Body tone
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(230, startTime);
    osc.frequency.exponentialRampToValueAtTime(95, startTime + 0.10);
    oscGain.gain.setValueAtTime(0.35, startTime);
    oscGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.11);
    osc.connect(oscGain);
    oscGain.connect(this.combatGain);
    osc.start(startTime);
    osc.stop(startTime + 0.12);

    // Snappy noise burst
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.medNoiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1400, startTime);
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.42, startTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.15);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.combatGain);

    noise.start(startTime);
    noise.stop(startTime + 0.16);

    noise.onended = () => {
      try {
        osc.disconnect();
        oscGain.disconnect();
        noise.disconnect();
        filter.disconnect();
        noiseGain.disconnect();
      } catch {}
    };
  }

  // Crisp cyber hi-hat pulse (closed or sizzle open)
  private playCyberHat(startTime: number, volume: number, isOpen = false, isCombat = true) {
    const targetBus = isCombat ? this.combatGain : this.ambientGain;
    if (!this.ctx || !targetBus || !this.shortNoiseBuffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.shortNoiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7200, startTime);

    const gain = this.ctx.createGain();
    const duration = isOpen ? 0.16 : 0.05;
    gain.gain.setValueAtTime(volume * 0.40, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(targetBus);

    noise.start(startTime);
    noise.stop(startTime + duration + 0.01);
    noise.onended = () => {
      try {
        noise.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // Dramatic cinematic sci-fi brass stab for boss dreadnoughts
  private playBossBrassStab(notes: number[], startTime: number, duration: number) {
    if (!this.ctx || !this.combatGain) return;

    notes.slice(0, 3).forEach((freq, idx) => {
      if (!this.ctx || !this.combatGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 1.5, startTime);
      osc.detune.setValueAtTime((idx - 1) * 12, startTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, startTime);
      filter.frequency.exponentialRampToValueAtTime(550, startTime + duration);
      filter.Q.setValueAtTime(4.0, startTime);

      gain.gain.setValueAtTime(0.24, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.combatGain);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);
      osc.onended = () => {
        try {
          osc.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {}
      };
    });
  }

  // -------------------------------------------------------------
  // PURE MATHEMATICAL GENERATIVE MUSIC SYSTEM
  // Trigonometry, Fourier Series, Lissajous Curves & FM Mathematics
  // -------------------------------------------------------------

  private playMathMusicStep(step: number, startTime: number, stepDuration: number) {
    if (!this.ctx || !this.mathGain) return;

    // Mathematical constants
    const phi = 1.618033988749895; // Golden Ratio
    const goldenAngle = 2 * Math.PI * (1 - 1 / phi); // ~2.39996 rad

    // Phase angles generated continuously via trigonometry:
    // theta1: Golden spiral orbit
    // theta2: Harmonic prime ratio 7th
    // theta3: Modulo harmonic cycle
    const theta1 = step * goldenAngle;
    const theta2 = step * (Math.PI / 7);
    const theta3 = step * (Math.PI / 12);

    const sin1 = Math.sin(theta1);
    const cos1 = Math.cos(theta2);
    const sin3 = Math.sin(theta3);

    // Lissajous 3D Spatial Trajectory: x(t) = sin(3t + pi/4) * cos(2t)
    const lissajousPan = Math.sin(3 * (step * 0.08) + Math.PI / 4) * Math.cos(2 * (step * 0.08));

    // Update live telemetry for HUD / UI Oscilloscope
    this.mathTelemetry.step = step;
    this.mathTelemetry.sin1 = sin1;
    this.mathTelemetry.cos1 = cos1;
    this.mathTelemetry.pan = lissajousPan;

    // 1. MATHEMATICAL FM SYNTHESIS (Chowning's Formula: y(t) = sin(2pi*fc*t + I*sin(2pi*fm*t)))
    // Evaluate wave superposition threshold for melodic note onset:
    const melodyThreshold = sin1 + 0.5 * cos1;
    if (melodyThreshold > 0.12) {
      // Calculate pitch mathematically: Pythagorean scale degree = round(4*sin1 + 3*cos1 + 2*sin3)
      const pitchDegree = Math.round(4 * sin1 + 3 * cos1 + 2 * sin3);
      // D Dorian Base (D4 = 293.66 Hz): f = 293.66 * 2^(degree / 12)
      const octaveShift = Math.floor(pitchDegree / 12) * 0.5;
      const rawFreq = 293.66 * Math.pow(2, ((pitchDegree % 12) + 12) % 12 / 12 + octaveShift);
      const carrierFreq = Math.max(180, Math.min(880, rawFreq));

      // Frequency modulation ratio: alternates between Golden Ratio (phi), 1.5 (Perfect 5th), and 2.0 (Octave)
      const ratio = step % 3 === 0 ? phi : (step % 3 === 1 ? 1.5 : 2.0);
      const modFreq = carrierFreq * ratio;
      // Modulation index dynamically shaped by cosine wave:
      const modIndex = 110 * (1 + Math.cos(theta1)) * 0.5 + 35;

      this.mathTelemetry.carrierFreq = Math.round(carrierFreq);
      this.mathTelemetry.modFreq = Math.round(modFreq);
      this.mathTelemetry.ratio = Number(ratio.toFixed(3));
      this.mathTelemetry.formula = `fc=${Math.round(carrierFreq)}Hz, fm=${Math.round(modFreq)}Hz, I=${Math.round(modIndex)}, pan=${lissajousPan.toFixed(2)}`;

      this.playMathFMNote(carrierFreq, modFreq, modIndex, startTime, stepDuration * 2.2, lissajousPan);
    }

    // 2. MATHEMATICAL BASSLINE (Trigonometric & Modulo Harmonic Selection)
    // 16th-note rolling pulse driven by cosine gating
    const bassTrigger = Math.cos(step * (Math.PI / 2)) > -0.4;
    if (bassTrigger) {
      // Root progression selected by mathematical step cycles:
      const bassCycle = Math.floor(step / 16) % 4;
      const bassRoots = [73.42, 65.41, 58.27, 82.41]; // D2, C2, Bb1, E2
      const root = bassRoots[bassCycle];
      // Interval harmonics derived from step modulo:
      const interval = step % 4 === 2 ? 1.5 : (step % 4 === 3 ? 2.0 : 1.0);
      const bassFreq = root * interval;

      this.playMathBass(bassFreq, startTime, stepDuration * 0.85);
    }

    // 3. MATHEMATICAL FOURIER PAD (Synthesized with Fourier PeriodicWave)
    // Every 16 steps (bar boundary):
    if (step % 16 === 0) {
      const padCycle = Math.floor(step / 16) % 4;
      const padRoots = [146.83, 130.81, 116.54, 164.81]; // D3, C3, Bb2, E3
      const basePad = padRoots[padCycle];
      // Natural mathematical overtone ratios: 1.0, 1.2 (minor 3rd), 1.4983 (perfect 5th), 1.7818 (minor 7th)
      const chordNotes = [basePad, basePad * 1.2, basePad * 1.4983, basePad * 1.7818];
      this.playMathPadChord(chordNotes, startTime, 16 * stepDuration);
    }

    // 4. MATHEMATICAL EUCLIDEAN PERCUSSION (Bjorklund / Wave Product Gating)
    // Kick: Product of sine waves
    const kickGate = Math.sin(step * (Math.PI / 2)) * Math.cos(step * (Math.PI / 4));
    if (kickGate > 0.3 || step % 8 === 0) {
      this.playMathKick(startTime);
    }

    // Hi-hat: Cosine wave threshold
    const hatGate = Math.cos(step * Math.PI * 0.618 + Math.PI / 3);
    if (hatGate > 0.35 || step % 4 === 2) {
      this.playMathHat(startTime, Math.abs(hatGate));
    }
  }

  // Pure Mathematical FM Synthesis (Sine Modulator -> Carrier Frequency AudioParam)
  private playMathFMNote(
    carrierFreq: number,
    modFreq: number,
    modIndex: number,
    startTime: number,
    duration: number,
    panValue: number
  ) {
    if (!this.ctx || !this.mathGain) return;

    // Carrier oscillator (Sine wave)
    const carrier = this.ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(carrierFreq, startTime);

    // Modulator oscillator (Pure Sine wave)
    const modulator = this.ctx.createOscillator();
    modulator.type = 'sine';
    modulator.frequency.setValueAtTime(modFreq, startTime);

    // Modulation Gain (determines modulation index I(t))
    const modGain = this.ctx.createGain();
    modGain.gain.setValueAtTime(modIndex, startTime);
    modGain.gain.exponentialRampToValueAtTime(1.0, startTime + duration);

    // Connect modulator to carrier frequency: carrier.frequency = carrierFreq + I(t)*sin(2pi*fm*t)
    modulator.connect(modGain);
    modGain.connect(carrier.frequency);

    // Volume envelope (Exponential decay)
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, startTime);
    env.gain.linearRampToValueAtTime(0.20, startTime + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    // Lissajous Stereo Panner (if supported)
    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      const clampedPan = Math.max(-1, Math.min(1, panValue));
      panner.pan.setValueAtTime(clampedPan, startTime);
      carrier.connect(env);
      env.connect(panner);
      panner.connect(this.mathGain);
    } else {
      carrier.connect(env);
      env.connect(this.mathGain);
    }

    modulator.start(startTime);
    carrier.start(startTime);

    modulator.stop(startTime + duration);
    carrier.stop(startTime + duration);

    carrier.onended = () => {
      try {
        carrier.disconnect();
        modulator.disconnect();
        modGain.disconnect();
        env.disconnect();
      } catch {}
    };
  }

  // Mathematical bass note with Chebyshev polynomial harmonic wave
  private playMathBass(freq: number, startTime: number, duration: number) {
    if (!this.ctx || !this.mathGain) return;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (this.mathChebyshevWave) {
      osc.setPeriodicWave(this.mathChebyshevWave);
    } else {
      osc.type = 'sawtooth';
    }
    osc.frequency.setValueAtTime(freq, startTime);

    // Filter frequency modulated with cosine wave
    filter.type = 'lowpass';
    const filterFreq = 180 + 240 * (1 + Math.cos(this.musicStep * 0.25)) * 0.5;
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(85, startTime + duration);
    filter.Q.setValueAtTime(3.2, startTime);

    gain.gain.setValueAtTime(0.25, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.mathGain);

    osc.start(startTime);
    osc.stop(startTime + duration);

    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // Mathematical pad chord synthesized via custom Fourier Sine/Cosine PeriodicWave
  private playMathPadChord(notes: number[], startTime: number, duration: number) {
    if (!this.ctx || !this.mathGain) return;

    // Fade out previous pad oscillators
    this.activeMathPadOscs.forEach(({ osc, gain }) => {
      try {
        gain.gain.setTargetAtTime(0, startTime, 0.5);
        osc.stop(startTime + 0.8);
        osc.onended = () => {
          try {
            osc.disconnect();
            gain.disconnect();
          } catch {}
        };
      } catch {}
    });
    this.activeMathPadOscs = [];

    // Create pad voices using the mathematical Fourier wave
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.mathGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      if (this.mathTrigWave) {
        osc.setPeriodicWave(this.mathTrigWave);
      } else {
        osc.type = 'sine';
      }

      osc.frequency.setValueAtTime(freq, startTime);
      // Subtle micro-detune based on golden ratio
      const detuneCents = (idx - 1.5) * (1.6180339887 * 3.5);
      osc.detune.setValueAtTime(detuneCents, startTime);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 1.5, startTime);
      filter.Q.setValueAtTime(1.8, startTime);

      const targetVol = 0.28 / notes.length;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(targetVol, startTime + 1.2);
      gain.gain.setValueAtTime(targetVol, startTime + duration - 0.8);
      gain.gain.linearRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.mathGain);

      osc.start(startTime);
      osc.stop(startTime + duration);

      this.activeMathPadOscs.push({ osc, gain });
    });
  }

  // Pure exponential decay math kick
  private playMathKick(startTime: number) {
    if (!this.ctx || !this.mathGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    // Frequency decay according to exponential equation: f(t) = 145 * e^(-25t) + 38
    osc.frequency.setValueAtTime(145, startTime);
    osc.frequency.exponentialRampToValueAtTime(38, startTime + 0.12);

    gain.gain.setValueAtTime(0.36, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.14);

    osc.connect(gain);
    gain.connect(this.mathGain);

    osc.start(startTime);
    osc.stop(startTime + 0.15);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // Mathematical noise-gated high hat
  private playMathHat(startTime: number, intensity: number) {
    if (!this.ctx || !this.mathGain || !this.shortNoiseBuffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.shortNoiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(8000, startTime);

    const gain = this.ctx.createGain();
    const vol = Math.max(0.08, Math.min(0.24, intensity * 0.22));
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.mathGain);

    noise.start(startTime);
    noise.stop(startTime + 0.05);
    noise.onended = () => {
      try {
        noise.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // Instant audible sound check chime (tests audio context pipeline & speaker output)
  playTestChime() {
    if (!this.ctx) {
      this.init();
    }
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const t = this.ctx.currentTime;
    // Dual-voice sci-fi chord chime (D5 + A5)
    [587.33, 880.0].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.16);

      gain.gain.setValueAtTime(0.38, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(t);
      osc.stop(t + 0.45);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {}
      };
    });
  }

  // Return live telemetry for UI / HUD oscilloscope
  getMathTelemetry() {
    return { ...this.mathTelemetry };
  }

  // Update dynamic combat state for adaptive music transitions
  updateCombatState(inCombat: boolean, bossActive: boolean, threatCount = 0) {
    if (!this.ctx || !this.ambientGain || !this.combatGain || !this.mathGain) return;

    const now = performance.now();
    if (inCombat || bossActive) {
      this.combatCooldownUntil = now + 3200; // Hold combat state for 3.2s after last hostile threat
      this.isInCombat = true;
    } else if (now >= this.combatCooldownUntil) {
      this.isInCombat = false;
    }
    this.isBossActive = bossActive;
    this.threatCount = threatCount;

    const effectiveInCombat = this.isInCombat;
    const t = this.ctx.currentTime;

    if (this.musicTheme === 'math_trig') {
      // Pure mathematical generative music
      this.mathGain.gain.setTargetAtTime(1.0, t, 0.4);
      this.ambientGain.gain.setTargetAtTime(0.0, t, 0.4);
      this.combatGain.gain.setTargetAtTime(0.0, t, 0.4);
    } else if (this.musicTheme === 'adaptive') {
      this.mathGain.gain.setTargetAtTime(0.0, t, 0.4);
      if (bossActive) {
        const combatTarget = threatCount > 6 ? 0.95 : 1.05;
        this.combatGain.gain.setTargetAtTime(combatTarget, t, 0.6);
        this.ambientGain.gain.setTargetAtTime(0.60, t, 0.8);
      } else if (effectiveInCombat) {
        const combatTarget = threatCount > 6 ? 0.88 : threatCount > 3 ? 0.96 : 1.02;
        this.combatGain.gain.setTargetAtTime(combatTarget, t, 0.8);
        this.ambientGain.gain.setTargetAtTime(0.65, t, 1.0);
      } else {
        // Starship cruise: full ambient space synthwave with pads, rolling bass, and cruise drums
        this.combatGain.gain.setTargetAtTime(0.0, t, 1.6);
        this.ambientGain.gain.setTargetAtTime(1.05, t, 1.2);
      }
    } else if (this.musicTheme === 'ambient') {
      this.mathGain.gain.setTargetAtTime(0.0, t, 0.4);
      this.combatGain.gain.setTargetAtTime(0.0, t, 0.5);
      this.ambientGain.gain.setTargetAtTime(1.10, t, 0.5);
    } else if (this.musicTheme === 'combat') {
      this.mathGain.gain.setTargetAtTime(0.0, t, 0.4);
      const combatTarget = threatCount > 6 ? 0.92 : 1.05;
      this.combatGain.gain.setTargetAtTime(combatTarget, t, 0.5);
      this.ambientGain.gain.setTargetAtTime(0.60, t, 0.5);
    } else {
      // Off
      this.mathGain.gain.setTargetAtTime(0.0, t, 0.25);
      this.combatGain.gain.setTargetAtTime(0.0, t, 0.25);
      this.ambientGain.gain.setTargetAtTime(0.0, t, 0.25);
    }
  }

  setMusicTheme(theme: MusicTheme) {
    this.musicTheme = theme;
    this.updateCombatState(this.isInCombat, this.isBossActive);
  }

  getMusicTheme(): MusicTheme {
    return this.musicTheme;
  }

  // -------------------------------------------------------------
  // SOUND EFFECTS (Lag-free, Reusable Buffers, Polyphony Managed)
  // -------------------------------------------------------------

  // SFX: Kinetic Cannon (rapid punchy bullet)
  playKineticFire(isPlayer = true) {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound(isPlayer ? 'player_kinetic' : 'enemy_kinetic', isPlayer ? 35 : 90)) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isPlayer ? 360 : 440, t);
    osc.frequency.exponentialRampToValueAtTime(isPlayer ? 65 : 160, t + 0.08);

    gain.gain.setValueAtTime(isPlayer ? 0.38 : 0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.1);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // SFX: Rapid Pulse / Kinetic Bullet
  playBulletFire(isPlayer = true) {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound(isPlayer ? 'player_bullet' : 'enemy_bullet', isPlayer ? 30 : 95)) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(isPlayer ? 520 : 620, t);
    osc.frequency.exponentialRampToValueAtTime(isPlayer ? 105 : 220, t + 0.05);

    gain.gain.setValueAtTime(isPlayer ? 0.32 : 0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.06);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // SFX: Mini Missile Salvo (whistled micro-rocket chirp)
  playMiniMissileLaunch(isPlayer = true) {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound(isPlayer ? 'player_minimissile' : 'enemy_minimissile', isPlayer ? 45 : 85)) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200 + Math.random() * 180, t);
    osc.frequency.exponentialRampToValueAtTime(310, t + 0.11);

    gain.gain.setValueAtTime(isPlayer ? 0.26 : 0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.13);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // SFX: Laser Beam (resonant thermal beam)
  playLaserFire(isPlayer = true) {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound(isPlayer ? 'player_laser' : 'enemy_laser', isPlayer ? 40 : 80)) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.13);

    gain.gain.setValueAtTime(isPlayer ? 0.30 : 0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.15);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // SFX: Heavy Plasma Cannon
  playPlasmaFire(isPlayer = true) {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound(isPlayer ? 'player_plasma' : 'enemy_plasma', 70)) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.26);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(880, t);
    filter.frequency.exponentialRampToValueAtTime(180, t + 0.26);
    filter.Q.setValueAtTime(5, t);

    gain.gain.setValueAtTime(isPlayer ? 0.52 : 0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.3);
    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // SFX: Homing Missile Launch (Thrust whoosh with zero allocations)
  playMissileLaunch(isPlayer = true) {
    if (!this.ctx || !this.sfxGain || !this.medNoiseBuffer || this.isMuted) return;
    if (!this.throttleSound(isPlayer ? 'player_missile' : 'enemy_missile', 90)) return;

    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.medNoiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(380, t);
    filter.frequency.exponentialRampToValueAtTime(1300, t + 0.32);
    filter.Q.setValueAtTime(2.8, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.linearRampToValueAtTime(isPlayer ? 0.48 : 0.26, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(t);
    noise.stop(t + 0.35);
    noise.onended = () => {
      try {
        noise.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // SFX: EMP Release Shockwave
  playEMPRelease() {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(500, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.6);

    gain.gain.setValueAtTime(0.58, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.68);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // SFX: Explosions (Asteroids, Ships, Bosses) - Polyphony managed
  playExplosion(intensity: 'small' | 'medium' | 'large' = 'medium') {
    if (!this.ctx || !this.sfxGain || !this.medNoiseBuffer || this.isMuted) return;

    // Cap concurrent active explosions to max 3
    if (this.activeExplosions >= 3) return;
    if (!this.throttleSound('explosion', intensity === 'large' ? 60 : 45)) return;

    this.activeExplosions++;
    const t = this.ctx.currentTime;
    const duration = intensity === 'large' ? 0.85 : intensity === 'medium' ? 0.5 : 0.28;

    const noise = this.ctx.createBufferSource();
    noise.buffer = intensity === 'large' && this.longNoiseBuffer ? this.longNoiseBuffer : this.medNoiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const initFreq = intensity === 'large' ? 440 : intensity === 'medium' ? 620 : 800;
    filter.frequency.setValueAtTime(initFreq, t);
    filter.frequency.exponentialRampToValueAtTime(25, t + duration);

    const maxGain = intensity === 'large' ? 0.52 : intensity === 'medium' ? 0.36 : 0.24;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(maxGain, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    // Deep sub-bass resonance punch
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(intensity === 'large' ? 85 : 110, t);
    subOsc.frequency.exponentialRampToValueAtTime(22, t + duration * 0.6);
    subGain.gain.setValueAtTime(maxGain * 0.65, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + duration * 0.6);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);

    noise.start(t);
    subOsc.start(t);
    noise.stop(t + duration);
    subOsc.stop(t + duration);

    noise.onended = () => {
      this.activeExplosions = Math.max(0, this.activeExplosions - 1);
      try {
        noise.disconnect();
        filter.disconnect();
        gain.disconnect();
        subOsc.disconnect();
        subGain.disconnect();
      } catch {}
    };
  }

  // SFX: Impact on Deflector Shield
  playHitShield() {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound('shield_hit', 55)) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1050, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.16);

    gain.gain.setValueAtTime(0.34, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.18);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // SFX: Impact on Metal Hull
  playHitHull() {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound('hull_hit', 55)) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(170, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);

    gain.gain.setValueAtTime(0.42, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.16);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {}
    };
  }

  // SFX: Cargo & Mineral Pickup chime
  playResourcePickup() {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound('resource_pickup', 45)) return;

    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const noteTime = t + idx * 0.045;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0.24, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.14);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(noteTime);
      osc.stop(noteTime + 0.16);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {}
      };
    });
  }

  // SFX: Warp Drive Jump & Hyperspace Jingle
  playWarpJump() {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    const t = this.ctx.currentTime;

    // Rising high-energy resonance sweep
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(75, t);
    osc.frequency.exponentialRampToValueAtTime(1900, t + 0.85);

    gain.gain.setValueAtTime(0.05, t);
    gain.gain.linearRampToValueAtTime(0.55, t + 0.8);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.15);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 1.2);

    // Deep sub boom upon exit
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(90, t + 0.85);
    subOsc.frequency.exponentialRampToValueAtTime(24, t + 1.4);
    subGain.gain.setValueAtTime(0.70, t + 0.85);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 1.45);

    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    subOsc.start(t + 0.85);
    subOsc.stop(t + 1.5);
  }

  // SFX: Physical Collision Impact
  playCollisionImpact() {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound('collision_impact', 90)) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.22);

    gain.gain.setValueAtTime(0.42, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.26);
  }

  // SFX: Supersonic Speed Boom
  playSonicBoom() {
    if (!this.ctx || !this.sfxGain || !this.medNoiseBuffer || this.isMuted) return;
    const t = this.ctx.currentTime;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.medNoiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t);
    filter.frequency.exponentialRampToValueAtTime(45, t + 0.65);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.55, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(t);
    noise.stop(t + 0.7);
  }

  // SFX: Atmosphere Entry Roar
  playLanding() {
    if (!this.ctx || !this.sfxGain || !this.longNoiseBuffer || this.isMuted) return;
    const t = this.ctx.currentTime;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.longNoiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, t);
    filter.frequency.linearRampToValueAtTime(680, t + 0.5);
    filter.frequency.exponentialRampToValueAtTime(90, t + 1.3);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.1, t);
    gain.gain.linearRampToValueAtTime(0.32, t + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.3);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(t);
    noise.stop(t + 1.35);
  }

  // SFX: Warning Alarm
  playWarningAlarm() {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound('warning_alarm', 1200)) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(750, t);
    osc.frequency.setValueAtTime(600, t + 0.15);

    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.35);
  }

  // UI Interactive Sounds
  playUI(type: 'click' | 'purchase' | 'error' = 'click') {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    const t = this.ctx.currentTime;

    if (type === 'purchase') {
      this.playResourcePickup();
      return;
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, t);
      osc.frequency.exponentialRampToValueAtTime(1150, t + 0.035);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      osc.start(t);
      osc.stop(t + 0.05);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.start(t);
      osc.stop(t + 0.15);
    }

    osc.connect(gain);
    gain.connect(this.sfxGain);
  }

  // SFX: Hostile Radar Ping
  playHostilePing() {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound('hostile_ping', 800)) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(860, t);
    osc.frequency.exponentialRampToValueAtTime(430, t + 0.16);

    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.2);
  }

  // SFX: Boss War Horn
  playBossWarning() {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    if (!this.throttleSound('boss_warning', 4000)) return;

    const t = this.ctx.currentTime;
    [64, 96].forEach((freq) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 0.88, t + 1.2);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(300, t);
      filter.frequency.exponentialRampToValueAtTime(90, t + 1.2);

      gain.gain.setValueAtTime(0.34, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.3);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(t);
      osc.stop(t + 1.35);
    });
  }

  // SFX: Celebratory chime for quest completion
  playQuestComplete() {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.08);

      gain.gain.setValueAtTime(0.001, t + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.26, t + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.42);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + i * 0.08);
      osc.stop(t + i * 0.08 + 0.45);
    });
  }

  // SFX: Earth-shattering multi-stage blast when player ship is destroyed
  playPlayerShipExplosion() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;

    // 1. Instant transient crack
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(250, t);
    osc1.frequency.exponentialRampToValueAtTime(32, t + 0.28);
    gain1.gain.setValueAtTime(0.48, t);
    gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc1.connect(gain1);
    gain1.connect(this.sfxGain);
    osc1.start(t);
    osc1.stop(t + 0.35);

    // 2. Deep sub-bass resonance boom
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(75, t);
    subOsc.frequency.exponentialRampToValueAtTime(20, t + 1.2);
    subGain.gain.setValueAtTime(0.68, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    subOsc.start(t);
    subOsc.stop(t + 1.4);

    // 3. Shockwave noise rumble
    if (this.longNoiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.longNoiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(580, t);
      filter.frequency.exponentialRampToValueAtTime(70, t + 1.4);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.62, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.sfxGain);
      noise.start(t);
      noise.stop(t + 1.6);
    }
  }

  // -------------------------------------------------------------
  // VOLUME & MUTE CONTROLS
  // -------------------------------------------------------------
  setMute(mute: boolean) {
    this.isMuted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(mute ? 0 : this.masterVolume, this.ctx.currentTime);
    }
  }

  getMute(): boolean {
    return this.isMuted;
  }

  setVolume(vol: number) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.isMuted) {
      this.masterGain.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);
    }
  }

  getVolume(): number {
    return this.masterVolume;
  }

  setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
    }
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setValueAtTime(this.musicVolume, this.ctx.currentTime);
    }
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }
}

export const soundManager = new SoundManager();
