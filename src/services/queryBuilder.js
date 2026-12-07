import { Op } from 'sequelize';
import { z } from 'zod';
import { Service, UsageRecord } from '../models/index.js';
import { decodeCursor, encodeCursor } from './cursor.js';

const columns = { date: 'date', service: 'serviceName', region: 'region', requests: 'requests', errors: 'errors', p95_ms: 'p95Ms', cost_usd: 'costUsd' };
const operators = { eq: Op.eq, gte: Op.gte, lte: Op.lte, gt: Op.gt, lt: Op.lt };
const escapeLike = (value) => value.replace(/[\\%_]/g, '\\$&');
const serviceCursorSchema = z.object({ name: z.string().min(1).max(80) }).strict();
const usageCursorSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  serviceName: z.string().min(1).max(80),
  id: z.number().int().positive().safe()
}).strict();

export function buildWhere(query) {
  const clauses = [];
  for (const filter of query.filters ?? []) {
    const column = columns[filter.field];
    if (!column) throw new Error('Unsupported field');
    const op = filter.operator === 'contains' ? Op.iLike : operators[filter.operator];
    const value = filter.operator === 'contains' ? `%${String(filter.value).replace(/[\\%_]/g, '\\$&')}%` : filter.value;
    clauses.push({ [column]: { [op]: value } });
  }
  if (query.dateFrom || query.dateTo) clauses.push({ date: { ...(query.dateFrom ? { [Op.gte]: query.dateFrom } : {}), ...(query.dateTo ? { [Op.lte]: query.dateTo } : {}) } });
  if (query.service) clauses.push({ serviceName: { [Op.eq]: query.service.toLowerCase() } });
  if (query.search) clauses.push({ [Op.or]: [
    { serviceName: { [Op.iLike]: `%${escapeLike(query.search)}%` } },
    { region: { [Op.iLike]: `%${escapeLike(query.search)}%` } }
  ] });
  return clauses.length ? { [Op.and]: clauses } : {};
}

function buildServiceWhere(query) {
  const clauses = (query.filters ?? []).map((filter) => {
    const column = filter.field === 'service' ? 'name' : 'region';
    const op = filter.operator === 'contains' ? Op.iLike : operators[filter.operator];
    const value = filter.operator === 'contains' ? `%${String(filter.value).replace(/[\\%_]/g, '\\$&')}%` : filter.value;
    return { [column]: { [op]: value } };
  });
  return clauses.length ? { [Op.and]: clauses } : {};
}

export async function runSearch(query) {
  if (!UsageRecord || !Service) throw new Error('Database is not configured');
  if (query.entity === 'service') {
    const cursor = decodeCursor(query.cursor, serviceCursorSchema);
    const cursorWhere = cursor ? { name: { [Op.gt]: cursor.name } } : {};
    const services = await Service.findAll({
      where: { [Op.and]: [buildServiceWhere(query), cursorWhere] },
      order: [['name', 'ASC']], limit: query.limit + 1
    });
    const page = services.slice(0, query.limit).map((service) => service.toJSON());
    const hasNextPage = services.length > query.limit;
    return {
      data: page,
      pageInfo: { limit: query.limit, hasNextPage, nextCursor: hasNextPage ? encodeCursor({ name: page.at(-1).name }) : null }
    };
  }
  const cursor = decodeCursor(query.cursor, usageCursorSchema);
  const cursorWhere = cursor ? { [Op.or]: [
    { date: { [Op.gt]: cursor.date } },
    { [Op.and]: [{ date: cursor.date }, { serviceName: { [Op.gt]: cursor.serviceName } }] },
    { [Op.and]: [{ date: cursor.date }, { serviceName: cursor.serviceName }, { id: { [Op.gt]: cursor.id } }] }
  ] } : {};
  const include = query.joins?.length ? [{ model: Service, as: 'service', required: query.joins[0].type === 'inner' }] : [];
  const records = await UsageRecord.findAll({
    where: { [Op.and]: [buildWhere(query), cursorWhere] },
    include,
    order: [['date', 'ASC'], ['serviceName', 'ASC'], ['id', 'ASC']],
    limit: query.limit + 1
  });
  const hasNextPage = records.length > query.limit;
  const page = records.slice(0, query.limit);
  const data = page.map((record) => {
    const row = record.toJSON();
    return { ...row, requests: Number(row.requests), errors: Number(row.errors), p95Ms: row.p95Ms == null ? null : Number(row.p95Ms), costUsd: row.costUsd == null ? null : Number(row.costUsd) };
  });
  const last = page.at(-1);
  return {
    data,
    pageInfo: {
      limit: query.limit,
      hasNextPage,
      nextCursor: hasNextPage && last ? encodeCursor({ date: last.date, serviceName: last.serviceName, id: Number(last.id) }) : null
    }
  };
}
