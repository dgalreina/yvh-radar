import { Candidate, Coordinates, ScanPoint } from './types';
import { Protocol } from './protocol';
import { defaultRegistry, ProtocolRegistry } from './registry';

export const MAX_DISTANCE = 100;
const MAX_DISTANCE_SQ = MAX_DISTANCE * MAX_DISTANCE;

export class UnknownProtocolError extends Error {
  constructor(public readonly protocol: string) {
    super(`Unknown protocol: ${protocol}`);
  }
}

/**
 * Selecciona el punto a atacar en un único recorrido O(n), sin ordenar.
 * El orden de llegada de los protocolos no importa: los comparadores se
 * ordenan por `priority`. En empate total gana el primer punto de la entrada.
 */
export function selectTarget(
  scan: ScanPoint[],
  protocolNames: string[],
  registry: ProtocolRegistry = defaultRegistry,
): Coordinates | null {
  const protocols: Protocol[] = [...new Set(protocolNames)].map((name) => {
    const p = registry.get(name);
    if (!p) throw new UnknownProtocolError(name);
    return p;
  });

  const filters = protocols.filter((p) => p.filter).map((p) => p.filter!);
  const comparators = protocols
    .filter((p) => p.compare)
    .sort((a, b) => a.priority - b.priority) // sort estable: solo sobre protocolos, no sobre puntos
    .map((p) => p.compare!);

  const isBetter = (a: Candidate, b: Candidate): boolean => {
    for (const cmp of comparators) {
      const r = cmp(a, b);
      if (r !== 0) return r < 0;
    }
    return false; // empate: se mantiene el que llegó primero
  };

  let best: Candidate | null = null;
  for (const point of scan) {
    if (point.enemies.number === 0) continue;
    const { x, y } = point.coordinates;
    const distSq = x * x + y * y;
    if (distSq > MAX_DISTANCE_SQ) continue;

    const candidate: Candidate = { point, distSq };
    if (!filters.every((f) => f(candidate))) continue;

    if (best === null || isBetter(candidate, best)) best = candidate;
  }

  return best ? { x: best.point.coordinates.x, y: best.point.coordinates.y } : null;
}
