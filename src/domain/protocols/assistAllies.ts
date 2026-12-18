import { Protocol } from '../protocol';

const hasAllies = (allies?: number) => (allies ?? 0) > 0;

/** Preferencia con fallback: si nadie tiene aliados, todos empatan. */
export const assistAllies: Protocol = {
  name: 'assist-allies',
  priority: 10,
  compare: (a, b) => Number(hasAllies(b.point.allies)) - Number(hasAllies(a.point.allies)),
};
