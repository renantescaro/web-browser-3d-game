// Buzina do kart, sintetizada com Web Audio (o jogo não usa arquivos de áudio). Imita uma buzina
// elétrica de carro: duas cornetas tocando juntas (o par grave/agudo das buzinas duplas, uma terça
// maior de distância), som áspero de diafragma (onda dente de serra saturada), a ressonância da
// corneta e o "afinar" de quando o diafragma começa a vibrar. Só quem dirige ouve.

/** As duas cornetas (Hz): grave e aguda. */
const TONES = [410, 512] as const;
/** Duração do toque (s), ataque e soltura (s). */
const LENGTH = 0.42;
const ATTACK = 0.012;
const RELEASE = 0.07;
/** No começo o diafragma vibra um pouco abaixo e sobe até o tom (fração do tom, s). */
const PITCH_DIP = 0.04;
const PITCH_SETTLE = 0.05;
/** Ressonância da corneta (Hz) e corte dos agudos (Hz). */
const RESONANCE = 1150;
const LOWPASS = 3200;
const VOLUME = 0.13;
/** Intervalo mínimo entre dois toques (ms): segurar a Ação não vira um zumbido. */
const COOLDOWN_MS = 180;

/** Curva de saturação suave (o "rasgado" do diafragma). */
function distortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return curve;
}

export class KartHorn {
  private ctx: AudioContext | null = null;
  private curve: Float32Array<ArrayBuffer> | null = null;
  private lastAt = -Infinity;

  play(): void {
    const now = performance.now();
    if (now - this.lastAt < COOLDOWN_MS) return;
    this.lastAt = now;
    try {
      this.ctx ??= new AudioContext();
      const ctx = this.ctx;
      void ctx.resume();
      const t = ctx.currentTime + 0.01;
      const end = t + LENGTH;

      // Corneta: realça a região média e corta os agudos ásperos demais.
      const horn = ctx.createBiquadFilter();
      horn.type = "peaking";
      horn.frequency.value = RESONANCE;
      horn.Q.value = 1.2;
      horn.gain.value = 9;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = LOWPASS;
      const shaper = ctx.createWaveShaper();
      this.curve ??= distortionCurve(6);
      shaper.curve = this.curve;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0, t);
      out.gain.linearRampToValueAtTime(VOLUME, t + ATTACK);
      out.gain.setValueAtTime(VOLUME, end - RELEASE);
      out.gain.exponentialRampToValueAtTime(0.0001, end);
      shaper.connect(horn).connect(lowpass).connect(out).connect(ctx.destination);

      for (const freq of TONES) {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq * (1 - PITCH_DIP), t);
        osc.frequency.exponentialRampToValueAtTime(freq, t + PITCH_SETTLE);
        // Um leve tremor, como o diafragma real (nunca é um tom perfeitamente estável).
        const wobble = ctx.createOscillator();
        const wobbleDepth = ctx.createGain();
        wobble.frequency.value = 23;
        wobbleDepth.gain.value = freq * 0.004;
        wobble.connect(wobbleDepth).connect(osc.frequency);
        const level = ctx.createGain();
        level.gain.value = 0.5;
        osc.connect(level).connect(shaper);
        for (const node of [osc, wobble]) {
          node.start(t);
          node.stop(end + 0.02);
        }
      }
    } catch {
      // Sem Web Audio: fica sem buzina.
    }
  }

  dispose(): void {
    void this.ctx?.close();
    this.ctx = null;
  }
}
