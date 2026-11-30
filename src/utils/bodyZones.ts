/**
 * Body map (concept A): the body is the menu. Five evidence markers on a
 * tape outline; each is a zone that filters tattoo work by placement.
 */

export type BodyZone = "head" | "arm" | "torso" | "leg" | "foot";

export interface ZoneMarker {
  zone: BodyZone;
  label: "A" | "B" | "C" | "D" | "E";
  /** Marker centre in the 390×844 design space of assets/images/body-map-floor.jpg */
  x: number;
  y: number;
}

export const BODY_MAP_WIDTH = 390;
export const BODY_MAP_HEIGHT = 844;

export const ZONE_MARKERS: ZoneMarker[] = [
  { zone: "head", label: "A", x: 334.7, y: 329.3 },
  { zone: "arm", label: "B", x: 186.7, y: 315.9 },
  { zone: "torso", label: "C", x: 275.5, y: 430.6 },
  { zone: "leg", label: "D", x: 186.7, y: 515.7 },
  { zone: "foot", label: "E", x: 35.0, y: 509.8 },
];

/** Words artists type for placements (EN + PT), already accent-free and lower case. */
const KEYWORDS: Record<BodyZone, string[]> = {
  head: ["head", "neck", "throat", "face", "ear", "scalp", "cabeca", "pescoco", "garganta", "cara", "rosto", "orelha", "nuca"],
  arm: ["arm", "forearm", "bicep", "tricep", "elbow", "wrist", "hand", "finger", "shoulder", "sleeve",
        "braco", "antebraco", "cotovelo", "pulso", "mao", "dedo", "ombro", "manga"],
  torso: ["chest", "back", "rib", "side", "stomach", "belly", "spine", "hip", "collarbone", "sternum", "torso",
          "peito", "costas", "costela", "barriga", "abdomen", "coluna", "anca", "clavicula", "esterno", "tronco"],
  leg: ["leg", "thigh", "calf", "knee", "shin", "perna", "coxa", "gemeo", "barriga da perna", "joelho", "canela"],
  foot: ["foot", "feet", "ankle", "toe", "heel", "pe", "pes", "tornozelo", "dedo do pe", "calcanhar"],
};

function normalise(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Guess a zone from free-text placement ("Inner forearm", "costelas").
 * Foot is checked before leg and leg before arm so "dedo do pé" and
 * "barriga da perna" land in the right place.
 */
export function zoneForPlacement(text: string | null | undefined): BodyZone | null {
  if (!text) return null;
  const words = normalise(text);
  const order: BodyZone[] = ["foot", "leg", "head", "torso", "arm"];
  for (const zone of order) {
    for (const k of KEYWORDS[zone]) {
      const re = new RegExp(`(^|[^a-z])${k}s?([^a-z]|$)`);
      if (re.test(words)) return zone;
    }
  }
  return null;
}

/** A post's zone: the one the artist picked, else guessed from the placement text. */
export function postZone(post: { bodyZone?: BodyZone | null; bodyPart?: string | null }): BodyZone | null {
  return post.bodyZone ?? zoneForPlacement(post.bodyPart);
}
