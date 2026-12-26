(function () {
  // Per-helicopter physical acoustic profiles (true real-world BPF, blade formants, tail rotor / NOTAR, piston vs. turboshaft!)
  const HELI_ROTOR_PROFILES = {
    r22: {
      // Robin (Robinson R22): 2-blade 515 RPM (17.2 Hz) + Lycoming O-320 4-cyl piston growl + brisk 2-blade tail rotor
      useSample: false,
      bpf: 17.2,
      washFreq: 420,
      washQ: 0.75,
      washGain: 0.24,
      washDepth: 0.52,
      thumpFreq: 118,
      thumpGain: 0.20,
      thumpDepth: 0.58,
      pistonFreq: 86,
      pistonGain: 0.095,
      exhaustFreq: 0,
      exhaustGain: 0,
      tailFreq: 112,
      tailBandFreq: 860,
      tailGain: 0.048,
      notarGain: 0,
      whineFreq: 0,
      whineGain: 0,
      masterScale: 1.26
    },
    md500: {
      // Sparrow (Airbus AS350 / H125): 3-blade 390 RPM (19.5 Hz) airy composite chop + Arriel turboshaft + crisp tail rotor
      useSample: false,
      bpf: 19.5,
      washFreq: 370,
      washQ: 0.68,
      washGain: 0.27,
      washDepth: 0.44,
      thumpFreq: 112,
      thumpGain: 0.24,
      thumpDepth: 0.46,
      pistonFreq: 0,
      pistonGain: 0,
      exhaustFreq: 460,
      exhaustGain: 0.085,
      tailFreq: 74,
      tailBandFreq: 760,
      tailGain: 0.042,
      notarGain: 0,
      whineFreq: 2480,
      whineGain: 0.0046,
      masterScale: 1.28
    },
    littlebird: {
      // Peregrine (MD-902 Explorer NOTAR): silky 5-blade 392 RPM (32.7 Hz) smooth whoosh + NO tail rotor (NOTAR enclosed air-jet!)
      useSample: false,
      bpf: 32.7,
      washFreq: 340,
      washQ: 0.62,
      washGain: 0.25,
      washDepth: 0.24,
      thumpFreq: 105,
      thumpGain: 0.19,
      thumpDepth: 0.26,
      pistonFreq: 0,
      pistonGain: 0,
      exhaustFreq: 520,
      exhaustGain: 0.078,
      tailFreq: 0,
      tailBandFreq: 700,
      tailGain: 0,
      notarGain: 0.082,
      whineFreq: 2620,
      whineGain: 0.0052,
      masterScale: 1.25
    },
    service1a: {
      // Kestrel (4-blade utility turboshaft): tight 4-blade 385 RPM (25.6 Hz) + warm mid-weight exhaust + tail rotor
      useSample: false,
      bpf: 25.6,
      washFreq: 310,
      washQ: 0.72,
      washGain: 0.28,
      washDepth: 0.38,
      thumpFreq: 102,
      thumpGain: 0.29,
      thumpDepth: 0.44,
      pistonFreq: 0,
      pistonGain: 0,
      exhaustFreq: 390,
      exhaustGain: 0.095,
      tailFreq: 68,
      tailBandFreq: 690,
      tailGain: 0.040,
      notarGain: 0,
      whineFreq: 2380,
      whineGain: 0.0042,
      masterScale: 1.28
    },
    uh60: {
      // Raven (Bell UH-1H Huey): real native-pitch 2-blade Huey WHOP-WHOP (10.8 Hz) + deep sub-thump + T53 turbine whistle
      useSample: true,
      startSec: 6.4,
      durSec: 2.0,
      targetBpf: 10.8,
      baseRate: 1.06,
      sampleGain: 0.22,
      bpf: 10.8,
      washFreq: 250,
      washQ: 0.80,
      washGain: 0.14,
      washDepth: 0.65,
      thumpFreq: 86,
      thumpGain: 0.26,
      thumpDepth: 0.72,
      pistonFreq: 0,
      pistonGain: 0,
      exhaustFreq: 340,
      exhaustGain: 0.080,
      tailFreq: 55,
      tailBandFreq: 620,
      tailGain: 0.034,
      notarGain: 0,
      whineFreq: 2310,
      whineGain: 0.0046,
      masterScale: 0.86
    },
    phoenix: {
      // Phoenix (Heavy 4-blade twin-turbine lifter): deep powerful 4-blade 268 RPM (17.8 Hz) with heavy bass formants + twin-jet roar
      useSample: false,
      bpf: 17.8,
      washFreq: 230,
      washQ: 0.74,
      washGain: 0.32,
      washDepth: 0.50,
      thumpFreq: 78,
      thumpGain: 0.40,
      thumpDepth: 0.58,
      pistonFreq: 0,
      pistonGain: 0,
      exhaustFreq: 290,
      exhaustGain: 0.125,
      tailFreq: 58,
      tailBandFreq: 590,
      tailGain: 0.038,
      notarGain: 0,
      whineFreq: 2440,
      whineGain: 0.0050,
      masterScale: 1.28
    },
    gull: {
      // Gull (HAL ALH Dhruv 4-blade twin-turbine utility): smooth modern 4-blade 314 RPM (20.9 Hz) + crisp twin-turboshaft whine & 4-blade tail rotor
      useSample: false,
      bpf: 20.9,
      washFreq: 265,
      washQ: 0.78,
      washGain: 0.29,
      washDepth: 0.44,
      thumpFreq: 86,
      thumpGain: 0.34,
      thumpDepth: 0.48,
      pistonFreq: 0,
      pistonGain: 0,
      exhaustFreq: 315,
      exhaustGain: 0.115,
      tailFreq: 66,
      tailBandFreq: 650,
      tailGain: 0.036,
      notarGain: 0,
      whineFreq: 2680,
      whineGain: 0.0056,
      masterScale: 1.12
    },
    spark: {
      // Spark (Jetson ONE 8-rotor coaxial electric eVTOL): whisper-smooth electric brushless octocopter hum, zero piston/turbine exhaust roar
      useSample: false,
      bpf: 42.0,
      washFreq: 460,
      washQ: 1.10,
      washGain: 0.14,
      washDepth: 0.24,
      thumpFreq: 135,
      thumpGain: 0.08,
      thumpDepth: 0.20,
      pistonFreq: 0,
      pistonGain: 0,
      exhaustFreq: 0,
      exhaustGain: 0,
      tailFreq: 0,
      tailBandFreq: 1400,
      tailGain: 0.025,
      notarGain: 0,
      whineFreq: 1680,
      whineGain: 0.016,
      masterScale: 0.92
    },
    panther: {
      // Panther (SA342 Gazelle 3-blade Astazou turbine + Fenestron shrouded tail): signature high-pitched 387 RPM (19.35 Hz) 3-blade whip + classic Gazelle Fenestron whistle
      useSample: false,
      bpf: 19.35,
      washFreq: 310,
      washQ: 0.85,
      washGain: 0.26,
      washDepth: 0.46,
      thumpFreq: 96,
      thumpGain: 0.28,
      thumpDepth: 0.50,
      pistonFreq: 0,
      pistonGain: 0,
      exhaustFreq: 380,
      exhaustGain: 0.10,
      tailFreq: 112,
      tailBandFreq: 1120,
      tailGain: 0.060,
      notarGain: 0,
      whineFreq: 3120,
      whineGain: 0.0072,
      masterScale: 1.14
    },
    albatross: {
      // Albatross (Airbus AS365 Dauphin 4-blade twin Arriel 2C + Fenestron shrouded tail): crisp 350 RPM (23.3 Hz) 4-blade chop + signature high Fenestron hum
      useSample: false,
      bpf: 23.3,
      washFreq: 270,
      washQ: 0.78,
      washGain: 0.30,
      washDepth: 0.42,
      thumpFreq: 88,
      thumpGain: 0.34,
      thumpDepth: 0.48,
      pistonFreq: 0,
      pistonGain: 0,
      exhaustFreq: 330,
      exhaustGain: 0.11,
      tailFreq: 98,
      tailBandFreq: 980,
      tailGain: 0.052,
      notarGain: 0,
      whineFreq: 2880,
      whineGain: 0.0064,
      masterScale: 1.18
    },
    paladin: {
      // Paladin (Sikorsky SH-60B Seahawk 4-blade twin GE T700 heavy utility): authoritative low 258 RPM (17.2 Hz) blade-slap thump + deep twin-turbine whine
      useSample: false,
      bpf: 17.2,
      washFreq: 220,
      washQ: 0.72,
      washGain: 0.34,
      washDepth: 0.52,
      thumpFreq: 72,
      thumpGain: 0.44,
      thumpDepth: 0.60,
      pistonFreq: 0,
      pistonGain: 0,
      exhaustFreq: 260,
      exhaustGain: 0.135,
      tailFreq: 56,
      tailBandFreq: 560,
      tailGain: 0.040,
      notarGain: 0,
      whineFreq: 2520,
      whineGain: 0.0058,
      masterScale: 1.24
    },
    bluejay: {
      // Blue Jay (Bell 47G Sioux 2-blade Lycoming flat-6 piston): iconic slow 360 RPM (12.0 Hz) deep 2-blade blade-slap + vintage piston rumble
      useSample: false,
      bpf: 12.0,
      washFreq: 240,
      washQ: 0.80,
      washGain: 0.25,
      washDepth: 0.56,
      thumpFreq: 68,
      thumpGain: 0.34,
      thumpDepth: 0.64,
      pistonFreq: 64,
      pistonGain: 0.14,
      exhaustFreq: 210,
      exhaustGain: 0.095,
      tailFreq: 48,
      tailBandFreq: 540,
      tailGain: 0.028,
      notarGain: 0,
      whineFreq: 0,
      whineGain: 0,
      masterScale: 0.96
    }
  };

  const PADS_SONGS = [
    'assets/audio/helipads_filtered_key_launch.mp3',
    'assets/audio/theme_helipads.mp3'
  ];

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.dialogueGain = null;
      this.masterVolume = 0.85;
      this.sfxVolume = 1.0;
      this.dialogueVolume = 1.0;
      this.musicVolume = 1.0;
      this._musicBaseGain = 0.38;
      this.muted = false;
      this.rotorOsc = null;
      this.rotorGain = null;
      this.rotorLfo = null;
      this.sawOsc = null;
      this.sawGain = null;
      this.started = false;
      this.radioCache = {};
      this.radioActiveSource = null;
      this.radioActiveStatic = null;
      this.radioTransmitting = false;
      this._crewToken = 0;
      this._crewActiveSource = null;
      this._crewTimer = null;
      this._crewLastIdx = {};
      this._titleMusic = null;
      this._titleMusicActive = false;
      this._titleMusicFadeTimer = null;
      this._titleMusicUnlockBound = false;
      try {
        this.titleMusicMuted = localStorage.getItem('hh_title_music_muted') === '1';
      } catch (_) {
        this.titleMusicMuted = false;
      }
      this._radioToken = 0;
      this.chaChingBuffer = null;
      this._chaChingLoading = false;
      this.bullseyeBuffer = null;
      this._bullseyeLoading = false;

      // Hybrid physical multi-layer helicopter acoustic engine
      this.menuSilent = true; // Keep splash screen 100% silent until gameplay begins
      this.heliModel = 'r22';
      this._activeSampleModelId = null;
      this.rotorRpm = 0.0;
      this.rotorPackLoading = false;
      this.rotorPackReady = false;
      this.rotorLoopBuffers = {};
      this.rotorSampleSrc = null;
      this.rotorSampleGain = null;
      this.cabinLowShelf = null;
      this.cabinPeakEq = null;
      this.cabinLowpass = null;
      this.rotorBusGain = null;
      this.slapWetGain = null;
      this.slapLoad = 0.0;

      // Physical synthesis layers (zero loops, zero pitched-up formants!)
      this.bpfOsc = null;
      this.washFilter = null;
      this.washModGain = null;
      this.washDepthGain = null;
      this.washLevelGain = null;
      this.thumpFilter = null;
      this.thumpModGain = null;
      this.thumpDepthGain = null;
      this.thumpLevelGain = null;
      this.pistonOsc = null;
      this.pistonFilter = null;
      this.pistonGain = null;
      this.exhaustFilter = null;
      this.exhaustGain = null;
      this.tailOsc = null;
      this.tailFilter = null;
      this.tailModGain = null;
      this.tailDepthGain = null;
      this.tailLevelGain = null;
      this.notarFilter = null;
      this.notarGain = null;

      this.turbineOsc = null;
      this.turbineOsc2 = null;
      this.turbineFilter = null;
      this.turbineGain = null;
    }

    init() {
      if (this.started) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
        if (!this.rotorPackReady && !this.rotorPackLoading) {
          this._loadRotorAudioPack();
      this._loadChaChingSample();
      this._loadBullseyeSample();
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      this.dialogueGain = this.ctx.createGain();
      this.dialogueGain.gain.value = this.dialogueVolume;
      this.dialogueGain.connect(this.masterGain);

      // Fallback synth rotor (fades out automatically once real MP3 rotor loops decode)
      this.rotorOsc = this.ctx.createOscillator();
      this.rotorOsc.type = 'sawtooth';
      this.rotorOsc.frequency.value = 56;

      const rotorFilter = this.ctx.createBiquadFilter();
      rotorFilter.type = 'lowpass';
      rotorFilter.frequency.value = 180;

      this.rotorGain = this.ctx.createGain();
      this.rotorGain.gain.value = 0.0;

      this.rotorLfo = this.ctx.createOscillator();
      this.rotorLfo.type = 'sine';
      this.rotorLfo.frequency.value = 11.5;
      this.rotorLfoDepth = this.ctx.createGain();
      this.rotorLfoDepth.gain.value = 0.045;
      this.rotorLfo.connect(this.rotorLfoDepth);
      this.rotorLfoDepth.connect(this.rotorGain.gain);

      this.rotorOsc.connect(rotorFilter);
      rotorFilter.connect(this.rotorGain);
      this.rotorGain.connect(this.sfxGain || this.masterGain || this.ctx.destination);

      this.rotorOsc.start();
      this.rotorLfo.start();

      // Master Helicopter Rotor/Engine Bus: [All Layers] -> cabinLowShelf -> cabinPeakEq (+ BVI drive) -> cabinLowpass -> rotorBusGain -> masterGain
      this.cabinLowShelf = this.ctx.createBiquadFilter();
      this.cabinLowShelf.type = 'lowshelf';
      this.cabinLowShelf.frequency.value = 100;
      this.cabinLowShelf.gain.value = 0;

      this.cabinPeakEq = this.ctx.createBiquadFilter();
      this.cabinPeakEq.type = 'peaking';
      this.cabinPeakEq.frequency.value = 460;
      this.cabinPeakEq.Q.value = 1.1;
      this.cabinPeakEq.gain.value = 0;

      this.cabinLowpass = this.ctx.createBiquadFilter();
      this.cabinLowpass.type = 'lowpass';
      this.cabinLowpass.frequency.value = 2800;
      this.cabinLowpass.Q.value = 0.65;

      this.rotorBusGain = this.ctx.createGain();
      this.rotorBusGain.gain.value = 0.0;

      this.cabinLowShelf.connect(this.cabinPeakEq);
      this.cabinPeakEq.connect(this.cabinLowpass);
      this.cabinLowpass.connect(this.rotorBusGain);
      this.rotorBusGain.connect(this.sfxGain || this.masterGain || this.ctx.destination);

      // Phase-locked BVI momentum-arrest transient drive (taps main rotor bus cleanly with ZERO phasing)
      const slapDriveFilter = this.ctx.createBiquadFilter();
      slapDriveFilter.type = 'bandpass';
      slapDriveFilter.frequency.value = 440;
      slapDriveFilter.Q.value = 0.9;

      const slapShaper = this.ctx.createWaveShaper();
      const sCurve = new Float32Array(256);
      for (let i = 0; i < 256; i++) {
        const x = (i * 2) / 256 - 1;
        sCurve[i] = Math.tanh(x * 3.4);
      }
      slapShaper.curve = sCurve;

      this.slapWetGain = this.ctx.createGain();
      this.slapWetGain.gain.value = 0.0;

      this.cabinLowShelf.connect(slapDriveFilter);
      slapDriveFilter.connect(slapShaper);
      slapShaper.connect(this.slapWetGain);
      this.slapWetGain.connect(this.cabinLowpass);

      // Layer 1: Native-pitch Huey sample gain (active ONLY for Raven uh60, zero pitch-up!)
      this.rotorSampleGain = this.ctx.createGain();
      this.rotorSampleGain.gain.value = 0.0;
      this.rotorSampleGain.connect(this.cabinLowShelf);

      // Shared 6-second seamless pink/aerodynamic noise buffer for all physical wind/rotor/exhaust layers
      const nLen = this.ctx.sampleRate * 6;
      const noiseBuf = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
      const nd = noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < nLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        nd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
      const nFade = Math.floor(this.ctx.sampleRate * 0.15);
      for (let i = 0; i < nFade; i++) {
        const a = i / nFade;
        nd[nLen - nFade + i] = nd[nLen - nFade + i] * (1 - a) + nd[i] * a;
      }

      const makeNoiseLoop = (offsetSec) => {
        const src = this.ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        src.start(0, offsetSec % 5.5);
        return src;
      };

      // Blade-Pass Frequency (BPF) pulse oscillator (triangle -> gentle soft-shape for organic swush envelope!)
      this.bpfOsc = this.ctx.createOscillator();
      this.bpfOsc.type = 'triangle';
      this.bpfOsc.frequency.value = 17.2;
      this.bpfOsc.start();

      // Layer 2A: Main Rotor Aerodynamic Air-Wash (true blade formants, NEVER pitched up!)
      const washSrc = makeNoiseLoop(0.0);
      this.washFilter = this.ctx.createBiquadFilter();
      this.washFilter.type = 'bandpass';
      this.washFilter.frequency.value = 380;
      this.washFilter.Q.value = 0.72;
      this.washModGain = this.ctx.createGain();
      this.washModGain.gain.value = 0.75;
      this.washDepthGain = this.ctx.createGain();
      this.washDepthGain.gain.value = 0.35;
      this.washLevelGain = this.ctx.createGain();
      this.washLevelGain.gain.value = 0.0;
      this.bpfOsc.connect(this.washDepthGain);
      this.washDepthGain.connect(this.washModGain.gain);
      washSrc.connect(this.washFilter);
      this.washFilter.connect(this.washModGain);
      this.washModGain.connect(this.washLevelGain);
      this.washLevelGain.connect(this.cabinLowShelf);

      // Layer 2B: Main Rotor Sub-Bass Pressure Thump (deep chesty blade-pass pulse)
      const thumpSrc = makeNoiseLoop(1.7);
      this.thumpFilter = this.ctx.createBiquadFilter();
      this.thumpFilter.type = 'lowpass';
      this.thumpFilter.frequency.value = 110;
      this.thumpFilter.Q.value = 1.4;
      this.thumpModGain = this.ctx.createGain();
      this.thumpModGain.gain.value = 0.7;
      this.thumpDepthGain = this.ctx.createGain();
      this.thumpDepthGain.gain.value = 0.45;
      this.thumpLevelGain = this.ctx.createGain();
      this.thumpLevelGain.gain.value = 0.0;
      this.bpfOsc.connect(this.thumpDepthGain);
      this.thumpDepthGain.connect(this.thumpModGain.gain);
      thumpSrc.connect(this.thumpFilter);
      this.thumpFilter.connect(this.thumpModGain);
      this.thumpModGain.connect(this.thumpLevelGain);
      this.thumpLevelGain.connect(this.cabinLowShelf);

      // Layer 3A: 4-Cylinder Boxer Piston Growl (ONLY for Robinson R22!)
      this.pistonOsc = this.ctx.createOscillator();
      this.pistonOsc.type = 'sawtooth';
      this.pistonOsc.frequency.value = 86;
      const pistonShaper = this.ctx.createWaveShaper();
      const pCurve = new Float32Array(256);
      for (let i = 0; i < 256; i++) {
        const x = (i * 2) / 256 - 1;
        pCurve[i] = Math.tanh(x * 2.2);
      }
      pistonShaper.curve = pCurve;
      this.pistonFilter = this.ctx.createBiquadFilter();
      this.pistonFilter.type = 'bandpass';
      this.pistonFilter.frequency.value = 165;
      this.pistonFilter.Q.value = 1.3;
      this.pistonGain = this.ctx.createGain();
      this.pistonGain.gain.value = 0.0;
      this.pistonOsc.connect(pistonShaper);
      pistonShaper.connect(this.pistonFilter);
      this.pistonFilter.connect(this.pistonGain);
      this.pistonGain.connect(this.cabinLowShelf);
      this.pistonOsc.start();

      // Layer 3B: Turboshaft Jet-Exhaust Broadband Roar (all 5 turbine helicopters!)
      const exhaustSrc = makeNoiseLoop(3.1);
      this.exhaustFilter = this.ctx.createBiquadFilter();
      this.exhaustFilter.type = 'bandpass';
      this.exhaustFilter.frequency.value = 380;
      this.exhaustFilter.Q.value = 0.85;
      this.exhaustGain = this.ctx.createGain();
      this.exhaustGain.gain.value = 0.0;
      exhaustSrc.connect(this.exhaustFilter);
      this.exhaustFilter.connect(this.exhaustGain);
      this.exhaustGain.connect(this.cabinLowShelf);

      // Layer 4A: Conventional Tail Rotor High-RPM Air Buzz (off on Peregrine NOTAR!)
      const tailSrc = makeNoiseLoop(4.3);
      this.tailOsc = this.ctx.createOscillator();
      this.tailOsc.type = 'sine';
      this.tailOsc.frequency.value = 80;
      this.tailOsc.start();
      this.tailFilter = this.ctx.createBiquadFilter();
      this.tailFilter.type = 'bandpass';
      this.tailFilter.frequency.value = 760;
      this.tailFilter.Q.value = 1.6;
      this.tailModGain = this.ctx.createGain();
      this.tailModGain.gain.value = 0.65;
      this.tailDepthGain = this.ctx.createGain();
      this.tailDepthGain.gain.value = 0.35;
      this.tailLevelGain = this.ctx.createGain();
      this.tailLevelGain.gain.value = 0.0;
      this.tailOsc.connect(this.tailDepthGain);
      this.tailDepthGain.connect(this.tailModGain.gain);
      tailSrc.connect(this.tailFilter);
      this.tailFilter.connect(this.tailModGain);
      this.tailModGain.connect(this.tailLevelGain);
      this.tailLevelGain.connect(this.cabinLowShelf);

      // Layer 4B: MD-902 NOTAR Enclosed Coanda Jet-Fan Whoosh (ONLY on Peregrine!)
      const notarSrc = makeNoiseLoop(2.4);
      this.notarFilter = this.ctx.createBiquadFilter();
      this.notarFilter.type = 'bandpass';
      this.notarFilter.frequency.value = 680;
      this.notarFilter.Q.value = 1.1;
      this.notarGain = this.ctx.createGain();
      this.notarGain.gain.value = 0.0;
      notarSrc.connect(this.notarFilter);
      this.notarFilter.connect(this.notarGain);
      this.notarGain.connect(this.cabinLowShelf);

      // Very subtle dual-harmonic turboshaft whine (all turbine helicopters; silent on piston Robinson r22)
      this.turbineOsc = this.ctx.createOscillator();
      this.turbineOsc.type = 'sine';
      this.turbineOsc.frequency.value = 2480;

      this.turbineOsc2 = this.ctx.createOscillator();
      this.turbineOsc2.type = 'triangle';
      this.turbineOsc2.frequency.value = 1240;
      const turbineSubGain = this.ctx.createGain();
      turbineSubGain.gain.value = 0.28;

      this.turbineFilter = this.ctx.createBiquadFilter();
      this.turbineFilter.type = 'bandpass';
      this.turbineFilter.frequency.value = 2480;
      this.turbineFilter.Q.value = 2.4;

      this.turbineGain = this.ctx.createGain();
      this.turbineGain.gain.value = 0.0;

      this.turbineOsc.connect(this.turbineFilter);
      this.turbineOsc2.connect(turbineSubGain);
      turbineSubGain.connect(this.turbineFilter);
      this.turbineFilter.connect(this.turbineGain);
      this.turbineGain.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      this.turbineOsc.start();
      this.turbineOsc2.start();

      // Saw / winch buzz
      this.sawOsc = this.ctx.createOscillator();
      this.sawOsc.type = 'square';
      this.sawOsc.frequency.value = 135;
      const sawFilter = this.ctx.createBiquadFilter();
      sawFilter.type = 'bandpass';
      sawFilter.frequency.value = 420;
      this.sawGain = this.ctx.createGain();
      this.sawGain.gain.value = 0;
      this.sawOsc.connect(sawFilter);
      sawFilter.connect(this.sawGain);
      this.sawGain.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      this.sawOsc.start();

      this.started = true;
      if (!this._unlockBound) {
        this._unlockBound = true;
        const unlock = () => {
          if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
          }
        };
        window.addEventListener('pointerdown', unlock, { passive: true });
        window.addEventListener('keydown', unlock, { passive: true });
      }
      this._loadRotorAudioPack();
      this._loadChaChingSample();
      this._loadBullseyeSample();
    }

    _buildSeamlessLoop(srcBuf, startSec, durSec) {
      // Single-Blade-Cycle Granular Rotor Synthesizer:
      // Extracts 4 clean individual blade-pass grains from the flattest center of the clip (eliminating all fly-by Doppler pitch drift & LFO swells!)
      // and circularly overlap-adds them into a 4.5-second pitch-locked, completely non-looping continuous rotor buffer!
      const sr = srcBuf.sampleRate;
      const numCh = srcBuf.numberOfChannels;
      const totalSamples = srcBuf.length;
      const safeStart = Math.max(0.15, Math.min(startSec, Math.max(0.15, srcBuf.duration - durSec - 0.15)));
      const startIdx = Math.floor(safeStart * sr);
      const rawLen = Math.max(Math.floor(0.8 * sr), Math.min(Math.floor(durSec * sr), totalSamples - startIdx));

      // 1. Measure native Blade Pass Frequency (BPF, 5..28 Hz) via envelope autocorrelation
      const ch0 = srcBuf.getChannelData(0);
      const hop = Math.max(1, Math.floor(sr / 240));
      const envRate = sr / hop;
      const envLen = Math.floor(rawLen / hop);
      const env = new Float32Array(envLen);
      for (let i = 0; i < envLen; i++) {
        let sum = 0;
        const base = startIdx + i * hop;
        for (let k = 0; k < hop; k++) {
          const v = ch0[base + k] || 0;
          sum += v * v;
        }
        env[i] = Math.sqrt(sum / hop);
      }

      let envMean = 0;
      for (let i = 0; i < envLen; i++) envMean += env[i];
      envMean /= Math.max(1, envLen);

      const minBpfLag = Math.max(5, Math.floor(envRate / 26));
      const maxBpfLag = Math.min(Math.floor(envLen * 0.42), Math.floor(envRate / 4.8));
      let bestBpfLag = Math.floor(envRate / 10);
      let bestBpfCorr = -1e9;
      for (let lag = minBpfLag; lag <= maxBpfLag; lag++) {
        let corr = 0;
        const n = envLen - lag;
        for (let i = 0; i < n; i++) {
          corr += (env[i] - envMean) * (env[i + lag] - envMean);
        }
        corr /= Math.max(1, n);
        if (corr > bestBpfCorr) {
          bestBpfCorr = corr;
          bestBpfLag = lag;
        }
      }

      const nativeBpf = bestBpfLag > 0 ? envRate / bestBpfLag : 10.0;
      const period = Math.max(Math.floor(sr / 30), Math.min(Math.floor(sr / 4.5), Math.round(sr / nativeBpf)));
      const overlap = Math.floor(period * 0.35);
      const grainLen = period + overlap;

      // 2. Pick 4 adjacent single-blade-pass grains right in the steady center (zero Doppler drift!)
      const centerIdx = startIdx + Math.floor(rawLen * 0.48);
      const grainOffsets = [-2, -1, 0, 1].map((g) => {
        const idx = centerIdx + g * period;
        return Math.max(0, Math.min(totalSamples - grainLen - 1, idx));
      });

      // Normalize each grain's RMS so all 4 grains have identical loudness (zero pulsing!)
      const grainGains = grainOffsets.map((off) => {
        let s = 0;
        for (let i = 0; i < grainLen; i++) {
          const v = ch0[off + i] || 0;
          s += v * v;
        }
        const rms = Math.sqrt(s / grainLen);
        return rms > 0.002 ? 0.25 / rms : 1.0;
      });

      // Raised-cosine overlap-add window (unity sum across overlap region!)
      const win = new Float32Array(grainLen);
      for (let i = 0; i < grainLen; i++) {
        if (i < overlap) {
          win[i] = 0.5 - 0.5 * Math.cos((Math.PI * i) / overlap);
        } else if (i >= period) {
          const k = i - period;
          win[i] = 0.5 + 0.5 * Math.cos((Math.PI * k) / overlap);
        } else {
          win[i] = 1.0;
        }
      }

      // 3. Circularly stitch ~4.5 seconds of non-repeating micro-grains (exact integer number of blade passes!)
      const numBeats = Math.max(24, Math.round(4.5 * nativeBpf));
      const outLen = numBeats * period;
      const out = this.ctx.createBuffer(numCh, outLen, sr);

      // Deterministic pseudo-random grain sequence with subtle organic air-turbulence variation (±3.5%)
      let rngState = (Math.floor(startSec * 1000) ^ 0x5bd1e995) >>> 0;
      const nextRand = () => {
        rngState = (rngState * 1664525 + 1013904223) >>> 0;
        return rngState / 4294967296;
      };
      const beatPlan = [];
      let prevG = -1;
      for (let b = 0; b < numBeats; b++) {
        let g = Math.floor(nextRand() * 4);
        if (g === prevG) g = (g + 1) % 4;
        prevG = g;
        const microAmp = 0.965 + nextRand() * 0.07;
        beatPlan.push({ off: grainOffsets[g], gain: grainGains[g] * microAmp });
      }

      for (let ch = 0; ch < numCh; ch++) {
        const src = srcBuf.getChannelData(ch);
        const dst = out.getChannelData(ch);
        for (let b = 0; b < numBeats; b++) {
          const { off, gain } = beatPlan[b];
          const writeBase = b * period;
          for (let i = 0; i < grainLen; i++) {
            const dstIdx = (writeBase + i) % outLen;
            dst[dstIdx] += (src[off + i] || 0) * gain * win[i];
          }
        }
        // Normalize peak cleanly to 0.88
        let peak = 0;
        for (let i = 0; i < outLen; i++) {
          const a = Math.abs(dst[i]);
          if (a > peak) peak = a;
        }
        if (peak > 0.001) {
          const norm = 0.88 / peak;
          for (let i = 0; i < outLen; i++) {
            dst[i] *= norm;
          }
        }
      }

      out._measuredBpf = nativeBpf;
      return out;
    }

    _dataUriToUint8Array(dataUri) {
      const comma = dataUri.indexOf(',');
      const b64 = comma >= 0 ? dataUri.slice(comma + 1) : dataUri;
      const bin = atob(b64);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    }

    _loadAudioArrayBuffer(url) {
      if (typeof url === 'string' && url.startsWith('data:')) {
        try {
          const bytes = this._dataUriToUint8Array(url);
          return Promise.resolve(bytes.buffer);
        } catch (err) {
          return Promise.reject(err);
        }
      }
      return fetch(url).then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer();
      });
    }

    _loadRotorAudioPack() {
      if (!this.ctx || this.rotorPackLoading || this.rotorPackReady) return;
      this.rotorPackLoading = true;
      const url = window.__ROTOR_AUDIO_URL || 'assets/audio/heli_rotor_pack.mp3';
      this._loadAudioArrayBuffer(url)
        .then((ab) => this.ctx.decodeAudioData(ab))
        .then((decoded) => {
          // Only decode the native-pitch Huey sample for Raven (uh60); other 5 helicopters use pure zero-loop physical synthesis!
          const prof = HELI_ROTOR_PROFILES.uh60;
          if (prof && prof.useSample) {
            const loopBuf = this._buildSeamlessLoop(decoded, prof.startSec, prof.durSec);
            if (prof.targetBpf && loopBuf._measuredBpf >= 4.5 && loopBuf._measuredBpf <= 22) {
              prof._calibratedRate = Math.max(0.95, Math.min(1.28, prof.targetBpf / loopBuf._measuredBpf));
            } else {
              prof._calibratedRate = prof.baseRate;
            }
            this.rotorLoopBuffers.uh60 = loopBuf;
          }
          this.rotorPackReady = true;
          this.rotorPackLoading = false;
          this._startSampleLoopForModel(this.heliModel);
        })
        .catch((err) => {
          console.warn('[Audio] Huey sample pack decode failed, using full physical synthesis:', err);
          this.rotorPackLoading = false;
        });
    }

    _startSampleLoopForModel(modelId) {
      if (!this.ctx) return;
      const key = HELI_ROTOR_PROFILES[modelId] ? modelId : 'r22';
      const prof = HELI_ROTOR_PROFILES[key];
      const t = this.ctx.currentTime;

      // Stop any running sample loop first
      if (this.rotorSampleSrc) {
        try {
          this.rotorSampleSrc.stop();
          this.rotorSampleSrc.disconnect();
        } catch (_) {}
        this.rotorSampleSrc = null;
      }

      // Start native-pitch Huey sample ONLY for Raven (uh60)
      if (prof.useSample && this.rotorPackReady && this.rotorLoopBuffers[key]) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.rotorLoopBuffers[key];
        src.loop = true;
        const baseR = prof._calibratedRate || prof.baseRate;
        src.playbackRate.value = Math.max(0.4, baseR * (0.35 + this.rotorRpm * 0.65));
        src.connect(this.rotorSampleGain);
        src.start();
        this.rotorSampleSrc = src;
      }

      this._activeSampleModelId = key;

      // Configure physical synthesis filters immediately for this aircraft's acoustic signature
      if (this.washFilter) {
        this.washFilter.frequency.setTargetAtTime(prof.washFreq, t, 0.05);
        this.washFilter.Q.setTargetAtTime(prof.washQ, t, 0.05);
      }
      if (this.thumpFilter) {
        this.thumpFilter.frequency.setTargetAtTime(prof.thumpFreq, t, 0.05);
      }
      if (this.exhaustFilter && prof.exhaustFreq > 0) {
        this.exhaustFilter.frequency.setTargetAtTime(prof.exhaustFreq, t, 0.05);
      }
      if (this.tailFilter && prof.tailBandFreq > 0) {
        this.tailFilter.frequency.setTargetAtTime(prof.tailBandFreq, t, 0.05);
      }
    }

    setHelicopterModel(modelId) {
      const next = HELI_ROTOR_PROFILES[modelId] ? modelId : 'r22';
      this.heliModel = next;
      if (this.ctx && (this._activeSampleModelId !== next || (HELI_ROTOR_PROFILES[next].useSample && this.rotorPackReady && !this.rotorSampleSrc))) {
        this._startSampleLoopForModel(next);
      }
    }

    setMenuSilent(silent) {
      this.menuSilent = Boolean(silent);
      if (this.menuSilent) {
        this.rotorRpm = 0;
        this.slapLoad = 0;
        if (this.ctx) {
          const t = this.ctx.currentTime;
          if (this.rotorGain) this.rotorGain.gain.setTargetAtTime(0, t, 0.03);
          if (this.rotorLfoDepth) this.rotorLfoDepth.gain.setTargetAtTime(0, t, 0.03);
          if (this.rotorBusGain) this.rotorBusGain.gain.setTargetAtTime(0, t, 0.03);
          if (this.rotorSampleGain) this.rotorSampleGain.gain.setTargetAtTime(0, t, 0.03);
          if (this.slapWetGain) this.slapWetGain.gain.setTargetAtTime(0, t, 0.03);
          if (this.turbineGain) this.turbineGain.gain.setTargetAtTime(0, t, 0.03);
          if (this.sawGain) this.sawGain.gain.setTargetAtTime(0, t, 0.03);
        }
      } else if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        if (this.masterGain && !this.muted) {
          this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.03);
        }
      }
    }

    _getEffectiveMusicVolume(baseGain) {
      const base = typeof baseGain === 'number' ? baseGain : (this._musicBaseGain || 0.38);
      const master = this.masterVolume != null ? this.masterVolume : 1.0;
      const music = this.musicVolume != null ? this.musicVolume : 1.0;
      return Math.max(0, Math.min(1, base * master * music));
    }

    _syncMusicElementVolume() {
      if (this._titleMusic && this._titleMusicActive && !this._titleMusicFadeTimer) {
        this._titleMusic.volume = this._getEffectiveMusicVolume();
      }
    }

    setVolume(vol) {
      const clamped = Math.max(0, Math.min(1, Number(vol)));
      if (Number.isNaN(clamped)) return;
      this.masterVolume = clamped;
      if (this.masterGain && this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.03);
      }
      this._syncMusicElementVolume();
    }

    setDialogueVolume(vol) {
      const clamped = Math.max(0, Math.min(1, Number(vol)));
      if (Number.isNaN(clamped)) return;
      this.dialogueVolume = clamped;
      if (this.dialogueGain && this.ctx) {
        this.dialogueGain.gain.setTargetAtTime(this.dialogueVolume, this.ctx.currentTime, 0.03);
      }
    }

    setSfxVolume(vol) {
      const clamped = Math.max(0, Math.min(1, Number(vol)));
      if (Number.isNaN(clamped)) return;
      this.sfxVolume = clamped;
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
      }
    }

    setMusicVolume(vol) {
      const clamped = Math.max(0, Math.min(1, Number(vol)));
      if (Number.isNaN(clamped)) return;
      this.musicVolume = clamped;
      this._syncMusicElementVolume();
    }

    setMuted(muted) {
      this.muted = muted;
      if (this._titleMusic) {
        this._titleMusic.muted = Boolean(muted || this.titleMusicMuted);
      }
      if (muted) this.stopRadioVoice();
      if (muted && this.ctx) {
        if (this.rotorGain) this.rotorGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
        if (this.rotorBusGain) this.rotorBusGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
        if (this.rotorSampleGain) this.rotorSampleGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
        if (this.slapWetGain) this.slapWetGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
        if (this.turbineGain) this.turbineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
        if (this.sawGain) this.sawGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
    }

    updateRotor(active, speedRatio, climbing, cutting, opts) {
      if (!this.started || !this.ctx) return;
      if (this.menuSilent) {
        const t0 = this.ctx.currentTime;
        this.rotorRpm = 0;
        this.slapLoad = 0;
        if (this.rotorGain) this.rotorGain.gain.setTargetAtTime(0, t0, 0.03);
        if (this.rotorBusGain) this.rotorBusGain.gain.setTargetAtTime(0, t0, 0.03);
        if (this.rotorSampleGain) this.rotorSampleGain.gain.setTargetAtTime(0, t0, 0.03);
        if (this.slapWetGain) this.slapWetGain.gain.setTargetAtTime(0, t0, 0.03);
        if (this.turbineGain) this.turbineGain.gain.setTargetAtTime(0, t0, 0.03);
        if (this.sawGain) this.sawGain.gain.setTargetAtTime(0, t0, 0.03);
        return;
      }
      if (active && !this.muted && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const t = this.ctx.currentTime;
      const o = opts || {};
      const dt = Math.min(0.1, Math.max(0.008, o.dt || 0.016));
      const grounded = Boolean(o.grounded);
      const coll = typeof o.collective === 'number' ? o.collective : climbing ? 0.85 : 0.45;
      const loadRatio = typeof o.loadRatio === 'number' ? o.loadRatio : 0;
      const inCockpit = Boolean(o.inCockpit);
      const rawSlap = Math.min(1, Math.max(0, typeof o.momentumLoad === 'number' ? o.momentumLoad : 0));

      // Smooth, subtle aerodynamic BVI envelope: gentle rise when arresting momentum, natural decay
      const slapTau = rawSlap > this.slapLoad ? 0.14 : 0.48;
      this.slapLoad += (rawSlap - this.slapLoad) * (1 - Math.exp(-dt / slapTau));
      if (this.slapLoad < 0.005) this.slapLoad = 0;
      const slap = this.slapLoad;

      // Constant-RPM helicopter governor:
      // - In flight: governed rock-steady at 1.00 RPM (collective changes blade pitch bite, NOT RPM!)
      // - Landed / ground idle: gently lowers to 0.78 RPM (spools smoothly back up to 1.00 on liftoff!)
      let targetRpm = 0.0;
      if (active && !this.muted) {
        if (grounded && !climbing && speedRatio < 0.08) {
          targetRpm = 0.78;
        } else {
          targetRpm = 1.0;
        }
      }
      if (typeof o.rpmOverride === 'number' && active && !this.muted) {
        this.rotorRpm = Math.max(0, Math.min(1.1, o.rpmOverride));
      } else {
        const rpmTau = targetRpm > this.rotorRpm ? 0.65 : 1.35;
        const alpha = 1 - Math.exp(-dt / rpmTau);
        this.rotorRpm += (targetRpm - this.rotorRpm) * alpha;
        if (!active && this.rotorRpm < 0.02) this.rotorRpm = 0;
      }

      // Collective blade-angle load (modulates air-wash fullness & bass bite without changing governed RPM)
      const collLoad = Math.max(0, Math.min(1, (coll - 0.15) / 0.75));
      const duck = this.radioTransmitting ? 0.42 : 1.0;

      // Silence legacy saw synth permanently
      this.rotorGain.gain.setTargetAtTime(0, t, 0.04);
      if (this.rotorLfoDepth) this.rotorLfoDepth.gain.setTargetAtTime(0, t, 0.04);

      const prof = HELI_ROTOR_PROFILES[this.heliModel] || HELI_ROTOR_PROFILES.r22;
      if (this._activeSampleModelId !== this.heliModel) {
        this._startSampleLoopForModel(this.heliModel);
      }

      if (this.muted || this.rotorRpm <= 0.02) {
        this.rotorBusGain.gain.setTargetAtTime(0, t, 0.08);
        this.rotorSampleGain.gain.setTargetAtTime(0, t, 0.08);
        this.slapWetGain.gain.setTargetAtTime(0, t, 0.08);
        this.turbineGain.gain.setTargetAtTime(0, t, 0.08);
      } else {
        const rpmScale = (0.35 + this.rotorRpm * 0.65) * (typeof o.replayRate === 'number' ? o.replayRate : 1.0); // 1.00 in governed flight, ~0.86 at ground idle, scaled in slow-mo replay!
        const distAtten = typeof o.distAtten === 'number' ? Math.max(0.18, Math.min(1.0, o.distAtten)) : 1.0;

        // 1. Main Rotor BPF Oscillator (true real-world Hz, rock-steady in flight!)
        this.bpfOsc.frequency.setTargetAtTime(Math.max(3, prof.bpf * rpmScale), t, 0.08);

        // 2A. Aerodynamic Blade Air-Wash (formants stay natural at every blade count!)
        const washDepth = Math.min(0.85, prof.washDepth * (0.85 + collLoad * 0.22 + slap * 0.35));
        this.washModGain.gain.setTargetAtTime(1.0 - washDepth * 0.5, t, 0.08);
        this.washDepthGain.gain.setTargetAtTime(washDepth * 0.5, t, 0.08);
        this.washLevelGain.gain.setTargetAtTime(prof.washGain * (0.82 + collLoad * 0.28 + loadRatio * 0.10), t, 0.08);

        // 2B. Sub-Bass Blade Pressure Thump
        const thumpDepth = Math.min(0.90, prof.thumpDepth * (0.85 + collLoad * 0.22 + slap * 0.38));
        this.thumpModGain.gain.setTargetAtTime(1.0 - thumpDepth * 0.5, t, 0.08);
        this.thumpDepthGain.gain.setTargetAtTime(thumpDepth * 0.5, t, 0.08);
        this.thumpLevelGain.gain.setTargetAtTime(prof.thumpGain * (0.80 + collLoad * 0.32 + loadRatio * 0.12), t, 0.08);

        // 1 (Huey only): Native-pitch real Huey WHOP-WHOP sample layer
        if (prof.useSample && this.rotorSampleSrc) {
          const baseR = prof._calibratedRate || prof.baseRate;
          this.rotorSampleSrc.playbackRate.setTargetAtTime(Math.max(0.4, baseR * rpmScale), t, 0.08);
          this.rotorSampleGain.gain.setTargetAtTime(prof.sampleGain * (0.85 + collLoad * 0.22), t, 0.08);
        } else {
          this.rotorSampleGain.gain.setTargetAtTime(0, t, 0.06);
        }

        // 3A. Piston Engine Growl (Robin R22 only!)
        if (prof.pistonFreq > 0) {
          this.pistonOsc.frequency.setTargetAtTime(prof.pistonFreq * (0.55 + this.rotorRpm * 0.45), t, 0.08);
          this.pistonGain.gain.setTargetAtTime(prof.pistonGain * (0.85 + collLoad * 0.24), t, 0.08);
        } else {
          this.pistonGain.gain.setTargetAtTime(0, t, 0.06);
        }

        // 3B. Turboshaft Jet-Exhaust Broadband Roar (all 5 turbine helicopters!)
        if (prof.exhaustGain > 0) {
          this.exhaustGain.gain.setTargetAtTime(prof.exhaustGain * (0.82 + collLoad * 0.30 + loadRatio * 0.10), t, 0.08);
        } else {
          this.exhaustGain.gain.setTargetAtTime(0, t, 0.06);
        }

        // 4A. Conventional Tail Rotor Buzz (off on MD-902 NOTAR!)
        if (prof.tailGain > 0 && prof.tailFreq > 0) {
          this.tailOsc.frequency.setTargetAtTime(prof.tailFreq * rpmScale, t, 0.08);
          this.tailLevelGain.gain.setTargetAtTime(prof.tailGain * (0.88 + collLoad * 0.18), t, 0.08);
        } else {
          this.tailLevelGain.gain.setTargetAtTime(0, t, 0.06);
        }

        // 4B. MD-902 NOTAR Enclosed Coanda Jet-Fan Whoosh (Peregrine only!)
        if (prof.notarGain > 0) {
          this.notarGain.gain.setTargetAtTime(prof.notarGain * (0.86 + collLoad * 0.20), t, 0.08);
        } else {
          this.notarGain.gain.setTargetAtTime(0, t, 0.06);
        }

        // Master Cabin/Exterior Tone, Heavy Cockpit Muffling & Subtle Momentum-Arrest BVI Slap!
        const extLp = 2600 + collLoad * 350 + slap * 520;
        const lpTarget = inCockpit ? Math.min(440, Math.max(290, 340 + collLoad * 30 + slap * 70)) : extLp;
        this.cabinLowpass.frequency.setTargetAtTime(lpTarget, t, 0.08);
        this.cabinLowShelf.gain.setTargetAtTime(collLoad * 1.8 + slap * 3.4 + (inCockpit ? 2.5 : 0), t, 0.08);
        this.cabinPeakEq.gain.setTargetAtTime(slap * 3.8, t, 0.08);
        this.slapWetGain.gain.setTargetAtTime(slap * 0.42, t, 0.07);

        const busVol =
          prof.masterScale *
          Math.min(1.0, this.rotorRpm / 0.78) *
          (1.0 + slap * 0.34) *
          (inCockpit ? 0.52 : 1.0) *
          distAtten *
          duck;
        this.rotorBusGain.gain.setTargetAtTime(busVol, t, 0.08);

        // 5. Very Subtle Dual-Harmonic Turboshaft Compressor Whine (rock-steady governed RPM, 0 on piston Robin!)
        if (prof.whineFreq > 0) {
          const whineHz = prof.whineFreq * (0.58 + this.rotorRpm * 0.42) * (typeof o.replayRate === 'number' ? o.replayRate : 1.0);
          this.turbineOsc.frequency.setTargetAtTime(whineHz, t, 0.09);
          if (this.turbineOsc2) this.turbineOsc2.frequency.setTargetAtTime(whineHz * 0.502, t, 0.09);
          if (this.turbineFilter) this.turbineFilter.frequency.setTargetAtTime(inCockpit ? whineHz * 0.88 : whineHz, t, 0.09);
          this.turbineGain.gain.setTargetAtTime(
            prof.whineGain * Math.min(1, this.rotorRpm) * (0.88 + collLoad * 0.18) * (inCockpit ? 1.18 : 0.78) * distAtten * duck,
            t,
            0.09
          );
        } else {
          this.turbineGain.gain.setTargetAtTime(0, t, 0.06);
        }
      }

      if (this.muted || !active) {
        this.sawGain.gain.setTargetAtTime(0, t, 0.05);
      } else if (cutting) {
        this.sawOsc.frequency.setTargetAtTime(140 + Math.sin(t * 40) * 18, t, 0.02);
        this.sawGain.gain.setTargetAtTime(0.055, t, 0.03);
      } else {
        this.sawGain.gain.setTargetAtTime(0, t, 0.04);
      }
    }

    playHarvestPop() {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(760, t + 0.14);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    }

    playDeliverChime(count) {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const total = Math.min(notes.length, count + 1);
      for (let i = 0; i < total; i++) {
        const t = this.ctx.currentTime + i * 0.08;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[i], t);
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(g);
        g.connect(this.sfxGain || this.masterGain || this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.48);
      }
    }

    playBump() {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.18);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(g);
      g.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    }

    playBladeSnap() {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const t = this.ctx.currentTime;
      // Metallic screech + sharp snap
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(680, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.32);
      g.gain.setValueAtTime(0.26, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    }

    playExplosion() {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const t = this.ctx.currentTime;

      // Deep sub-bass boom
      const boom = this.ctx.createOscillator();
      const boomG = this.ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(95, t);
      boom.frequency.exponentialRampToValueAtTime(22, t + 0.85);
      boomG.gain.setValueAtTime(0.45, t);
      boomG.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      boom.connect(boomG);
      boomG.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      boom.start(t);
      boom.stop(t + 1.0);

      // Filtered white-noise fireball roar
      const bufSize = Math.floor(this.ctx.sampleRate * 1.1);
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, t);
      filter.frequency.exponentialRampToValueAtTime(140, t + 0.9);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.38, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      noise.start(t);
    }

    playLowFuelAlarm() {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const t = this.ctx.currentTime;
      // Classic dual-pulse aviation cockpit low-fuel caution chime
      for (let i = 0; i < 2; i++) {
        const start = t + i * 0.19;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(i === 0 ? 920 : 760, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.085, start + 0.015);
        gain.gain.setValueAtTime(0.085, start + 0.11);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.155);
        osc.connect(gain);
        gain.connect(this.sfxGain || this.masterGain || this.ctx.destination);
        osc.start(start);
        osc.stop(start + 0.16);
      }
    }

    playRefuelComplete() {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const t = this.ctx.currentTime;
      const freqs = [587.33, 880];
      freqs.forEach((f, idx) => {
        const start = t + idx * 0.12;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
        osc.connect(gain);
        gain.connect(this.sfxGain || this.masterGain || this.ctx.destination);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    }

    _loadChaChingSample() {
      if (!this.ctx || this.chaChingBuffer || this._chaChingLoading) return;
      this._chaChingLoading = true;
      const url = window.__CHA_CHING_URL || 'assets/audio/cha_ching.mp3';
      this._loadAudioArrayBuffer(url)
        .then((ab) => this.ctx.decodeAudioData(ab))
        .then((buf) => {
          // Auto-trim leading silence/deadspace so cha-ching fires the exact instant a tree lands!
          const sr = buf.sampleRate;
          let firstSound = 0;
          const thresh = 0.018;
          outer: for (let i = 0; i < buf.length; i++) {
            for (let ch = 0; ch < buf.numberOfChannels; ch++) {
              if (Math.abs(buf.getChannelData(ch)[i]) >= thresh) {
                firstSound = Math.max(0, i - Math.floor(sr * 0.004));
                break outer;
              }
            }
          }
          if (firstSound > 0 && buf.length - firstSound > sr * 0.1) {
            const newLen = buf.length - firstSound;
            const trimmed = this.ctx.createBuffer(buf.numberOfChannels, newLen, sr);
            for (let ch = 0; ch < buf.numberOfChannels; ch++) {
              trimmed.getChannelData(ch).set(buf.getChannelData(ch).subarray(firstSound));
            }
            this.chaChingBuffer = trimmed;
          } else {
            this.chaChingBuffer = buf;
          }
          this._chaChingLoading = false;
        })
        .catch(() => {
          this._chaChingLoading = false;
        });
    }

    _loadBullseyeSample() {
      if (!this.ctx || this.bullseyeBuffer || this._bullseyeLoading) return;
      this._bullseyeLoading = true;
      const url = window.__BULLSEYE_URL || 'assets/audio/bullseye.mp3';
      this._loadAudioArrayBuffer(url)
        .then((ab) => this.ctx.decodeAudioData(ab))
        .then((buf) => {
          // Safely peak-normalize bullseye buffer to 0.55 so it NEVER jumpscares!
          let peak = 0;
          for (let ch = 0; ch < buf.numberOfChannels; ch++) {
            const d = buf.getChannelData(ch);
            for (let i = 0; i < d.length; i++) {
              const a = Math.abs(d[i]);
              if (a > peak) peak = a;
            }
          }
          if (peak > 0.001) {
            const norm = 0.55 / peak;
            for (let ch = 0; ch < buf.numberOfChannels; ch++) {
              const d = buf.getChannelData(ch);
              for (let i = 0; i < d.length; i++) {
                d[i] *= norm;
              }
            }
          }
          this.bullseyeBuffer = buf;
          this._bullseyeLoading = false;
        })
        .catch(() => {
          this._bullseyeLoading = false;
        });
    }

    playBullseye() {
      if (this.muted || this.menuSilent || !this.ctx) return;
      if (!this.bullseyeBuffer) {
        this.playChaChing();
        return;
      }
      const t = this.ctx.currentTime;
      const dur = this.bullseyeBuffer.duration || 2.5;
      const fadeIn = Math.min(0.11, dur * 0.15);
      const fadeOut = Math.min(0.75, dur * 0.42);
      const peakVol = 0.36;

      const src = this.ctx.createBufferSource();
      src.buffer = this.bullseyeBuffer;

      // Smooth fade-in and gentle tapered fade-out envelope (no abrupt cutoff!)
      const envGain = this.ctx.createGain();
      envGain.gain.setValueAtTime(0.0001, t);
      envGain.gain.linearRampToValueAtTime(peakVol, t + fadeIn);
      envGain.gain.setValueAtTime(peakVol, Math.max(t + fadeIn, t + dur - fadeOut));
      envGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      // Lush echoing delay tail on the fade-out so the casino fanfare rings out smoothly!
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.setValueAtTime(0.28, t);
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(2600, t);
      const feedback = this.ctx.createGain();
      feedback.gain.setValueAtTime(0.56, t);
      const wetGain = this.ctx.createGain();
      wetGain.gain.setValueAtTime(0.48, t);

      const dest = this.sfxGain || this.masterGain || this.ctx.destination;
      src.connect(envGain);
      envGain.connect(dest);
      envGain.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(delay);
      delayFilter.connect(wetGain);
      wetGain.connect(dest);

      src.start(t);
    }

    playChaChing() {
      if (this.muted || !this.ctx) return;
      if (this.chaChingBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.chaChingBuffer;
        const g = this.ctx.createGain();
        g.gain.value = 0.65;
        src.connect(g);
        g.connect(this.sfxGain || this.masterGain || this.ctx.destination);
        src.start(this.ctx.currentTime);
        return;
      }
      const t = this.ctx.currentTime;
      // 1. "Cha-" crisp mechanical cash-register drawer latch click
      const clickBufSize = Math.floor(this.ctx.sampleRate * 0.065);
      const clickBuf = this.ctx.createBuffer(1, clickBufSize, this.ctx.sampleRate);
      const cData = clickBuf.getChannelData(0);
      for (let i = 0; i < clickBufSize; i++) {
        cData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (clickBufSize * 0.28));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = clickBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, t);
      bp.Q.setValueAtTime(1.8, t);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.18, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      noise.start(t);

      // 2. "-Ching!" bright metallic dual-bell register ring
      const bellStart = t + 0.075;
      const harmonics = [
        { f: 1760, g: 0.14, d: 0.52 },
        { f: 2637, g: 0.12, d: 0.62 },
        { f: 3520, g: 0.08, d: 0.45 },
        { f: 5274, g: 0.04, d: 0.32 }
      ];
      harmonics.forEach((h) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(h.f, bellStart);
        gain.gain.setValueAtTime(0.001, bellStart);
        gain.gain.linearRampToValueAtTime(h.g, bellStart + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0008, bellStart + h.d);
        osc.connect(gain);
        gain.connect(this.sfxGain || this.masterGain || this.ctx.destination);
        osc.start(bellStart);
        osc.stop(bellStart + h.d + 0.03);
      });
    }

    playThud() {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.18);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    }

    playRadioChirp() {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const t = this.ctx.currentTime;
      // Aviation VHF squelch burst + two-tone dispatch beep
      const sqSize = Math.floor(this.ctx.sampleRate * 0.12);
      const sqBuf = this.ctx.createBuffer(1, sqSize, this.ctx.sampleRate);
      const d = sqBuf.getChannelData(0);
      for (let i = 0; i < sqSize; i++) d[i] = (Math.random() * 2 - 1) * 0.4;
      const src = this.ctx.createBufferSource();
      src.buffer = sqBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1850, t);
      bp.Q.setValueAtTime(2.4, t);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.11, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.dialogueGain || this.masterGain || this.ctx.destination);
      src.start(t);

      [1046, 1318].forEach((f, idx) => {
        const s = t + 0.09 + idx * 0.11;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, s);
        g.gain.setValueAtTime(0.001, s);
        g.gain.linearRampToValueAtTime(0.09, s + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, s + 0.1);
        osc.connect(g);
        g.connect(this.dialogueGain || this.masterGain || this.ctx.destination);
        osc.start(s);
        osc.stop(s + 0.11);
      });
    }

    _makeRadioDistortionCurve(amount = 26) {
      const n = 2048;
      const curve = new Float32Array(n);
      const deg = Math.PI / 180;
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
      }
      return curve;
    }

    _downsampleBufferForRadio(srcBuf) {
      if (!this.ctx || !srcBuf) return srcBuf;
      const sr = srcBuf.sampleRate;
      const len = srcBuf.length;
      const out = this.ctx.createBuffer(1, len, sr);
      const dst = out.getChannelData(0);
      const ch0 = srcBuf.getChannelData(0);
      const ch1 = srcBuf.numberOfChannels > 1 ? srcBuf.getChannelData(1) : null;
      // Downsample via zero-order sample-and-hold to ~7.5 kHz effective VHF rate + subtle 7-bit quantization
      const step = Math.max(3, Math.round(sr / 7500));
      let held = 0;
      for (let i = 0; i < len; i++) {
        if (i % step === 0) {
          let s = ch1 ? (ch0[i] + ch1[i]) * 0.5 : ch0[i];
          s = Math.max(-1, Math.min(1, s * 1.15));
          held = Math.round(s * 64) / 64;
        }
        dst[i] = held;
      }
      return out;
    }

    _playSquelchBurst(startTime, dur = 0.075, vol = 0.075) {
      if (!this.ctx || this.muted) return;
      const sz = Math.max(128, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, sz, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < sz; i++) {
        d[i] = (Math.random() * 2 - 1) * (1 - (i / sz) * 0.55);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2150, startTime);
      bp.Q.setValueAtTime(2.6, startTime);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, startTime);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.dialogueGain || this.masterGain || this.ctx.destination);
      src.start(startTime);
    }

    stopRadioVoice() {
      this._radioToken++;
      this.radioTransmitting = false;
      this.stopCrewCallout();
      try {
        if (this.radioActiveSource) {
          this.radioActiveSource.onended = null;
          this.radioActiveSource.stop();
        }
      } catch (e) {}
      try {
        if (this.radioActiveStatic) this.radioActiveStatic.stop();
      } catch (e) {}
      this.radioActiveSource = null;
      this.radioActiveStatic = null;
    }

    /**
     * Plays a recorded voice line through a real downsampled Aviation VHF Radio filter chain
     * (7.5 kHz sample-and-hold + 420–2600 Hz bandpass + soft-clip + AGC + VHF static & squelch).
     */
    playRadioVoice(clipKey, onEnded) {
      const FILES = {
        welcome: 'assets/radio/01_welcome.m4a',
        takeoff: 'assets/radio/02_collective.m4a',
        pitch_roll: 'assets/radio/03_cyclic.m4a',
        yaw: 'assets/radio/04_yaw.m4a',
        gps_zoom: 'assets/radio/05_tacmap.m4a',
        lower_rope: 'assets/radio/06_longline.m4a',
        pickup_tree: 'assets/radio/07_pickup.m4a',
        swing_drop: 'assets/radio/08_delivery.m4a',
        fuel_demo: 'assets/radio/09_fuel.m4a',
        complete: 'assets/radio/10_complete.m4a',
        shift_start: 'assets/radio/11_shift_start.m4a',
        shift_end: 'assets/radio/12_shift_end.m4a',
        fuel_tech: 'assets/radio/13_fuel_tech.mp3',
        fuel_tech_2: 'assets/radio/13_fuel_tech_2.mp3',
        fuel_tech_3: 'assets/radio/13_fuel_tech_3.mp3',
        fuel_tech_4: 'assets/radio/13_fuel_tech_4.mp3',
        fuel_tech_5: 'assets/radio/13_fuel_tech_5.mp3',
        wildfire_alert: 'assets/radio/14_wildfire_alert.m4a',
        wildfire_win: 'assets/radio/15_wildfire_win.m4a',
        wildfire_fail: 'assets/radio/16_wildfire_fail.m4a',
        cow_intro: 'assets/radio/17_cow_intro.mp3',
        cow_win: 'assets/radio/18_cow_win.mp3',
        supply_intro: 'assets/radio/19_supply_intro.m4a',
        supply_win: 'assets/radio/20_supply_win.m4a',
        cropdust_start: 'assets/radio/21_cropdust_intro.m4a',
        cropdust_win: 'assets/radio/22_cropdust_win.m4a',
        tree_thief_intro: 'assets/radio/23_tree_thief_intro.m4a',
        cow_darts_intro: 'assets/radio/24_cow_darts_intro.m4a',
        team_harvest_intro: 'assets/radio/25_team_harvest_intro.m4a',
        timber_rush_intro: 'assets/radio/26_timber_rush_intro.m4a',
        musical_pads_intro: 'assets/radio/27_musical_pads_intro.m4a',
        team_wildfire_intro: 'assets/radio/28_team_wildfire_intro.m4a',
        firestorm_intro: 'assets/radio/29_firestorm_intro.m4a',
        tower_stack_intro: 'assets/radio/30_tower_stack_intro.m4a',
        course_race_intro: 'assets/radio/31_course_race_intro.m4a',
        course_time_trial_intro: 'assets/radio/32_course_time_trial_intro.m4a',
        dust_devil_intro: 'assets/radio/33_dust_devil_intro.m4a',
        team_cropdust_intro: 'assets/radio/34_team_cropdust_intro.m4a',
        cattle_start: 'assets/radio/35_cattle_start.m4a'
      };
      const FALLBACK_DUR = {
        welcome: 5.8,
        takeoff: 8.2,
        pitch_roll: 8.8,
        yaw: 7.0,
        gps_zoom: 8.2,
        lower_rope: 5.5,
        pickup_tree: 10.6,
        swing_drop: 23.8,
        fuel_demo: 10.8,
        complete: 7.2,
        shift_start: 4.2,
        shift_end: 5.8,
        fuel_tech: 4.8,
        fuel_tech_2: 3.6,
        fuel_tech_3: 3.8,
        fuel_tech_4: 2.2,
        fuel_tech_5: 3.2,
        wildfire_alert: 10.2,
        wildfire_win: 5.2,
        wildfire_fail: 5.0,
        cow_intro: 6.5,
        cow_win: 4.8,
        supply_intro: 9.2,
        supply_win: 5.8,
        cropdust_start: 9.0,
        cropdust_win: 7.0,
        tree_thief_intro: 20.0,
        cow_darts_intro: 14.5,
        team_harvest_intro: 15.5,
        timber_rush_intro: 11.5,
        musical_pads_intro: 22.5,
        team_wildfire_intro: 17.5,
        firestorm_intro: 13.5,
        tower_stack_intro: 16.5,
        course_race_intro: 9.0,
        course_time_trial_intro: 11.5,
        dust_devil_intro: 11.0,
        team_cropdust_intro: 7.5,
        cattle_start: 7.2
      };

      this.stopRadioVoice();
      const myToken = this._radioToken;
      this.init();

      const finish = () => {
        if (myToken !== this._radioToken) return;
        this.radioTransmitting = false;
        try {
          if (this.radioActiveStatic) this.radioActiveStatic.stop();
        } catch (e) {}
        this.radioActiveSource = null;
        this.radioActiveStatic = null;
        if (typeof onEnded === 'function') onEnded();
      };

      if (this.muted || !this.ctx) {
        setTimeout(finish, Math.round((FALLBACK_DUR[clipKey] || 6.0) * 1000));
        return;
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      const startDecoded = (radioBuf) => {
        if (myToken !== this._radioToken || !this.ctx) return;
        const t0 = this.ctx.currentTime + 0.06;
        this.radioTransmitting = true;

        // Key-up squelch click
        this._playSquelchBurst(this.ctx.currentTime, 0.075, 0.085);

        // Downsampled voice source -> HPF 420Hz -> LPF 2600Hz -> Presence 1450Hz -> Soft Clip -> AGC Compressor -> Out
        const src = this.ctx.createBufferSource();
        src.buffer = radioBuf;

        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(420, t0);
        hp.Q.setValueAtTime(0.9, t0);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2600, t0);
        lp.Q.setValueAtTime(1.15, t0);

        const peak = this.ctx.createBiquadFilter();
        peak.type = 'peaking';
        peak.frequency.setValueAtTime(1450, t0);
        peak.Q.setValueAtTime(1.5, t0);
        peak.gain.setValueAtTime(5.5, t0);

        const shaper = this.ctx.createWaveShaper();
        if (!this._radioCurve) this._radioCurve = this._makeRadioDistortionCurve(24);
        shaper.curve = this._radioCurve;
        shaper.oversample = 'none';

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-22, t0);
        comp.knee.setValueAtTime(12, t0);
        comp.ratio.setValueAtTime(8, t0);
        comp.attack.setValueAtTime(0.004, t0);
        comp.release.setValueAtTime(0.12, t0);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.94, t0);

        src.connect(hp);
        hp.connect(lp);
        lp.connect(peak);
        peak.connect(shaper);
        shaper.connect(comp);
        comp.connect(gain);
        gain.connect(this.dialogueGain || this.masterGain || this.ctx.destination);

        // Subtle continuous VHF static hiss bed while transmitting
        const hissLen = Math.floor(this.ctx.sampleRate * 1.5);
        const hissBuf = this.ctx.createBuffer(1, hissLen, this.ctx.sampleRate);
        const hd = hissBuf.getChannelData(0);
        for (let i = 0; i < hissLen; i++) hd[i] = (Math.random() * 2 - 1) * 0.25;
        const hiss = this.ctx.createBufferSource();
        hiss.buffer = hissBuf;
        hiss.loop = true;
        const hissBp = this.ctx.createBiquadFilter();
        hissBp.type = 'bandpass';
        hissBp.frequency.setValueAtTime(1950, t0);
        hissBp.Q.setValueAtTime(1.8, t0);
        const hissGain = this.ctx.createGain();
        hissGain.gain.setValueAtTime(0.024, t0);
        hiss.connect(hissBp);
        hissBp.connect(hissGain);
        hissGain.connect(this.dialogueGain || this.masterGain || this.ctx.destination);

        this.radioActiveSource = src;
        this.radioActiveStatic = hiss;

        src.onended = () => {
          if (myToken !== this._radioToken) return;
          this._playSquelchBurst(this.ctx.currentTime, 0.085, 0.07);
          finish();
        };

        hiss.start(t0);
        src.start(t0);
        // Safety watchdog: never let radioTransmitting stay stuck true if browser suspends audio mid-clip
        const safeMs = Math.max(3000, Math.round(((radioBuf.duration || 6) + 1.8) * 1000));
        setTimeout(() => {
          if (myToken === this._radioToken && this.radioTransmitting) {
            finish();
          }
        }, safeMs);
      };

      if (this.radioCache[clipKey]) {
        startDecoded(this.radioCache[clipKey]);
        return;
      }

      const filePath = FILES[clipKey];
      const url = (window.__RADIO_CLIPS && (window.__RADIO_CLIPS[filePath] || window.__RADIO_CLIPS[clipKey])) || filePath;
      if (!url) {
        setTimeout(finish, Math.round((FALLBACK_DUR[clipKey] || 6.0) * 1000));
        return;
      }

      this._loadAudioArrayBuffer(url)
        .then((ab) => this.ctx.decodeAudioData(ab))
        .then((decoded) => {
          const radioBuf = this._downsampleBufferForRadio(decoded);
          this.radioCache[clipKey] = radioBuf;
          startDecoded(radioBuf);
        })
        .catch(() => {
          setTimeout(finish, Math.round((FALLBACK_DUR[clipKey] || 6.0) * 1000));
        });
    }

    stopCrewCallout() {
      this._crewToken = (this._crewToken || 0) + 1;
      if (this._crewTimer) {
        clearTimeout(this._crewTimer);
        this._crewTimer = null;
      }
      try {
        if (this._crewActiveSource) this._crewActiveSource.stop();
      } catch (e) {}
      this._crewActiveSource = null;
    }

    /**
     * Plays a random ground-crew radio callout ('hooked', 'delivered', or 'bullseye')
     * through the Aviation VHF Radio filter chain with NO dialogue popup.
     */
    playCrewCallout(category, delaySec = 0) {
      if (this.muted || this.menuSilent) return;
      const POOLS = {
        hooked: [
          'assets/radio/crew_hooked_1.mp3',
          'assets/radio/crew_hooked_2.mp3',
          'assets/radio/crew_hooked_3.mp3',
          'assets/radio/crew_hooked_4.mp3'
        ],
        delivered: [
          'assets/radio/crew_delivered_1.mp3',
          'assets/radio/crew_delivered_2.mp3?v=2',
          'assets/radio/crew_delivered_3.mp3?v=2',
          'assets/radio/crew_delivered_4.mp3?v=2'
        ],
        bullseye: [
          'assets/radio/crew_bullseye_1.mp3',
          'assets/radio/crew_bullseye_2.mp3',
          'assets/radio/crew_bullseye_3.mp3',
          'assets/radio/crew_bullseye_4.mp3'
        ]
      };
      const pool = POOLS[category];
      if (!pool || pool.length === 0) return;

      // Pick a random clip without repeating the previous clip in the same category
      const lastIdx = this._crewLastIdx[category];
      let pick = Math.floor(Math.random() * pool.length);
      if (pool.length > 1 && pick === lastIdx) {
        pick = (pick + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
      }
      this._crewLastIdx[category] = pick;
      const filePath = pool[pick];
      const cacheKey = `crew_${category}_${pick}`;

      this.stopCrewCallout();
      const myToken = this._crewToken;

      const fire = () => {
        if (myToken !== this._crewToken) return;
        if (this.muted || this.menuSilent || this.radioTransmitting) return;
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }

        const startDecoded = (radioBuf) => {
          if (myToken !== this._crewToken || !this.ctx || this.muted || this.menuSilent || this.radioTransmitting) {
            return;
          }
          const t0 = this.ctx.currentTime + 0.04;
          this._playSquelchBurst(this.ctx.currentTime, 0.055, 0.065);

          const src = this.ctx.createBufferSource();
          src.buffer = radioBuf;

          const hp = this.ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.setValueAtTime(420, t0);
          hp.Q.setValueAtTime(0.9, t0);

          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(2600, t0);
          lp.Q.setValueAtTime(1.15, t0);

          const peak = this.ctx.createBiquadFilter();
          peak.type = 'peaking';
          peak.frequency.setValueAtTime(1450, t0);
          peak.Q.setValueAtTime(1.5, t0);
          peak.gain.setValueAtTime(5.5, t0);

          const shaper = this.ctx.createWaveShaper();
          if (!this._radioCurve) this._radioCurve = this._makeRadioDistortionCurve(24);
          shaper.curve = this._radioCurve;
          shaper.oversample = 'none';

          const comp = this.ctx.createDynamicsCompressor();
          comp.threshold.setValueAtTime(-22, t0);
          comp.knee.setValueAtTime(12, t0);
          comp.ratio.setValueAtTime(8, t0);
          comp.attack.setValueAtTime(0.004, t0);
          comp.release.setValueAtTime(0.12, t0);

          const gain = this.ctx.createGain();
          gain.gain.setValueAtTime(0.88, t0);

          src.connect(hp);
          hp.connect(lp);
          lp.connect(peak);
          peak.connect(shaper);
          shaper.connect(comp);
          comp.connect(gain);
          gain.connect(this.dialogueGain || this.masterGain || this.ctx.destination);

          this._crewActiveSource = src;
          src.onended = () => {
            if (myToken !== this._crewToken) return;
            this._playSquelchBurst(this.ctx.currentTime, 0.06, 0.055);
            this._crewActiveSource = null;
          };
          src.start(t0);
        };

        if (this.radioCache[cacheKey]) {
          startDecoded(this.radioCache[cacheKey]);
          return;
        }

        const url = (window.__RADIO_CLIPS && window.__RADIO_CLIPS[filePath]) || filePath;
        this._loadAudioArrayBuffer(url)
          .then((ab) => this.ctx.decodeAudioData(ab))
          .then((decoded) => {
            const radioBuf = this._downsampleBufferForRadio(decoded);
            this.radioCache[cacheKey] = radioBuf;
            startDecoded(radioBuf);
          })
          .catch(() => {});
      };

      if (delaySec > 0.01) {
        this._crewTimer = setTimeout(fire, Math.round(delaySec * 1000));
      } else {
        fire();
      }
    }

    // Musical Helipads: moves to the next song on PADS_SONGS every time the mode starts. To add one, put the file in assets/audio and add it to the list.
    nextMusicalPadsSong() {
      let last = -1;
      try { last = parseInt(localStorage.getItem('hh_pads_song'), 10); } catch (_) {}
      if (!Number.isInteger(last) || last < 0) last = PADS_SONGS.length - 1;
      const next = (last + 1) % PADS_SONGS.length;
      try { localStorage.setItem('hh_pads_song', String(next)); } catch (_) {}
      const old = this._musicEls && this._musicEls.pads;
      if (old) {
        old.pause();
        old.removeAttribute('src'); // let the browser drop the finished song
        old.load();
        delete this._musicEls.pads;
        if (this._musicKind === 'pads') this._musicKind = null;
      }
      this._padsSong = PADS_SONGS[next];
      this._ensureTitleMusicEl('pads'); // load it before the first round
    }

    // One player per song: 'title' (Backcountry Daytrip) and 'pads' (this game's song from the Musical Helipads list).
    // this._titleMusic always points at the song in use.
    _ensureTitleMusicEl(kind = 'title') {
      this._musicEls = this._musicEls || {};
      if (this._musicKind !== kind) {
        if (this._titleMusic && !this._titleMusic.paused) this._titleMusic.pause();
        this._musicKind = kind;
        this._titleMusic = this._musicEls[kind] || null;
      }
      if (!this._titleMusic) {
        let srcUrl = kind === 'pads' ? this._padsSong || PADS_SONGS[0] : window.__TITLE_MUSIC_URL || 'assets/audio/title_backcountry_daytrip.mp3';
        if (typeof srcUrl === 'string' && srcUrl.startsWith('data:')) {
          try {
            const bytes = this._dataUriToUint8Array(srcUrl);
            const blob = new Blob([bytes], { type: 'audio/mpeg' });
            srcUrl = URL.createObjectURL(blob);
          } catch (_) {}
        }
        const el = new Audio(srcUrl);
        el.loop = true;
        el.preload = 'auto';
        el.volume = this._getEffectiveMusicVolume();
        this._titleMusic = this._musicEls[kind] = el;
      }
      return this._titleMusic;
    }

    startTitleMusic() {
      this._titleMusicActive = true;
      this._musicBaseGain = 0.38;
      if (this._titleMusicFadeTimer) {
        clearInterval(this._titleMusicFadeTimer);
        this._titleMusicFadeTimer = null;
      }
      if (this.titleMusicMuted || this.muted) return;
      const el = this._ensureTitleMusicEl();
      el.volume = this._getEffectiveMusicVolume(0.38);
      if (!el.paused) return;
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Browser blocked autoplay until first user gesture — unlock cleanly on first click/key while still on title screen
          if (!this._titleMusicUnlockBound) {
            this._titleMusicUnlockBound = true;
            const tryUnlock = () => {
              this._titleMusicUnlockBound = false;
              window.removeEventListener('pointerdown', tryUnlock);
              window.removeEventListener('keydown', tryUnlock);
              if (this._titleMusicActive && !this.titleMusicMuted && !this.muted) {
                el.volume = this._getEffectiveMusicVolume();
                el.play().catch(() => {});
              }
            };
            window.addEventListener('pointerdown', tryUnlock, { once: true });
            window.addEventListener('keydown', tryUnlock, { once: true });
          }
        });
      }
    }

    stopTitleMusic(fadeMs = 450) {
      this._titleMusicActive = false;
      if (this._titleMusicFadeTimer) {
        clearInterval(this._titleMusicFadeTimer);
        this._titleMusicFadeTimer = null;
      }
      const el = this._titleMusic;
      if (!el || el.paused) return;
      if (!fadeMs || fadeMs <= 0) {
        el.pause();
        el.currentTime = 0;
        return;
      }
      const startVol = el.volume;
      const steps = 12;
      const stepMs = Math.max(15, Math.round(fadeMs / steps));
      let step = 0;
      this._titleMusicFadeTimer = setInterval(() => {
        step++;
        const frac = Math.max(0, 1 - step / steps);
        el.volume = startVol * frac;
        if (step >= steps) {
          clearInterval(this._titleMusicFadeTimer);
          this._titleMusicFadeTimer = null;
          el.pause();
          el.currentTime = 0;
        }
      }, stepMs);
    }

    setTitleMusicMuted(muted) {
      this.titleMusicMuted = Boolean(muted);
      try {
        localStorage.setItem('hh_title_music_muted', this.titleMusicMuted ? '1' : '0');
      } catch (_) {}
      if (this.titleMusicMuted) {
        if (this._titleMusicFadeTimer) {
          clearInterval(this._titleMusicFadeTimer);
          this._titleMusicFadeTimer = null;
        }
        if (this._titleMusic) this._titleMusic.pause();
      } else if (this._titleMusicActive) {
        if (this._musicKind === 'pads') this.startMusicalPadsMusic();
        else this.startTitleMusic();
      }
      return this.titleMusicMuted;
    }

    toggleTitleMusicMute() {
      return this.setTitleMusicMuted(!this.titleMusicMuted);
    }

    startMusicalPadsMusic() {
      this._titleMusicActive = true;
      this._musicBaseGain = 0.44;
      if (this._titleMusicFadeTimer) {
        clearInterval(this._titleMusicFadeTimer);
        this._titleMusicFadeTimer = null;
      }
      if (this.titleMusicMuted || this.muted) return;
      const el = this._ensureTitleMusicEl('pads');
      el.muted = false;
      el.volume = this._getEffectiveMusicVolume(0.44);
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }

    stopMusicalPadsMusic(playCutCue = true) {
      this._titleMusicActive = false;
      if (this._titleMusicFadeTimer) {
        clearInterval(this._titleMusicFadeTimer);
        this._titleMusicFadeTimer = null;
      }
      const el = this._titleMusic;
      if (el && !el.paused) {
        el.pause();
      }
      if (playCutCue) {
        this.playMusicalPadsStopCue();
      }
    }

    playMusicalPadsStopCue() {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const t = this.ctx.currentTime;
      // Crisp record-stop downward chirp + bold dual-tone airhorn so even music-muted players hear the instant stop!
      const scratch = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      scratch.type = 'sawtooth';
      scratch.frequency.setValueAtTime(520, t);
      scratch.frequency.exponentialRampToValueAtTime(95, t + 0.14);
      sGain.gain.setValueAtTime(0.18, t);
      sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      scratch.connect(sGain);
      sGain.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      scratch.start(t);
      scratch.stop(t + 0.17);

      [440, 554.37].forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t + 0.08);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1600, t + 0.08);
        g.gain.setValueAtTime(0.001, t + 0.08);
        g.gain.linearRampToValueAtTime(0.14, t + 0.11);
        g.gain.setValueAtTime(0.14, t + 0.42);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.56);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.sfxGain || this.masterGain || this.ctx.destination);
        osc.start(t + 0.08);
        osc.stop(t + 0.58);
      });
    }

    playPadClaimChime() {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const st = t + idx * 0.055;
        osc.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.18, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
        osc.connect(g);
        g.connect(this.sfxGain || this.masterGain || this.ctx.destination);
        osc.start(st);
        osc.stop(st + 0.25);
      });
    }

    playWaterSplash(volume = 0.24) {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const t = this.ctx.currentTime;
      const dur = 0.42;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.sin((i / len) * Math.PI) * Math.exp((-i / len) * 2.2);
        d[i] = (Math.random() * 2 - 1) * env;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920, t);
      bp.frequency.exponentialRampToValueAtTime(420, t + dur);
      bp.Q.setValueAtTime(0.9, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(volume, t);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      src.start(t);
    }

    playWaterPourTick(volume = 0.16) {
      if (this.muted || this.menuSilent || !this.ctx) return;
      const t = this.ctx.currentTime;
      const dur = 0.18;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.sin((i / len) * Math.PI);
        d[i] = (Math.random() * 2 - 1) * env;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, t);
      bp.Q.setValueAtTime(0.75, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(volume, t);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain || this.masterGain || this.ctx.destination);
      src.start(t);
    }
  }

  window.SoundEngine = SoundEngine;
})();
