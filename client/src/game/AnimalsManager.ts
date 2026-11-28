import * as THREE from "three";
import { FEED_FACING_DEG, FEED_RANGE, HORSE_FACING_DEG, HORSE_RANGE } from "@jogo/shared/constants";
import { FISH_EATING_ANIMALS, type AnimalData, type AnimalSnapshot, type AnimalType } from "@jogo/shared/protocol";
import { distanceXZ, forwardFromYaw, wrapAngle } from "@jogo/shared/math";
import { Animal } from "../entities/Animal";

interface AnimalEntry {
  animal: Animal;
  type: AnimalType;
  targetPos: THREE.Vector3;
  targetRotY: number;
  followingId: string | null;
  saddled: boolean;
  riderId: string | null;
  tamedBy: string | null;
  /** Velocidade suavizada de quando está montado (m/s), para a animação do passo. */
  riddenSpeed: number;
}

/** Onde está (pés) e para onde olha um jogador montado: o cavalo vai embaixo dele. */
export type RiderPose = (playerId: string) => { position: THREE.Vector3; rotationY: number } | null;

export interface AnimalDebugInfo {
  id: string;
  type: AnimalType;
  x: number;
  z: number;
  followingId: string | null;
  saddled: boolean;
  riderId: string | null;
  tamedBy: string | null;
}

/** Gerencia instâncias de animais: carrega, recebe snapshots e interpola posições. */
export class AnimalsManager {
  private readonly entries = new Map<string, AnimalEntry>();
  /** Quem informa a posição dos cavaleiros (o jogador local e os remotos, já interpolados). */
  riderPose: RiderPose = () => null;

  constructor(private readonly scene: THREE.Scene) {}

  load(list: AnimalData[]): void {
    for (const data of list) {
      const animal = new Animal(data.type, data.color);
      animal.root.position.set(data.position.x, 0, data.position.z);
      animal.root.rotation.y = data.rotationY;
      this.scene.add(animal.root);
      this.entries.set(data.id, {
        animal,
        type: data.type,
        targetPos: new THREE.Vector3(data.position.x, 0, data.position.z),
        targetRotY: data.rotationY,
        followingId: null,
        saddled: false,
        riderId: null,
        tamedBy: null,
        riddenSpeed: 0,
      });
    }
  }

  /** Recebe posições atualizadas do servidor e atualiza os alvos de interpolação. */
  applySnapshot(snapshots: AnimalSnapshot[]): void {
    for (const s of snapshots) {
      const entry = this.entries.get(s.id);
      if (!entry) continue;
      entry.targetPos.set(s.position.x, 0, s.position.z);
      entry.targetRotY = s.rotationY;
      entry.followingId = s.followingId;
      entry.saddled = s.saddled;
      entry.riderId = s.riderId;
      entry.tamedBy = s.tamedBy;
      entry.animal.setSaddled(s.saddled);
      entry.animal.setBucking(s.bucking);
    }
  }

  /**
   * Cavalo à frente do jogador e perto, para pôr a sela (`"saddle"`: sem sela) ou montar
   * (`"mount"`: com sela e sem ninguém em cima). O mais próximo, ou null.
   */
  horseTarget(player: { x: number; z: number }, rotationY: number, purpose: "saddle" | "mount"): string | null {
    const forward = forwardFromYaw(rotationY);
    const minCos = Math.cos(((HORSE_FACING_DEG / 2) * Math.PI) / 180);
    let best: { id: string; dist: number } | null = null;
    for (const [id, e] of this.entries) {
      if (e.type !== "horse" || e.riderId || e.saddled !== (purpose === "mount")) continue;
      const pos = e.animal.root.position;
      const dist = distanceXZ(player, pos);
      if (dist > HORSE_RANGE) continue;
      const cos = dist < 0.01 ? 1 : (forward.x * (pos.x - player.x) + forward.z * (pos.z - player.z)) / dist;
      if (cos < minCos) continue;
      if (!best || dist < best.dist) best = { id, dist };
    }
    return best?.id ?? null;
  }

  /** Posição e giro de um animal (onde o jogador se põe ao montar). */
  pose(id: string): { x: number; z: number; rotationY: number } | null {
    const root = this.entries.get(id)?.animal.root;
    return root ? { x: root.position.x, z: root.position.z, rotationY: root.rotation.y } : null;
  }

  /**
   * Gato ou cachorro mais próximo à frente do jogador, ao alcance para ganhar peixe.
   * Ignora os que já seguem o jogador `selfId`.
   */
  feedTarget(player: { x: number; z: number }, rotationY: number, selfId: string): string | null {
    const forward = forwardFromYaw(rotationY);
    const minCos = Math.cos(((FEED_FACING_DEG / 2) * Math.PI) / 180);
    let best: { id: string; dist: number } | null = null;
    for (const [id, entry] of this.entries) {
      if (!FISH_EATING_ANIMALS.includes(entry.type) || entry.followingId === selfId) continue;
      const pos = entry.animal.root.position;
      const dist = distanceXZ(player, pos);
      if (dist > FEED_RANGE) continue;
      const cos = dist < 0.01 ? 1 : (forward.x * (pos.x - player.x) + forward.z * (pos.z - player.z)) / dist;
      if (cos < minCos) continue;
      if (!best || dist < best.dist) best = { id, dist };
    }
    return best?.id ?? null;
  }

  /** Coração acima do animal que ganhou peixe. */
  playHeart(id: string): void {
    this.entries.get(id)?.animal.playHeart();
  }

  /** Interpola cada animal em direção ao alvo e atualiza a animação. */
  update(dt: number): void {
    for (const entry of this.entries.values()) {
      if (entry.riderId && this.carry(entry, dt)) continue;
      const pos = entry.animal.root.position;
      const dx = entry.targetPos.x - pos.x;
      const dz = entry.targetPos.z - pos.z;

      // Lerp de posição — acompanha o servidor sem saltar
      const k = Math.min(1, dt * 8);
      pos.x += dx * k;
      pos.z += dz * k;

      // Lerp de rotação com wrap de ângulo
      const rot = entry.animal.root.rotation;
      rot.y += wrapAngle(entry.targetRotY - rot.y) * Math.min(1, dt * 5);

      // Velocidade visual aproximada: proporcional à distância ao alvo
      const dist = Math.hypot(dx, dz);
      entry.animal.update(dt, dist > 0.05 ? 2.0 : 0);
    }
  }

  /** Montado: o cavalo vai nos pés do cavaleiro (sem esperar o servidor). False se o cavaleiro não está à vista. */
  private carry(entry: AnimalEntry, dt: number): boolean {
    const rider = entry.riderId ? this.riderPose(entry.riderId) : null;
    if (!rider) return false;
    const root = entry.animal.root;
    const moved = Math.hypot(rider.position.x - root.position.x, rider.position.z - root.position.z);
    const speed = dt > 0 ? moved / dt : 0;
    entry.riddenSpeed += (speed - entry.riddenSpeed) * Math.min(1, dt * 6);
    root.position.copy(rider.position);
    root.rotation.y = rider.rotationY;
    entry.animal.update(dt, entry.riddenSpeed > 0.3 ? entry.riddenSpeed : 0);
    return true;
  }

  debugInfo(): AnimalDebugInfo[] {
    return [...this.entries].map(([id, e]) => ({
      id,
      type: e.type,
      x: e.animal.root.position.x,
      z: e.animal.root.position.z,
      followingId: e.followingId,
      saddled: e.saddled,
      riderId: e.riderId,
      tamedBy: e.tamedBy,
    }));
  }

  dispose(): void {
    for (const { animal } of this.entries.values()) animal.dispose();
    this.entries.clear();
  }
}
