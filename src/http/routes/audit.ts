import { Router } from 'express';
import { auditController } from '../controllers/auditController';
import { parseAuditQuery, validateId } from '../middleware/validate';
import { AuditService } from '../../application/auditService';

export const auditRoutes = (service: AuditService) => {
  const c = auditController(service);
  return Router()
    .get('/', parseAuditQuery, c.list)
    .get('/:id', validateId, c.get)
    .delete('/:id', validateId, c.remove);
};
