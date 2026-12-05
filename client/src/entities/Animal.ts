import * as THREE from "three";
import type { AnimalType } from "@jogo/shared/protocol";
import { AnimalModels } from "./AnimalModels";
import { EmojiBubble } from "./EmojiBubble";
import { TOOL_MODELS } from "./tools/toolModels";
import { WornItem } from "./wearables/WornItem";

/** Distância (m) do coração acima do ponto mais alto do animal. */
const HEART_GAP = 0.3;
/** Rapidez (1/s) da troca entre as animações parado ↔ andando. */
const BLEND_RATE = 6;
/** Velocidade (m/s) em que a animação de andar toca no ritmo original, e o máximo de aceleração dela. */
const WALK_CLIP_SPEED = 2;
const MAX_CLIP_RATE = 4;
/** Corcoveando (sendo domado): empina e escoiceia nesta frequência (rad/s) e amplitude (rad). */
const BUCK = { frequency: 9, pitch: 0.2, lift: 0.12 } as const;

/**
 * Tinge cada material do modelo pelo papel (nome dado na conversão), a partir da cor do servidor.
 * Papel sem regra (ex.: `pink`, o focinho do gato) mantém a cor do arquivo.
 */
const TINTS: Record<string, (base: THREE.Color) => THREE.Color> = {
  main: (base) => base,
  light: (base) => base.clone().lerp(new THREE.Color(0xffffff), 0.7),
  dark: (base) => base.clone().multiplyScalar(0.3),
};

/** Animal (cachorro, gato ou cavalo): modelo animado por esqueleto, coração e dispose. */
export class Animal {
  readonly root = new THREE.Group();
  private readonly materials: THREE.Material[] = [];
  private readonly mixer: THREE.AnimationMixer;
  private readonly idle: THREE.AnimationAction | null;
  private readonly walk: THREE.AnimationAction | null;
  private walkWeight = 0;
  /** Coração (ganhou peixe) e outros emojis acima do animal. */
  private readonly bubble: EmojiBubble;
  /** O modelo (dentro do root): é ele que empina, para o root seguir com a posição e o giro. */
  private readonly model: THREE.Object3D;
  private saddle: WornItem | null = null;
  private bucking = false;
  private buckTime = 0;

  constructor(type: AnimalType, color: string) {
    const { object, clips } = AnimalModels.instantiate(type);
    const base = new THREE.Color(color);
    object.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const tint = (m: THREE.Material): THREE.Material => {
        const copy = m.clone();
        const rule = TINTS[m.name];
        if (rule && copy instanceof THREE.MeshStandardMaterial) copy.color.copy(rule(base));
        this.materials.push(copy);
        return copy;
      };
      obj.material = Array.isArray(obj.material) ? obj.material.map(tint) : tint(obj.material);
    });
    this.root.add(object);
    this.model = object;

    this.mixer = new THREE.AnimationMixer(object);
    const action = (name: string): THREE.AnimationAction | null => {
      const clip = THREE.AnimationClip.findByName(clips, name);
      if (!clip) return null;
      const a = this.mixer.clipAction(clip);
      a.play();
      // Começa em um ponto aleatório do ciclo para os animais não andarem sincronizados.
      a.time = Math.random() * clip.duration;
      return a;
    };
    // Medido em coordenadas locais (o root pode estar girado ou longe da origem).
    this.bubble = new EmojiBubble(this.root, () => new THREE.Box3().setFromObject(this.root).max.y - this.root.position.y + HEART_GAP);
    this.idle = action("idle");
    this.walk = action("walk");
    this.applyWeights();
  }

  /**
   * Mistura as animações parado/andando e avança o esqueleto.
   * @param speed Velocidade aproximada em m/s; 0 = parado.
   */
  update(dt: number, speed: number): void {
    const target = speed > 0 ? 1 : 0;
    this.walkWeight += (target - this.walkWeight) * Math.min(1, dt * BLEND_RATE);
    if (this.walk && speed > 0) this.walk.timeScale = Math.min(MAX_CLIP_RATE, speed / WALK_CLIP_SPEED);
    this.applyWeights();
    this.mixer.update(dt);
    this.updateBuck(dt);
  }

  /** Põe a sela (cavalos), presa ao osso do corpo para acompanhar o passo. Ela não sai mais. */
  setSaddled(saddled: boolean): void {
    if (!saddled || this.saddle) return;
    const spot = AnimalModels.saddle();
    const bone = this.model.getObjectByName(spot.bone);
    if (!bone) return;
    const holder = new THREE.Group();
    holder.matrixAutoUpdate = false;
    holder.matrix.copy(spot.fromBone);
    bone.add(holder);
    this.saddle = new WornItem();
    TOOL_MODELS.saddle(this.saddle, holder);
  }

  /** Corcoveia enquanto alguém tenta domá-lo. */
  setBucking(bucking: boolean): void {
    this.bucking = bucking;
  }

  private updateBuck(dt: number): void {
    if (!this.bucking && this.buckTime === 0) return;
    this.buckTime = this.bucking ? this.buckTime + dt : 0;
    const wave = Math.sin(this.buckTime * BUCK.frequency);
    // Alterna empinar (frente sobe) e escoicear (traseira sobe).
    this.model.rotation.x = this.bucking ? -wave * BUCK.pitch : 0;
    this.model.position.y = this.bucking ? Math.abs(wave) * BUCK.lift : 0;
  }

  private applyWeights(): void {
    this.idle?.setEffectiveWeight(1 - this.walkWeight);
    this.walk?.setEffectiveWeight(this.walkWeight);
  }

  /** Coração que surge acima do animal (ganhou peixe). Usa a mesma animação das reações. */
  playHeart(): void {
    this.bubble.play("❤️");
  }

  /** Um emoji qualquer acima do animal. */
  playEmoji(emoji: string): void {
    this.bubble.play(emoji);
  }

  dispose(): void {
    this.bubble.dispose();
    this.saddle?.dispose();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.root.removeFromParent();
    // As geometrias são do modelo compartilhado (AnimalModels) e vivem enquanto a página viver.
    for (const m of this.materials) m.dispose();
  }
}
