import { z } from 'zod';
import { knownProtocolNames } from '../../domain/registry';

/** Se construye desde el registro: un protocolo nuevo se acepta sin tocar nada aquí. */
export const buildRadarSchema = (names: string[] = knownProtocolNames()) =>
  z.object({
    protocols: z.array(
      z.string().refine((p) => names.includes(p), {
        message: `Unknown protocol. Valid: ${names.join(', ')}`,
      }),
    ),
    scan: z.array(
      z.object({
        coordinates: z.object({ x: z.number().finite(), y: z.number().finite() }),
        enemies: z.object({
          type: z.enum(['soldier', 'mech']),
          number: z.number().int().min(0),
        }),
        allies: z.number().int().min(0).optional(),
      }),
    ),
  });
