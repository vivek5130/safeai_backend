import { serviceSummaryQuerySchema } from '../validators/search.js';
import { getServiceSummaryPage } from '../services/serviceSummaryService.js';

export async function serviceSummaryController(req, res, next) {
  const parsed = serviceSummaryQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid query parameters', details: parsed.error.issues });
  try { return res.json(await getServiceSummaryPage(parsed.data)); } catch (error) { return next(error); }
}
