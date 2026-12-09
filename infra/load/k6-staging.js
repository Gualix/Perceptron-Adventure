/* global __ENV */
/**
 * Stage E26 — Authorized Staging Load Test Script (k6).
 *
 * Usage (ONLY against authorized staging environments, never production without explicit approval):
 *   TARGET_URL=http://172.235.132.149 k6 run infra/load/k6-staging.js
 *   TARGET_URL=http://172.235.132.149 PROFILE=ramp k6 run infra/load/k6-staging.js
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const TARGET_URL = __ENV.TARGET_URL;
if (!TARGET_URL) {
  throw new Error(
    'TARGET_URL is required (e.g. TARGET_URL=http://172.235.132.149). Never run against production without authorization.'
  );
}

const PROFILE = __ENV.PROFILE || 'smoke';

const PROFILES = {
  smoke: {
    stages: [
      { duration: '15s', target: 5 },
      { duration: '30s', target: 5 },
      { duration: '10s', target: 0 },
    ],
  },
  ramp: {
    stages: [
      { duration: '20s', target: 10 },
      { duration: '40s', target: 25 },
      { duration: '40s', target: 50 },
      { duration: '20s', target: 0 },
    ],
  },
};

export const options = {
  stages: (PROFILES[PROFILE] || PROFILES.smoke).stages,
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<300'],
  },
};

export default function () {
  const health = http.get(`${TARGET_URL}/api/health`);
  check(health, {
    'api/health status 200': (r) => r.status === 200,
    'api/health has nosniff': (r) => r.headers['X-Content-Type-Options'] === 'nosniff',
  });

  const meta = http.get(`${TARGET_URL}/api/v1/meta`);
  check(meta, {
    'api/v1/meta status 200': (r) => r.status === 200,
  });

  const home = http.get(`${TARGET_URL}/`);
  check(home, {
    'web / status 200': (r) => r.status === 200,
    'web / has CSP': (r) => Boolean(r.headers['Content-Security-Policy']),
  });

  sleep(0.5);
}
