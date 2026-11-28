import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { AnimalType } from "@jogo/shared/protocol";
import catUrl from "../assets/animals/cat.glb?url";
import dogUrl from "../assets/animals/dog.glb?url";
import horseUrl from "../assets/animals/horse.glb?url";

/**
 * Modelos dos animais: GLB low poly do Quaternius (CC0), gerados por
 * `scripts/convert-animals.mjs` já de frente para +Z, com os pés em y = 0 e na altura do jogo.
 */
const URLS: Record<AnimalType, string> = { dog: dogUrl, cat: catUrl, horse: horseUrl };

interface AnimalTemplate {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

export interface AnimalInstance {
  /** Cópia própria (esqueleto incluso); as geometrias são compartilhadas com o modelo. */
  object: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

/** Onde a sela fica no cavalo: presa ao osso do corpo, para acompanhar o balanço do passo. */
export interface SaddleSpot {
  bone: string;
  /** Da sela (origem embaixo, no meio) para o espaço do osso, medido na pose de repouso. */
  fromBone: THREE.Matrix4;
  /** Altura (m) e avanço (m, em +Z) do assento em relação aos pés do cavalo: onde o cavaleiro senta. */
  seatY: number;
  seatZ: number;
}

/** Osso do corpo do cavalo e a área (m, em volta dele) em que se mede a altura das costas. */
const HORSE_BODY_BONE = "Body";
const BACK_AREA = { x: 0.12, z: 0.2 } as const;

let templates: Record<AnimalType, AnimalTemplate> | null = null;
let saddleSpot: SaddleSpot | null = null;

/** Mede as costas do cavalo na pose de repouso: o ponto mais alto da malha em volta do osso do corpo. */
function measureSaddle(scene: THREE.Object3D): SaddleSpot {
  const horse = cloneSkinned(scene);
  horse.updateMatrixWorld(true);
  const bone = horse.getObjectByName(HORSE_BODY_BONE);
  if (!bone) throw new Error(`cavalo sem o osso ${HORSE_BODY_BONE}`);
  const center = bone.getWorldPosition(new THREE.Vector3());
  let top = -Infinity;
  const v = new THREE.Vector3();
  horse.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh)) return;
    o.skeleton.update();
    const count = o.geometry.getAttribute("position").count;
    for (let i = 0; i < count; i++) {
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
      if (Math.abs(v.x - center.x) < BACK_AREA.x && Math.abs(v.z - center.z) < BACK_AREA.z) top = Math.max(top, v.y);
    }
  });
  if (!Number.isFinite(top)) throw new Error("não achei as costas do cavalo");
  const seat = new THREE.Matrix4().makeTranslation(center.x, top, center.z);
  const fromBone = bone.matrixWorld.clone().invert().multiply(seat);
  return { bone: HORSE_BODY_BONE, fromBone, seatY: top, seatZ: center.z };
}

export const AnimalModels = {
  /** Baixa os três modelos. Chamado na tela de entrada, junto com o WASM do Rapier. */
  async load(): Promise<void> {
    const loader = new GLTFLoader();
    const load = async (type: AnimalType): Promise<AnimalTemplate> => {
      const gltf = await loader.loadAsync(URLS[type]);
      return { scene: gltf.scene, clips: gltf.animations };
    };
    const [dog, cat, horse] = await Promise.all([load("dog"), load("cat"), load("horse")]);
    templates = { dog, cat, horse };
    saddleSpot = measureSaddle(horse.scene);
  },

  /** Onde vai a sela do cavalo (e onde senta quem monta). */
  saddle(): SaddleSpot {
    if (!saddleSpot) throw new Error("AnimalModels.load() ainda não terminou");
    return saddleSpot;
  },

  instantiate(type: AnimalType): AnimalInstance {
    if (!templates) throw new Error("AnimalModels.load() ainda não terminou");
    const t = templates[type];
    return { object: cloneSkinned(t.scene), clips: t.clips };
  },
};
