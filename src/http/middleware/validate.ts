import { RequestHandler } from 'express';
import { ZodTypeAny } from 'zod';
import { isValidObjectId } from 'mongoose';
import { HttpError } from '../errors';

export const validateBody =
  (schema: ZodTypeAny): RequestHandler =>
  (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
      return next(new HttpError(400, 'Invalid request body', details));
    }
    // No se sustituye req.body: la auditoría guarda el body original tal cual.
    // El cálculo ignora los campos desconocidos, así que no hace falta el resultado de zod.
    next();
  };

export const validateId: RequestHandler = (req, _res, next) => {
  const id = req.params.id;
  if (typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id) || !isValidObjectId(id)) {
    return next(new HttpError(400, `Invalid id: ${id}`));
  }
  next();
};

export const MAX_LIMIT = 100;
export const DEFAULT_LIMIT = 20;

const parseIntStrict = (v: unknown): number | null =>
  typeof v === 'string' && /^-?\d+$/.test(v.trim()) ? Number(v) : null;

export const parseAuditQuery: RequestHandler = (req, res, next) => {
  let limit = DEFAULT_LIMIT;
  let skip = 0;
  if (req.query.limit !== undefined) {
    const n = parseIntStrict(req.query.limit);
    if (n === null || n <= 0) return next(new HttpError(400, 'limit must be an integer > 0'));
    limit = Math.min(n, MAX_LIMIT);
  }
  if (req.query.skip !== undefined) {
    const n = parseIntStrict(req.query.skip);
    if (n === null || n < 0) return next(new HttpError(400, 'skip must be an integer >= 0'));
    skip = n;
  }
  res.locals.paging = { limit, skip };
  next();
};
