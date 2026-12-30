const MASTER_VOLUME = 0.8;
const LOOKAHEAD_SECONDS = 0.25;
const STEP_SECONDS = 0.19;
const HURRY = 1.3;

// Eight bars of eighth notes: a tune for the pig and a plucked bass under it. 0 is a rest.
const MELODY = [
  71, 0, 74, 71, 67, 0, 69, 71, 74, 0, 71, 0, 67, 0, 0, 0,
  72, 0, 76, 72, 67, 0, 69, 72, 71, 0, 67, 0, 62, 0, 0, 0,
  64, 0, 67, 71, 76, 0, 74, 71, 72, 0, 71, 69, 67, 0, 64, 0,
  69, 0, 66, 69, 74, 0, 72, 69, 67, 0, 71, 0, 67, 0, 0, 0,
];
const BASS_ROOTS = [43, 43, 48, 43, 40, 48, 50, 43];

const frequencyOf = (note) => 440 * 2 ** ((note - 69) / 12);

/** The note pair for a step of the endless tune. */
export function notesAt(step, transpose = 0) {
  const position = step % MELODY.length;
  const beat = position % 8;
  const root = BASS_ROOTS[Math.floor(position / 8)];
  const bass = beat % 4 === 0 ? root + (beat === 4 ? 7 : 0) : 0;
  return {
    melody: MELODY[position] && MELODY[position] + transpose,
    bass: bass && bass + transpose,
    tick: beat % 2 === 1,
  };
}

export function createAudio() {
  let audio = null;
  let master = null;
  let music = null;
  let hiss = null;
  let muted = false;
  let musicOff = false;
  let step = 0;
  let nextStepAt = 0;

  function tone(frequency, duration, { type = "triangle", volume = 0.1, delay = 0, slideTo = null, at = null, output = master } = {}) {
    if (!audio) return;
    const start = (at ?? audio.currentTime) + delay;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(output);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  function noise(duration, { volume = 0.2, from = 900, to = 90, delay = 0, at = null, output = master } = {}) {
    if (!audio) return;
    const start = (at ?? audio.currentTime) + delay;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = hiss;
    source.loop = true;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(output);
    source.start(start);
    source.stop(start + duration);
  }

  const oink = (base, delay = 0) => {
    tone(base, 0.11, { type: "sawtooth", volume: 0.09, slideTo: base * 1.5, delay });
    tone(base * 1.3, 0.14, { type: "sawtooth", volume: 0.08, slideTo: base * 0.8, delay: delay + 0.1 });
  };

  const sounds = {
    start: () => oink(210),
    place: () => tone(300, 0.12, { slideTo: 130, volume: 0.16 }),
    explode: () => {
      noise(0.42, { volume: 0.38 });
      tone(120, 0.34, { type: "sine", volume: 0.34, slideTo: 38 });
    },
    pickup: () => [660, 880, 1175].forEach((note, index) => tone(note, 0.12, { volume: 0.1, delay: index * 0.06 })),
    key: () => [784, 988, 1175, 1568].forEach((note, index) => tone(note, 0.22, { volume: 0.13, delay: index * 0.08 })),
    gate: () => [392, 523].forEach((note, index) => tone(note, 0.26, { volume: 0.13, delay: index * 0.12 })),
    enemy: () => tone(620, 0.24, { type: "square", volume: 0.05, slideTo: 210 }),
    alert: () => [880, 1175].forEach((note, index) => tone(note, 0.07, { type: "square", volume: 0.035, delay: index * 0.07 })),
    hurt: () => {
      oink(330);
      oink(260, 0.22);
    },
    win: () => [392, 494, 587, 784, 988].forEach((note, index) => tone(note, 0.3, { volume: 0.14, delay: index * 0.11 })),
    lose: () => [392, 330, 262, 196].forEach((note, index) => tone(note, 0.32, { volume: 0.12, delay: index * 0.17 })),
  };

  return {
    /** Browsers allow sound only after a click or a key press. */
    unlock() {
      if (!audio) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        audio = new AudioContext();
        master = audio.createGain();
        master.gain.value = muted ? 0 : MASTER_VOLUME;
        music = audio.createGain();
        music.gain.value = musicOff ? 0 : 1;
        music.connect(master);
        // Chained bombs overlap, so the sum is squeezed instead of crackling.
        master.connect(audio.createDynamicsCompressor()).connect(audio.destination);
        hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
        const samples = hiss.getChannelData(0);
        for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
      }
      audio.resume();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : MASTER_VOLUME;
    },
    /** Silences the tune at once, including notes already booked; other sounds stay. */
    setMusicOff(value) {
      musicOff = value;
      if (music) music.gain.value = musicOff ? 0 : 1;
    },
    play(name) {
      if (!muted) sounds[name]?.();
    },
    restartMusic() {
      step = 0;
      nextStepAt = 0;
    },
    /** Call every frame of a running round; it books the next notes a little ahead. */
    updateMusic({ hurry = false, transpose = 0 } = {}) {
      if (!audio || muted || musicOff || audio.state !== "running") return;
      if (nextStepAt < audio.currentTime) nextStepAt = audio.currentTime + 0.05;
      while (nextStepAt < audio.currentTime + LOOKAHEAD_SECONDS) {
        const { melody, bass, tick } = notesAt(step, transpose);
        if (melody) tone(frequencyOf(melody), 0.26, { volume: 0.045, at: nextStepAt, output: music });
        if (bass) tone(frequencyOf(bass), 0.3, { volume: 0.08, at: nextStepAt, output: music });
        if (tick) noise(0.04, { volume: 0.014, from: 7000, to: 4000, at: nextStepAt, output: music });
        step += 1;
        nextStepAt += STEP_SECONDS / (hurry ? HURRY : 1);
      }
    },
  };
}
