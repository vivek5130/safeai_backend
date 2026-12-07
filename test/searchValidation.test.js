import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboardQuerySchema, searchSchema, serviceSummaryQuerySchema } from '../src/validators/search.js';

test('accepts bounded search with an allowlisted service join', () => {
  const result = searchSchema.safeParse({ entity: 'usage', filters: [{ field: 'requests', operator: 'gte', value: 10 }], joins: [{ entity: 'service', type: 'inner' }] });
  assert.equal(result.success, true);
});

test('rejects arbitrary entities, fields, SQL-like joins, and inverted dates', () => {
  assert.equal(searchSchema.safeParse({ entity: 'usage; DROP TABLE usage_records' }).success, false);
  assert.equal(searchSchema.safeParse({ entity: 'usage', filters: [{ field: 'id', operator: 'eq', value: 1 }] }).success, false);
  assert.equal(searchSchema.safeParse({ entity: 'usage', joins: [{ entity: 'anything', type: 'inner' }] }).success, false);
  assert.equal(searchSchema.safeParse({ entity: 'usage', filters: [{ field: 'requests', operator: 'contains', value: '100' }] }).success, false);
  assert.equal(searchSchema.safeParse({ entity: 'service', filters: [{ field: 'requests', operator: 'gte', value: 100 }] }).success, false);
  assert.equal(dashboardQuerySchema.safeParse({ dateFrom: '2026-10-20', dateTo: '2026-10-01' }).success, false);
});

test('rejects a date that matches the format but is not a calendar date', () => {
  assert.equal(dashboardQuerySchema.safeParse({ dateFrom: '2026-02-30' }).success, false);
});

test('accepts cursor pagination and rejects legacy offsets or malformed cursors', () => {
  assert.equal(searchSchema.safeParse({ entity: 'usage', limit: 25, cursor: 'eyJvayI6MX0' }).success, true);
  assert.equal(searchSchema.safeParse({ entity: 'usage', offset: 25 }).success, false);
  assert.equal(searchSchema.safeParse({ entity: 'usage', cursor: 'contains spaces' }).success, false);
});

test('validates backend service-summary filters and cursor-backed numbered pages', () => {
  assert.equal(serviceSummaryQuerySchema.safeParse({ service: 'search', dateFrom: '2026-10-01', dateTo: '2026-10-10', search: 'pay', limit: 5 }).success, true);
  assert.equal(serviceSummaryQuerySchema.safeParse({ page: 2, cursor: 'eyJvayI6MX0', limit: 10 }).success, true);
  assert.equal(serviceSummaryQuerySchema.safeParse({ page: 2, limit: 10 }).success, false);
  assert.equal(serviceSummaryQuerySchema.safeParse({ page: 0 }).success, false);
  assert.equal(serviceSummaryQuerySchema.safeParse({ page: 1.5 }).success, false);
  assert.equal(serviceSummaryQuerySchema.safeParse({ dateFrom: '2026-10-20', dateTo: '2026-10-01' }).success, false);
  assert.equal(serviceSummaryQuerySchema.safeParse({ cursor: 'cursor with spaces' }).success, false);
});
