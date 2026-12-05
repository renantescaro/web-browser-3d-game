// API de depuração exposta pelo cliente em modo dev (ver client/src/game/Game.ts).
import type { Inventory } from "@jogo/shared/inventory";
import type { Outfit } from "@jogo/shared/outfits";

declare global {
  interface Window {
    __jogo?: {
      selfId: () => string;
      local: () => { x: number; y: number; z: number; rotationY: number; anim: string };
      remotes: () => { id: string; name: string; x: number; y: number; z: number; anim: string; outfit: Outfit }[];
      lookAt: (x: number, z: number) => void;
      trees: () => { id: string; type: string; x: number; z: number; scale: number; chopped: boolean }[];
      grass: () => { tufts: number };
      bushes: () => { type: string; x: number; z: number }[];
      square: () => {
        x: number;
        z: number;
        benches: number;
        signText: string;
        fountain: { x: number; z: number; innerRadius: number; outerRadius: number };
        fish: { id: string; scale: number; x: number; z: number }[];
      } | null;
      fishing: () => {
        active: boolean;
        label: string;
        count: number;
        phase: "playing" | "caught" | "missed" | null;
        marker: number;
        zoneStart: number;
        zoneEnd: number;
        speed: number;
      };
      animals: () => {
        id: string;
        type: "dog" | "cat" | "horse";
        x: number;
        z: number;
        followingId: string | null;
        saddled: boolean;
        riderId: string | null;
        tamedBy: string | null;
      }[];
      merchant: () => {
        name: string;
        signText: string;
        x: number;
        z: number;
        rotationY: number;
        table: { x: number; z: number };
        stock: Record<string, number>;
        money: number;
        open: boolean;
      } | null;
      shooting: () => {
        status: "idle" | "starting" | "playing" | "over";
        hits: number;
        booth: {
          x: number;
          z: number;
          rotationY: number;
          ownerName: string;
          owner: { x: number; z: number };
          signText: string;
        } | null;
        ducks: { id: string; x: number; y: number; z: number; hittable: boolean }[];
      };
      clothing: () => {
        sellerName: string;
        signText: string;
        x: number;
        z: number;
        rotationY: number;
        counter: { x: number; z: number };
        outfit: Outfit;
        open: boolean;
      } | null;
      tools: () => {
        sellerName: string;
        signText: string;
        x: number;
        z: number;
        rotationY: number;
        counter: { x: number; z: number };
        open: boolean;
      } | null;
      lumber: () => {
        buyerName: string;
        signText: string;
        x: number;
        z: number;
        rotationY: number;
        counter: { x: number; z: number };
        woodPrice: number;
        open: boolean;
      } | null;
      horse: () => {
        phase: "idle" | "waiting" | "taming" | "riding";
        animalId: string | null;
        taming: { phase: string; balance: number; progress: number } | null;
      };
      kart: () => {
        phase: "idle" | "lobby" | "countdown" | "racing" | "results";
        driving: boolean;
        kmh: number;
        racers: { id: string; name: string; slot: number; lap: number; place: number; finishMs: number | null }[];
        track: {
          center: { x: number; z: number };
          width: number;
          length: number;
          start: { x: number; z: number; rotationY: number };
          laps: number;
          ownerName: string;
          owner: { x: number; z: number };
          counter: { x: number; z: number };
          rotationY: number;
          signText: string;
        } | null;
      };
      inventory: () => Inventory;
      chopping: () => {
        active: boolean;
        treeId: string | null;
        phase: "playing" | "hit" | "missed" | "felled" | "slipped" | null;
        marker: number;
        zoneStart: number;
        zoneEnd: number;
        hits: number;
        misses: number;
      };
      farm: () => {
        npcs: { id: string; x: number; z: number; moving: boolean }[];
        animals: { id: string; x: number; z: number; moving: boolean }[];
        talk: { open: boolean; npc: "chico" | "cleitinho" | "benedita" | null; name: string | null; line: string | null };
      };
      rejoin: (progress: { money?: number; inventory?: Inventory }) => void;
      teleport: (x: number, z: number) => void;
      aimAt: (x: number, y: number, z: number) => void;
    };
  }
}
