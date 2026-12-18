import { RequestHandler } from 'express';
import { AuditService } from '../../application/auditService';

export const auditController = (service: AuditService) => ({
  list: (async (_req, res, next) => {
    try {
      const { items, total } = await service.list(res.locals.paging);
      res.set('X-Total-Count', String(total)).json(items);
    } catch (e) {
      next(e);
    }
  }) as RequestHandler,
  get: (async (req, res, next) => {
    try {
      res.json(await service.get(req.params.id as string));
    } catch (e) {
      next(e);
    }
  }) as RequestHandler,
  remove: (async (req, res, next) => {
    try {
      await service.remove(req.params.id as string);
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  }) as RequestHandler,
});
