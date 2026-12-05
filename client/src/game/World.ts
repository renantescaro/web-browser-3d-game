// Cena, renderizadores, luzes e céu (o chão fica no Landscape).
import * as THREE from "three";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";

const SKY_COLOR = 0x8ec5e8;
/** A neblina começa e fecha nestas distâncias (m); depois dela tudo tem a cor do céu. */
const FOG_NEAR = 60;
const FOG_FAR = 160;
/**
 * Alcance da câmera (m): logo depois da neblina. O que está além já some nela, e assim o frustum
 * culling deixa de desenhar as árvores do outro lado do mapa (com as duas margens, ele é comprido).
 */
const CAMERA_FAR = FOG_FAR + 10;
const SHADOW_AREA = 25;
const SUN_OFFSET = new THREE.Vector3(18, 30, 12);

export class World {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, CAMERA_FAR);
  readonly renderer: THREE.WebGLRenderer;
  readonly labelRenderer = new CSS2DRenderer();
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2.2);

  constructor(private readonly container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    const labels = this.labelRenderer.domElement;
    labels.style.position = "absolute";
    labels.style.inset = "0";
    labels.style.pointerEvents = "none";
    container.appendChild(labels);

    this.scene.background = new THREE.Color(SKY_COLOR);
    this.scene.fog = new THREE.Fog(SKY_COLOR, FOG_NEAR, FOG_FAR);

    this.createLights();
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  private createLights(): void {
    this.scene.add(new THREE.HemisphereLight(0xdff1ff, 0x4f6b3a, 1.3));

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const cam = this.sun.shadow.camera;
    cam.left = -SHADOW_AREA;
    cam.right = SHADOW_AREA;
    cam.top = SHADOW_AREA;
    cam.bottom = -SHADOW_AREA;
    cam.near = 1;
    cam.far = 100;
    this.sun.shadow.bias = -0.0005;
    this.sun.position.copy(SUN_OFFSET);
    this.scene.add(this.sun, this.sun.target);
  }

  /** Faz a área de sombra acompanhar o jogador. */
  followTarget(target: THREE.Vector3): void {
    this.sun.position.copy(target).add(SUN_OFFSET);
    this.sun.target.position.copy(target);
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  }

  private readonly resize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
  };

  dispose(): void {
    window.removeEventListener("resize", this.resize);
    this.sun.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labelRenderer.domElement.remove();
  }
}
