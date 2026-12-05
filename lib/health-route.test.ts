import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GET } from '../app/api/health/route.ts';

void test('health route exposes only stable public service metadata', async () => {
  const response = await GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.deepEqual(await response.json(), {
    status: 'ok',
    service: 'inklab',
    schemaVersion: 2,
    gameData: {
      parameterVersion: '12.0.0',
      compatibleClientVersion: '12.0.1',
      updatedAt: '2026-11-22',
    },
  });

  const previewCheck = readFileSync(
    'scripts/check-production-preview.mjs',
    'utf8',
  );
  assert.match(
    previewCheck,
    /MUTATION_METHODS = \['POST', 'PUT', 'PATCH', 'DELETE'\]/,
  );
  assert.match(previewCheck, /READ_ONLY_PROBE_TIMEOUT_MS = 10_000/);
  assert.match(previewCheck, /fetchReadOnlyBoundary\(apiPath, method\)/);
  assert.match(previewCheck, /fetchReadOnlyBoundary\(apiPath, 'OPTIONS'\)/);
  assert.match(previewCheck, /access-control-allow-origin/);
});
