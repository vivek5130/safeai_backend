import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanUsageRows } from '../src/services/dataCleaning.js';

test('normalizes services, preserves missing latency, rejects negative counts, and removes exact duplicates', () => {
  const source = [
    { date: '2026-10-01', service: 'Payments-API', region: 'ap-south-1', requests: 10, errors: 1, p95_ms: null, cost_usd: 1.25 },
    { date: '2026-10-01', service: 'payments-api', region: 'ap-south-1', requests: 10, errors: 1, p95_ms: null, cost_usd: 1.25 },
    { date: '2026-10-01', service: 'search', region: 'ap-south-1', requests: -1, errors: 0, p95_ms: 20, cost_usd: 1 }
  ];
  const result = cleanUsageRows(source);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].serviceName, 'payments-api');
  assert.equal(result.rows[0].p95Ms, null);
  assert.equal(result.rejected.length, 1);
});

test('turns invalid negative cost into unknown instead of affecting spend totals', () => {
  const { rows } = cleanUsageRows([{ date: '2026-10-01', service: 'search', region: 'ap-south-1', requests: 2, errors: 0, p95_ms: 1, cost_usd: -5 }]);
  assert.equal(rows[0].costUsd, null);
});

test('rejects impossible calendar dates and unsafe integer counters', () => {
  const { rows, rejected } = cleanUsageRows([
    { date: '2026-02-30', service: 'search', region: 'x', requests: 1, errors: 0, p95_ms: 1, cost_usd: 1 },
    { date: '2026-10-01', service: 'search', region: 'x', requests: Number.MAX_SAFE_INTEGER + 1, errors: 0, p95_ms: 1, cost_usd: 1 }
  ]);
  assert.equal(rows.length, 0);
  assert.equal(rejected.length, 2);
});
