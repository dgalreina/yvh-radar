import { Protocol } from '../protocol';

const isMech = (type: string) => type === 'mech';

/** Preferencia con fallback: si no hay mech, todos empatan. */
export const prioritizeMech: Protocol = {
  name: 'prioritize-mech',
  priority: 20,
  compare: (a, b) =>
    Number(isMech(b.point.enemies.type)) - Number(isMech(a.point.enemies.type)),
};
