import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { decodeCursor, encodeCursor } from '../src/services/cursor.js';
import { paginateServiceSummaries, summarizeByService } from '../src/services/serviceSummaryService.js';

const summaryCursorSchema = z.object({ errorRate: z.number(), service: z.string() }).strict();

test('cursor tokens round-trip and reject tampered payloads', () => {
  const cursor = { errorRate: 0.012, service: 'search' };
  assert.deepEqual(decodeCursor(encodeCursor(cursor), summaryCursorSchema), cursor);
  assert.throws(() => decodeCursor('not-json', summaryCursorSchema), { status: 400, message: 'Invalid pagination cursor' });
});

test('service summaries sort by error rate and cursor pages do not repeat rows', () => {
  const summaries = summarizeByService([
    { serviceName: 'auth-api', requests: 100, errors: 2, costUsd: '10.00', p95Ms: 50 },
    { serviceName: 'search', requests: 100, errors: 5, costUsd: '20.00', p95Ms: 100 },
    { serviceName: 'ledger', requests: 100, errors: 2, costUsd: '12.00', p95Ms: null }
  ]);
  assert.deepEqual(summaries.map((item) => item.service), ['search', 'auth-api', 'ledger']);
  const first = paginateServiceSummaries(summaries, undefined, 2);
  const nextCursor = { errorRate: first.last.errorRate, service: first.last.service };
  const second = paginateServiceSummaries(summaries, nextCursor, 2);
  assert.equal(first.hasNextPage, true);
  assert.equal(second.hasNextPage, false);
  assert.deepEqual([...first.data, ...second.data].map((item) => item.service), ['search', 'auth-api', 'ledger']);
});
