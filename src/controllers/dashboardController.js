import { dashboardQuerySchema } from '../validators/search.js';
import { getDashboard } from '../services/dashboardService.js';

export async function dashboardController(req, res, next) {
  const parsed = dashboardQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid query parameters', details: parsed.error.issues });
  try { return res.json(await getDashboard(parsed.data)); } catch (error) { return next(error); }
}
