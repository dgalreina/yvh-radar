export type EnemyType = 'soldier' | 'mech';

export interface Coordinates {
  x: number;
  y: number;
}

export interface ScanPoint {
  coordinates: Coordinates;
  enemies: { type: EnemyType; number: number };
  allies?: number;
}

/** Punto con la distancia (al cuadrado) precalculada una sola vez. */
export interface Candidate {
  point: ScanPoint;
  distSq: number;
}
