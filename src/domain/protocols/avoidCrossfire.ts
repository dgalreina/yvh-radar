import { Protocol } from '../protocol';

export const avoidCrossfire: Protocol = {
  name: 'avoid-crossfire',
  priority: 0,
  filter: (c) => !((c.point.allies ?? 0) > 0),
};
