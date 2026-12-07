import { Op } from 'sequelize';
import { UsageRecord } from '../models/index.js';

export async function getDashboard(query) {
  if (!UsageRecord) throw new Error('Database is not configured');
  const where = {};
  if (query.service) where.serviceName = query.service.toLowerCase();
  if (query.dateFrom || query.dateTo) where.date = { ...(query.dateFrom ? { [Op.gte]: query.dateFrom } : {}), ...(query.dateTo ? { [Op.lte]: query.dateTo } : {}) };
  const rows = (await UsageRecord.findAll({ where, order: [['date', 'ASC'], ['serviceName', 'ASC']] })).map((row) => row.toJSON());
  const totals = rows.reduce((acc, row) => {
    acc.requests += Number(row.requests); acc.errors += Number(row.errors);
    if (row.costUsd != null) acc.cost += Number(row.costUsd);
    if (row.p95Ms != null) { acc.latencyWeighted += Number(row.p95Ms) * Number(row.requests); acc.latencyWeight += Number(row.requests); }
    return acc;
  }, { requests: 0, errors: 0, cost: 0, latencyWeighted: 0, latencyWeight: 0 });
  const byDate = new Map();
  for (const row of rows) {
    const day = byDate.get(row.date) ?? { date: row.date, requests: 0, errors: 0, costUsd: 0 };
    day.requests += Number(row.requests); day.errors += Number(row.errors); day.costUsd += row.costUsd == null ? 0 : Number(row.costUsd);
    byDate.set(row.date, day);
  }
  const byService = new Map();
  for (const row of rows) {
    const item = byService.get(row.serviceName) ?? { service: row.serviceName, requests: 0, errors: 0, costUsd: 0, latencyWeighted: 0, latencyWeight: 0 };
    item.requests += Number(row.requests); item.errors += Number(row.errors); item.costUsd += row.costUsd == null ? 0 : Number(row.costUsd);
    if (row.p95Ms != null) { item.latencyWeighted += Number(row.p95Ms) * Number(row.requests); item.latencyWeight += Number(row.requests); }
    byService.set(row.serviceName, item);
  }
  const services = [...byService.values()].map(({ latencyWeighted, latencyWeight, ...item }) => ({ ...item, errorRate: item.requests ? item.errors / item.requests : 0, p95Ms: latencyWeight ? latencyWeighted / latencyWeight : null })).sort((a, b) => b.errorRate - a.errorRate);
  const days = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).map((day) => ({ ...day, errorRate: day.requests ? day.errors / day.requests : 0 }));
  return {
    summary: { requests: totals.requests, errors: totals.errors, errorRate: totals.requests ? totals.errors / totals.requests : 0, costUsd: Math.round(totals.cost * 100) / 100, p95Ms: totals.latencyWeight ? totals.latencyWeighted / totals.latencyWeight : null },
    daily: days,
    services,
    records: rows
  };
}
