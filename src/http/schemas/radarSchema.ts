import { z, ZodType } from 'zod';
import { knownProtocolNames } from '../../domain/registry';

export const MAX_SCAN_POINTS = 50_000;
export const MAX_PROTOCOLS = 100;

/**
 * Comprueba la longitud antes de validar los elementos: zod genera un error por
 * cada elemento inválido, y un array enorme agotaría la memoria.
 */
const boundedArray = <T extends ZodType>(item: T, max: number) =>
  z.array(z.unknown()).max(max).pipe(z.array(item));

/** Se construye desde el registro: un protocolo nuevo se acepta sin tocar nada aquí. */
export const buildRadarSchema = (names: string[] = knownProtocolNames()) =>
  z.object({
    protocols: boundedArray(
      z.string().refine((p) => names.includes(p), {
        message: `Unknown protocol. Valid: ${names.join(', ')}`,
      }),
      MAX_PROTOCOLS,
    ),
    scan: boundedArray(
      z.object({
        coordinates: z.object({ x: z.number(), y: z.number() }),
        enemies: z.object({
          type: z.enum(['soldier', 'mech']),
          number: z.number().int().min(0),
        }),
        allies: z.number().int().min(0).optional(),
      }),
      MAX_SCAN_POINTS,
    ),
  });
