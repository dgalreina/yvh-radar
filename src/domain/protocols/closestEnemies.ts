import { Protocol } from '../protocol';

export const closestEnemies: Protocol = {
  name: 'closest-enemies',
  priority: 30,
  compare: (a, b) => a.distSq - b.distSq,
};
