import { clamp, seeded } from "../core/math";
import type { Race } from "../core/Race";
import type { Settings } from "./Profile";

type Sound =
  | "navigate"
  | "confirm"
  | "countdown"
  | "go"
  | "nitro"
  | "impact"
  | "gear"
  | "finish"
  | "achievement";
const LEAD = [
  null,
  72,
  null,
  76,
  79,
  null,
  76,
  null,
  null,
  71,
  null,
  74,
  77,
  null,
  74,
  71,
];
const BASS = [45, 41, 48, 43];
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

class AudioGraph {
  readonly master: GainNode;
  readonly music: GainNode;
  readonly fx: GainNode;
  readonly engineBus: GainNode;
  readonly weatherBus: GainNode;
  readonly motor: OscillatorNode;
  readonly motorLayer: OscillatorNode;
  readonly motorLevel: GainNode;
  readonly engineFilter: BiquadFilterNode;
  readonly wind: GainNode;
  readonly rain: GainNode;
  readonly tire: GainNode;
  readonly tireFilter: BiquadFilterNode;
  readonly noise: AudioBuffer;

  constructor(readonly context: AudioContext) {
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 5;
    compressor.connect(context.destination);
    this.master = this.bus(compressor);
    this.music = this.bus(this.master);
    this.fx = this.bus(this.master);
    this.engineBus = this.bus(this.master);
    this.weatherBus = this.bus(this.master);
    this.motorLevel = this.bus(this.engineBus);
    this.engineFilter = context.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 420;
    this.engineFilter.connect(this.motorLevel);
    this.motor = this.oscillator("sawtooth", 44, this.engineFilter);
    const layer = context.createGain();
    layer.gain.value = 0.24;
    layer.connect(this.engineFilter);
    this.motorLayer = this.oscillator("triangle", 89, layer);
    const random = seeded(6918);
    this.noise = context.createBuffer(
      1,
      context.sampleRate,
      context.sampleRate,
    );
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
    this.wind = this.noiseStream("lowpass", 700, this.weatherBus).level;
    this.rain = this.noiseStream("highpass", 2850, this.weatherBus).level;
    const tire = this.noiseStream("bandpass", 1550, this.fx);
    tire.filter.Q.value = 3.6;
    this.tire = tire.level;
    this.tireFilter = tire.filter;
  }

  private bus(destination: AudioNode): GainNode {
    const gain = this.context.createGain();
    gain.gain.value = 0;
    gain.connect(destination);
    return gain;
  }

  private oscillator(
    type: OscillatorType,
    frequency: number,
    target: AudioNode,
  ): OscillatorNode {
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    oscillator.connect(target);
    oscillator.start();
    return oscillator;
  }

  private noiseStream(
    type: BiquadFilterType,
    frequency: number,
    target: AudioNode,
  ) {
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const level = this.bus(target);
    source.buffer = this.noise;
    source.loop = true;
    filter.type = type;
    filter.frequency.value = frequency;
    source.connect(filter);
    filter.connect(level);
    source.start();
    return { level, filter };
  }

  tone(
    bus: GainNode,
    when: number,
    type: OscillatorType,
    start: number,
    end: number,
    duration: number,
    amplitude: number,
  ): void {
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(start, when);
    oscillator.frequency.exponentialRampToValueAtTime(end, when + duration);
    envelope.gain.setValueAtTime(0.0001, when);
    envelope.gain.exponentialRampToValueAtTime(amplitude, when + 0.016);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    oscillator.connect(envelope);
    envelope.connect(bus);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(when);
    oscillator.stop(when + duration + 0.02);
  }

  burst(
    bus: GainNode,
    when: number,
    duration: number,
    frequency: number,
    amplitude: number,
  ): void {
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const envelope = this.context.createGain();
    source.buffer = this.noise;
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 0.85;
    envelope.gain.setValueAtTime(amplitude, when);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(bus);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      envelope.disconnect();
    };
    source.start(when);
    source.stop(when + duration + 0.02);
  }
}

export class AudioManager {
  private graph?: AudioGraph;
  private prefs?: Settings;
  private race?: Race;
  private countdown = 0;
  private gear = 1;
  private collisions = 0;
  private boost = false;
  private nextBeat = 0;
  private beat = 0;
  private hidden = false;

  private resuming = false;

  unlock(sound?: Sound): void {
    try {
      this.graph ??= new AudioGraph(new AudioContext());
      this.settings();
      const context = this.graph.context;
      if (context.state === "running") {
        if (sound) this.play(sound);
      } else if (!this.resuming) {
        this.resuming = true;
        void context
          .resume()
          .then(() => {
            if (sound) this.play(sound);
          })
          .catch(() => {
            /* The browser kept its audio context suspended. */
          })
          .finally(() => {
            this.resuming = false;
          });
      }
    } catch {
      /* Gameplay remains available without a Web Audio context. */
    }
  }

  settings(prefs = this.prefs): void {
    this.prefs = prefs;
    const graph = this.graph;
    if (!graph || !prefs) return;
    const time = graph.context.currentTime;
    graph.master.gain.setTargetAtTime(
      prefs.mute || this.hidden ? 0 : prefs.master * 0.72,
      time,
      0.05,
    );
    graph.music.gain.setTargetAtTime(prefs.music, time, 0.07);
    graph.fx.gain.setTargetAtTime(prefs.effectsVolume, time, 0.06);
    graph.engineBus.gain.setTargetAtTime(prefs.engine, time, 0.07);
    graph.weatherBus.gain.setTargetAtTime(prefs.environment, time, 0.07);
  }

  visibility(hidden: boolean): void {
    this.hidden = hidden;
    this.settings();
  }

  play(sound: Sound): void {
    const graph = this.graph;
    if (
      !graph ||
      this.prefs?.mute ||
      this.hidden ||
      graph.context.state !== "running"
    )
      return;
    const { fx, context } = graph;
    const at = context.currentTime + 0.008;
    const tone = (
      start: number,
      end: number,
      duration: number,
      amp = 0.12,
      offset = 0,
    ) => graph.tone(fx, at + offset, "triangle", start, end, duration, amp);
    switch (sound) {
      case "navigate":
        tone(420, 540, 0.075, 0.08);
        break;
      case "confirm":
        tone(450, 620, 0.1);
        tone(650, 880, 0.13, 0.09, 0.07);
        break;
      case "countdown":
        tone(430, 400, 0.15, 0.18);
        break;
      case "go":
        tone(720, 1080, 0.23, 0.17);
        break;
      case "nitro":
        graph.burst(fx, at, 0.31, 1800, 0.28);
        tone(140, 760, 0.34, 0.15);
        break;
      case "impact":
        graph.burst(fx, at, 0.26, 350, 0.5);
        tone(91, 39, 0.25, 0.19);
        break;
      case "gear":
        tone(135, 65, 0.1, 0.065);
        break;
      case "finish":
      case "achievement": {
        const chord = sound === "finish" ? [57, 64, 69, 72] : [65, 69, 72, 77];
        chord.forEach((note, index) =>
          tone(hz(note), hz(note), 0.3, 0.13, index * 0.095),
        );
        break;
      }
    }
  }

  update(race: Race | undefined): void {
    const graph = this.graph;
    if (!graph || graph.context.state !== "running") return;
    const active = race && !race.paused && !race.result ? race : undefined;
    if (this.race !== race) {
      this.race = race;
      this.countdown = 0;
      this.collisions = 0;
      this.gear = 1;
      this.boost = false;
    }
    const now = graph.context.currentTime;
    if (active) {
      const player = active.player;
      const speed = player.speed * 3.6;
      const gear = Math.min(6, 1 + Math.floor(speed / 48));
      const drive = clamp(speed / 235, 0, 1.2);
      const rpm = (speed % 48) / 48;
      graph.motor.frequency.setTargetAtTime(
        46 + 39 * rpm + 7 * gear,
        now,
        0.065,
      );
      graph.motorLayer.frequency.setTargetAtTime(
        92 + 68 * rpm + 19 * gear,
        now,
        0.08,
      );
      graph.motorLevel.gain.setTargetAtTime(0.09 + drive * 0.065, now, 0.065);
      graph.engineFilter.frequency.setTargetAtTime(
        155 + 440 * rpm + (player.boosting ? 400 : 0),
        now,
        0.08,
      );
      graph.wind.gain.setTargetAtTime(0.095 * drive, now, 0.14);
      graph.rain.gain.setTargetAtTime(active.weather.rain * 0.13, now, 0.15);
      graph.tire.gain.setTargetAtTime(player.drifting ? 0.2 : 0, now, 0.045);
      graph.tireFilter.frequency.setTargetAtTime(950 + drive * 1450, now, 0.11);
      const countdown = Math.ceil(active.countdown);
      if (countdown !== this.countdown)
        this.play(countdown ? "countdown" : "go");
      if (this.gear !== gear) this.play("gear");
      if (this.collisions !== active.collisions) this.play("impact");
      if (!this.boost && player.boosting) this.play("nitro");
      this.countdown = countdown;
      this.gear = gear;
      this.collisions = active.collisions;
      this.boost = player.boosting;
    } else
      for (const node of [graph.motorLevel, graph.wind, graph.rain, graph.tire])
        node.gain.setTargetAtTime(0, now, 0.075);
    if (!this.hidden && (this.prefs?.music ?? 0) > 0 && !this.prefs?.mute)
      this.sequence(now, !!active);
  }

  private sequence(now: number, race: boolean): void {
    const graph = this.graph;
    if (!graph) return;
    if (this.nextBeat < now) this.nextBeat = now + 0.04;
    const stepDuration = 60 / (race ? 124 : 104) / 4;
    while (this.nextBeat < now + 0.14) {
      const step = this.beat % 16;
      const bar = Math.floor(this.beat / 16) % 4;
      const root = BASS[bar]!;
      const at = this.nextBeat;
      const { music } = graph;
      if (step % 4 === 0 || step === 14)
        graph.tone(
          music,
          at,
          "triangle",
          hz(root),
          hz(root),
          step === 14 ? 0.14 : 0.31,
          0.12,
        );
      if (step % 4 === 0) graph.tone(music, at, "sine", 126, 38, 0.17, 0.24);
      if (step === 4 || step === 12) graph.burst(music, at, 0.16, 1420, 0.13);
      if (step % 2 === 0) graph.burst(music, at + 0.023, 0.057, 7200, 0.055);
      const note = LEAD[step];
      if (note != null) {
        const pitch = hz(note + [0, -2, 3, -5][bar]!);
        graph.tone(music, at, "triangle", pitch, pitch, 0.3, 0.073);
        graph.tone(music, at + 0.16, "sine", pitch, pitch, 0.27, 0.025);
      }
      this.nextBeat += stepDuration;
      this.beat = (this.beat + 1) % 64;
    }
  }
}
