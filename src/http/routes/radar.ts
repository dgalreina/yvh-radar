import { Router } from 'express';
import { radarController } from '../controllers/radarController';
import { validateBody } from '../middleware/validate';
import { buildRadarSchema } from '../schemas/radarSchema';
import { RadarService } from '../../application/radarService';

export const radarRoutes = (service: RadarService) =>
  Router().post('/', validateBody(buildRadarSchema()), radarController(service));
