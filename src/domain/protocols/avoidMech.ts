import { Protocol } from '../protocol';

export const avoidMech: Protocol = {
  name: 'avoid-mech',
  priority: 0,
  filter: (c) => c.point.enemies.type !== 'mech',
};
