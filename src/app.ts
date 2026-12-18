import express from 'express';
import { RadarService } from './application/radarService';
import { AuditService } from './application/auditService';
import { radarRoutes } from './http/routes/radar';
import { auditRoutes } from './http/routes/audit';
import { errorHandler, notFound } from './http/middleware/errorHandler';

/** Un scan grande no debe dar 413 con el límite por defecto (100 KB). */
export const BODY_LIMIT = '5mb';

export function createApp(deps: { radarService: RadarService; auditService: AuditService }) {
  const app = express();
  app.use(express.json({ limit: BODY_LIMIT }));
  app.use('/radar', radarRoutes(deps.radarService));
  app.use('/audit', auditRoutes(deps.auditService));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
