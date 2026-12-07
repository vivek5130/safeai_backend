import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';

test('allows browser requests from any origin', async () => {
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
      headers: { Origin: 'https://example.test' }
    });
    assert.equal(response.headers.get('access-control-allow-origin'), '*');
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
