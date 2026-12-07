import { Router } from 'express';
import { dashboardController } from '../controllers/dashboardController.js';
import { searchController } from '../controllers/searchController.js';
import { serviceSummaryController } from '../controllers/serviceSummaryController.js';
import { Service } from '../models/index.js';

export const apiRouter = Router();
apiRouter.get('/health', (_req, res) => res.json({ status: 'ok' }));
apiRouter.get('/dashboard', dashboardController);
apiRouter.get('/services/summary', serviceSummaryController);
apiRouter.post('/search', searchController);
apiRouter.get('/services', async (_req, res, next) => {
  try { const services = await Service.findAll({ attributes: ['name'], order: [['name', 'ASC']] }); res.json(services.map((item) => item.name)); }
  catch (error) { next(error); }
});
