import { Candidate } from './types';

/**
 * Un protocolo es un filtro, un comparador o ambos.
 * Para añadir uno nuevo: un fichero en protocols/ + una línea en registry.ts.
 */
export interface Protocol {
  name: string;
  /** Menor número = se evalúa antes. Solo relevante para comparadores. */
  priority: number;
  /** true = el punto se mantiene; false = se descarta. */
  filter?: (c: Candidate) => boolean;
  /** <0 gana a, >0 gana b, 0 empate (pasa al siguiente criterio). */
  compare?: (a: Candidate, b: Candidate) => number;
}
