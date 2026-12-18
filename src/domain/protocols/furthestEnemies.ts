import { Protocol } from '../protocol';

export const furthestEnemies: Protocol = {
  name: 'furthest-enemies',
  priority: 30,
  compare: (a, b) => b.distSq - a.distSq,
};
