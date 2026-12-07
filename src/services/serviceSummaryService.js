import { Op } from 'sequelize';
import { z } from 'zod';
import { UsageRecord } from '../models/index.js';
import { decodeCursor, encodeCursor } from './cursor.js';

const cursorSchema = z.object({
  errorRate: z.number().finite().min(0).max(1),
  service: z.string().min(1).max(80)
}).strict();

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function buildWhere(query) {
  const clauses = [];
  if (query.service) clauses.push({ serviceName: query.service.toLowerCase() });
  if (query.dateFrom || query.dateTo) {
    clauses.push({ date: {
      ...(query.dateFrom ? { [Op.gte]: query.dateFrom } : {}),
      ...(query.dateTo ? { [Op.lte]: query.dateTo } : {})
    } });
  }
  if (query.search) {
    const term = `%${escapeLike(query.search)}%`;
    clauses.push({ [Op.or]: [
      { serviceName: { [Op.iLike]: term } },
      { region: { [Op.iLike]: term } }
    ] });
  }
  return clauses.length ? { [Op.and]: clauses } : {};
}

export function summarizeByService(rows) {
  const summaries = new Map();
  for (const row of rows) {
    const summary = summaries.get(row.serviceName) ?? {
      service: row.serviceName,
      requests: 0,
      errors: 0,
      costUsd: 0,
      latencyWeighted: 0,
      latencyWeight: 0
    };
    const requests = Number(row.requests);
    summary.requests += requests;
    summary.errors += Number(row.errors);
    if (row.costUsd != null) summary.costUsd += Number(row.costUsd);
    if (row.p95Ms != null) {
      summary.latencyWeighted += Number(row.p95Ms) * requests;
      summary.latencyWeight += requests;
    }
    summaries.set(row.serviceName, summary);
  }
  return [...summaries.values()].map(({ latencyWeighted, latencyWeight, ...summary }) => ({
    ...summary,
    costUsd: Math.round(summary.costUsd * 100) / 100,
    errorRate: summary.requests ? summary.errors / summary.requests : 0,
    p95Ms: latencyWeight ? latencyWeighted / latencyWeight : null
  })).sort((a, b) => b.errorRate - a.errorRate || a.service.localeCompare(b.service));
}

function followsCursor(item, cursor) {
  return item.errorRate < cursor.errorRate
    || (item.errorRate === cursor.errorRate && item.service.localeCompare(cursor.service) > 0);
}

export function paginateServiceSummaries(summaries, cursor, limit) {
  const remaining = cursor ? summaries.filter((item) => followsCursor(item, cursor)) : summaries;
  const data = remaining.slice(0, limit);
  const hasNextPage = remaining.length > limit;
  return { data, hasNextPage, last: data.at(-1) };
}

export async function getServiceSummaryPage(query) {
  if (!UsageRecord) throw new Error('Database is not configured');
  const cursor = decodeCursor(query.cursor, cursorSchema);
  const records = await UsageRecord.findAll({ where: buildWhere(query), order: [['date', 'ASC'], ['serviceName', 'ASC']] });
  const summaries = summarizeByService(records.map((record) => record.toJSON()));
  const totalCount = summaries.length;
  const totalPages = Math.ceil(totalCount / query.limit);
  if (query.page > Math.max(totalPages, 1)) {
    const error = new Error('Requested page is outside the result set');
    error.status = 400;
    throw error;
  }
  const pageCursors = Array.from({ length: totalPages }, (_, index) => ({
    page: index + 1,
    cursor: index === 0 ? null : encodeCursor({
      errorRate: summaries[index * query.limit - 1].errorRate,
      service: summaries[index * query.limit - 1].service
    })
  }));
  const expectedCursor = pageCursors[query.page - 1]?.cursor ?? null;
  if ((query.page === 1 && query.cursor) || (query.page > 1 && query.cursor !== expectedCursor)) {
    const error = new Error('Pagination cursor does not match the requested page');
    error.status = 400;
    throw error;
  }
  const { data, hasNextPage, last } = paginateServiceSummaries(summaries, cursor, query.limit);
  return {
    data,
    pageInfo: {
      page: query.page,
      limit: query.limit,
      totalCount,
      totalPages,
      hasNextPage,
      nextCursor: hasNextPage && last ? encodeCursor({ errorRate: last.errorRate, service: last.service }) : null,
      pageCursors
    }
  };
}
