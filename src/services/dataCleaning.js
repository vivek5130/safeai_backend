const normalizeService = (name) => name.trim().toLowerCase();

export function cleanUsageRows(input) {
  if (!Array.isArray(input)) throw new TypeError('Dataset must be an array');
  const unique = new Map();
  const rejected = [];
  for (const [index, row] of input.entries()) {
    if (!row || typeof row !== 'object' || typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
      rejected.push({ index, reason: 'invalid record or date' }); continue;
    }
    const date = new Date(`${row.date}T00:00:00.000Z`);
    if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== row.date) { rejected.push({ index, reason: 'invalid calendar date' }); continue; }
    const serviceName = typeof row.service === 'string' ? normalizeService(row.service) : '';
    const region = typeof row.region === 'string' ? row.region.trim() : '';
    const requests = row.requests;
    const errors = row.errors;
    if (!serviceName || !region || !Number.isSafeInteger(requests) || requests < 0 || !Number.isSafeInteger(errors) || errors < 0 || errors > requests) {
      rejected.push({ index, reason: 'invalid service, region, request, or error count' }); continue;
    }
    const p95Ms = row.p95_ms == null ? null : Number.isFinite(row.p95_ms) && row.p95_ms >= 0 ? row.p95_ms : null;
    const costUsd = row.cost_usd == null ? null : Number.isFinite(row.cost_usd) && row.cost_usd >= 0 ? Math.round(row.cost_usd * 100) / 100 : null;
    const record = { date: row.date, serviceName, region, requests, errors, p95Ms, costUsd };
    const key = `${row.date}|${serviceName}|${region}`;
    const prior = unique.get(key);
    if (!prior) { unique.set(key, { ...record, _fingerprint: JSON.stringify(record), _latencyWeight: p95Ms == null ? 0 : requests }); continue; }
    if (prior._fingerprint === JSON.stringify(record)) continue;
    const totalRequests = prior.requests + requests;
    const weightedLatency = prior._latencyWeight + (p95Ms == null ? 0 : requests);
    prior.p95Ms = weightedLatency ? ((prior.p95Ms * prior._latencyWeight + (p95Ms ?? 0) * requests) / weightedLatency) : null;
    prior._latencyWeight = weightedLatency;
    prior.requests = totalRequests;
    prior.errors += errors;
    prior.costUsd = prior.costUsd == null || costUsd == null ? null : Math.round((prior.costUsd + costUsd) * 100) / 100;
    prior._fingerprint = null;
  }
  return { rows: [...unique.values()].map(({ _fingerprint, _latencyWeight, ...row }) => row), rejected };
}
