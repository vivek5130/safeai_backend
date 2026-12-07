import { searchSchema } from '../validators/search.js';
import { runSearch } from '../services/queryBuilder.js';

export async function searchController(req, res, next) {
  const parsed = searchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid search request', details: parsed.error.issues });
  try { return res.json(await runSearch(parsed.data)); } catch (error) { return next(error); }
}
