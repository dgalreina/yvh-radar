import { Protocol } from './protocol';
import { avoidMech } from './protocols/avoidMech';
import { avoidCrossfire } from './protocols/avoidCrossfire';
import { assistAllies } from './protocols/assistAllies';
import { prioritizeMech } from './protocols/prioritizeMech';
import { closestEnemies } from './protocols/closestEnemies';
import { furthestEnemies } from './protocols/furthestEnemies';

/** Único sitio a tocar para registrar un protocolo nuevo. */
const ALL: Protocol[] = [
  avoidMech,
  avoidCrossfire,
  assistAllies,
  prioritizeMech,
  closestEnemies,
  furthestEnemies,
];

export type ProtocolRegistry = ReadonlyMap<string, Protocol>;

export const defaultRegistry: ProtocolRegistry = new Map(ALL.map((p) => [p.name, p]));

export const knownProtocolNames = (registry: ProtocolRegistry = defaultRegistry): string[] => [
  ...registry.keys(),
];
