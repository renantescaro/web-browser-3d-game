import * as THREE from "three";
import { EmojiBubble } from "../EmojiBubble";
import { Model } from "../Model";

/** Altura (m) do quadril, de onde as pernas saem, e comprimento delas. */
const HIP_Y = 0.68;
const LEG_LENGTH = 0.66;
/** Quanto a fase do passo avança por metro andado (rad/m) e a abertura máxima das pernas (rad). */
const STRIDE = 3.2;
const SWING = 0.45;
const BODY_Y = 1.08;
const WHITE = 0xf1ede4;
const PINK = 0xe7a3a3;
const HORN = 0xe8dcc0;
const HOOF = 0x2a2420;

/**
 * Vaca malhada feita de primitivas (não há modelo de vaca no pacote dos outros animais), com o passo
 * animado pelas pernas. Olha para +Z. `spotColor` é a cor das manchas.
 */
export class Cow extends Model {
  private readonly legs: THREE.Group[] = [];
  private readonly head = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly bubble: EmojiBubble;
  private phase = Math.random() * Math.PI * 2;
  private swing = 0;
  private time = Math.random() * 10;

  constructor(spotColor: string) {
    super();
    const white = this.mat(WHITE);
    const spots = this.mat(spotColor);
    const pink = this.mat(PINK);

    // Corpo e manchas (caixas finas encostadas nos lados e no lombo).
    this.mesh(new THREE.BoxGeometry(0.85, 0.8, 1.7), white).position.set(0, BODY_Y, 0);
    const spot = (w: number, h: number, x: number, y: number, z: number) => {
      const s = this.mesh(new THREE.BoxGeometry(0.02, h, w), spots);
      s.position.set(x, y, z);
    };
    spot(0.55, 0.4, 0.43, BODY_Y + 0.1, 0.35);
    spot(0.4, 0.3, 0.43, BODY_Y - 0.12, -0.45);
    spot(0.5, 0.35, -0.43, BODY_Y + 0.05, -0.2);
    spot(0.3, 0.25, -0.43, BODY_Y - 0.15, 0.5);
    const back = this.mesh(new THREE.BoxGeometry(0.5, 0.02, 0.6), spots);
    back.position.set(0.1, BODY_Y + 0.41, -0.3);

    // Úbere entre as patas de trás.
    const udder = this.mesh(new THREE.SphereGeometry(0.17, 12, 8), pink);
    udder.scale.set(1, 0.7, 1.1);
    udder.position.set(0, BODY_Y - 0.43, -0.45);

    // Cabeça (com pivô no pescoço, para abaixar e balançar), focinho, chifres e orelhas.
    this.head.position.set(0, BODY_Y + 0.15, 0.85);
    this.root.add(this.head);
    this.mesh(new THREE.BoxGeometry(0.42, 0.42, 0.5), white, this.head).position.set(0, 0.05, 0.25);
    this.mesh(new THREE.BoxGeometry(0.44, 0.22, 0.18), pink, this.head).position.set(0, -0.06, 0.55);
    const eyeMat = this.mat(0x1d1d1d);
    for (const side of [-1, 1]) {
      this.mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeMat, this.head).position.set(side * 0.21, 0.13, 0.38);
      const horn = this.mesh(new THREE.ConeGeometry(0.04, 0.18, 8), this.mat(HORN), this.head);
      horn.position.set(side * 0.16, 0.33, 0.2);
      horn.rotation.z = -side * 0.5;
      const ear = this.mesh(new THREE.BoxGeometry(0.18, 0.05, 0.1), spots, this.head);
      ear.position.set(side * 0.28, 0.17, 0.15);
      ear.rotation.z = side * 0.3;
    }

    // Pernas: pivô no quadril, casco escuro embaixo.
    const legGeo = new THREE.CylinderGeometry(0.08, 0.07, LEG_LENGTH, 8);
    const hoofGeo = new THREE.CylinderGeometry(0.085, 0.09, 0.1, 8);
    const hoof = this.mat(HOOF);
    for (const [x, z] of [
      [0.27, 0.62],
      [-0.27, 0.62],
      [0.27, -0.62],
      [-0.27, -0.62],
    ] as const) {
      const pivot = new THREE.Group();
      pivot.position.set(x, HIP_Y, z);
      this.root.add(pivot);
      this.mesh(legGeo, white, pivot).position.y = -LEG_LENGTH / 2;
      this.mesh(hoofGeo, hoof, pivot).position.y = -LEG_LENGTH + 0.03;
      this.legs.push(pivot);
    }

    // Rabo com a ponta escura.
    this.tail.position.set(0, BODY_Y + 0.3, -0.86);
    this.root.add(this.tail);
    this.mesh(new THREE.BoxGeometry(0.05, 0.7, 0.05), white, this.tail).position.y = -0.35;
    this.mesh(new THREE.BoxGeometry(0.1, 0.16, 0.1), spots, this.tail).position.y = -0.72;

    this.bubble = new EmojiBubble(this.root, () => BODY_Y + 1.1);
    this.bake([this.head, this.tail, ...this.legs]);
  }

  /** Coração (ou outro emoji) acima da vaca. */
  playEmoji(emoji: string): void {
    this.bubble.play(emoji);
  }

  /** @param speed velocidade (m/s); 0 = parada (pasta e abana o rabo). */
  update(dt: number, speed: number): void {
    this.time += dt;
    const k = 1 - Math.exp(-8 * dt);
    this.swing += ((speed > 0 ? SWING : 0) - this.swing) * k;
    this.phase += dt * speed * STRIDE;
    const s = Math.sin(this.phase) * this.swing;
    // Pares em diagonal: frente-esquerda com trás-direita.
    const [fl, fr, bl, br] = this.legs;
    if (fl && fr && bl && br) {
      fl.rotation.x = s;
      br.rotation.x = s;
      fr.rotation.x = -s;
      bl.rotation.x = -s;
    }
    // Parada, abaixa a cabeça de vez em quando para pastar; andando, balança de leve.
    const graze = speed > 0 ? 0 : Math.max(0, Math.sin(this.time * 0.35)) * 0.7;
    this.head.rotation.x += (graze + Math.sin(this.phase * 2) * 0.05 - this.head.rotation.x) * k;
    this.tail.rotation.z = Math.sin(this.time * 2.3) * 0.25;
  }

  override dispose(): void {
    this.bubble.dispose();
    super.dispose();
  }
}
