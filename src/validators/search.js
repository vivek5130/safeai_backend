import { z } from 'zod';

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}, 'Expected a real calendar date in YYYY-MM-DD format');

const fieldNames = ['date', 'service', 'region', 'requests', 'errors', 'p95_ms', 'cost_usd'];
const conditionSchema = z.object({
  field: z.enum(fieldNames),
  operator: z.enum(['eq', 'gte', 'lte', 'gt', 'lt', 'contains']),
  value: z.union([z.string().min(1).max(120), z.number().finite()])
}).strict().superRefine((condition, ctx) => {
  const textual = ['date', 'service', 'region'].includes(condition.field);
  if (textual && typeof condition.value !== 'string') ctx.addIssue({ code: 'custom', message: 'This field requires a string value' });
  if (!textual && typeof condition.value !== 'number') ctx.addIssue({ code: 'custom', message: 'This field requires a numeric value' });
  if (condition.field === 'date' && typeof condition.value === 'string' && !dateString.safeParse(condition.value).success) ctx.addIssue({ code: 'custom', message: 'Invalid date value' });
  if (condition.operator === 'contains' && !['service', 'region'].includes(condition.field)) ctx.addIssue({ code: 'custom', message: 'contains is only supported for service and region' });
  if (condition.field === 'service' && condition.operator === 'contains' && typeof condition.value === 'string' && condition.value.length > 80) ctx.addIssue({ code: 'custom', message: 'Service search is too long' });
});

const joinSchema = z.object({ entity: z.literal('service'), type: z.enum(['inner', 'left']).default('inner') }).strict();

export const searchSchema = z.object({
  entity: z.enum(['usage', 'service']),
  filters: z.array(conditionSchema).max(20).default([]),
  joins: z.array(joinSchema).max(1).default([]),
  dateFrom: dateString.optional(),
  dateTo: dateString.optional(),
  service: z.string().trim().min(1).max(80).optional(),
  search: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  cursor: z.string().min(1).max(256).regex(/^[A-Za-z0-9_-]+$/).optional()
}).strict().superRefine((query, ctx) => {
  if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo) ctx.addIssue({ code: 'custom', path: ['dateTo'], message: 'dateTo must be on or after dateFrom' });
  if (query.entity === 'service' && query.joins.length) ctx.addIssue({ code: 'custom', path: ['joins'], message: 'Service records cannot join another entity' });
  if (query.entity === 'service' && (query.dateFrom || query.dateTo || query.service || query.search)) ctx.addIssue({ code: 'custom', message: 'Service searches use filters on service or region only' });
  if (query.entity === 'service' && query.filters.some((filter) => !['service', 'region'].includes(filter.field))) ctx.addIssue({ code: 'custom', path: ['filters'], message: 'Service filters must use service or region' });
});

export const serviceSummaryQuerySchema = z.object({
  dateFrom: dateString.optional(),
  dateTo: dateString.optional(),
  service: z.string().trim().min(1).max(80).optional(),
  search: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(5),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  cursor: z.string().min(1).max(256).regex(/^[A-Za-z0-9_-]+$/).optional()
}).strict().superRefine((query, ctx) => {
  if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo) ctx.addIssue({ code: 'custom', path: ['dateTo'], message: 'dateTo must be on or after dateFrom' });
  if (query.page > 1 && !query.cursor) ctx.addIssue({ code: 'custom', path: ['cursor'], message: 'A cursor is required for pages after the first' });
});

export const dashboardQuerySchema = z.object({
  dateFrom: dateString.optional(),
  dateTo: dateString.optional(),
  service: z.string().trim().min(1).max(80).optional()
}).strict().superRefine((query, ctx) => {
  if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo) ctx.addIssue({ code: 'custom', path: ['dateTo'], message: 'dateTo must be on or after dateFrom' });
});
