import { RequestHandler } from 'express';
import { RadarService } from '../../application/radarService';

export const radarController =
  (service: RadarService): RequestHandler =>
  async (req, res, next) => {
    try {
      res.json(await service.process(req.body));
    } catch (e) {
      next(e);
    }
  };
