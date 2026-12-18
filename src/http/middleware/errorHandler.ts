import { ErrorRequestHandler, RequestHandler } from 'express';
import { NotFoundError } from '../../application/errors';
import { HttpError } from '../errors';

export const notFound: RequestHandler = (req, _res, next) =>
  next(new HttpError(404, `Route not found: ${req.method} ${req.path}`));

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) });
  }
  if (err instanceof NotFoundError) {
    return res.status(404).json({ error: err.message });
  }
  // body-parser: JSON malformado, payload demasiado grande...
  if (err && typeof err.status === 'number' && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.type === 'entity.parse.failed' ? 'Malformed JSON' : err.message });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
};
