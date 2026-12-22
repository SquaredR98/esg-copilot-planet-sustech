// Load test (k6).  k6 run loadtest/chat.k6.js   (API_URL defaults to http://localhost:8000)
// Record the results and "what broke first" in docs/SCALING.md.
import http from 'k6/http';
import { check, sleep } from 'k6';

const API = __ENV.API_URL || 'http://localhost:8000';
const QUESTIONS = [
  'What is the difference between Scope 1 and Scope 2?',
  'What does BRSR Core require for energy intensity?',
  'What is our policy for choosing a grid emission factor?',
  'How many tCO2e is 50,000 kWh in India?',
];

export const options = {
  scenarios: {
    chat: {
      executor: 'ramping-vus',
      stages: [
        { duration: '30s', target: 5 },
        { duration: '1m', target: 20 },
        { duration: '30s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{name:ask}': ['p(95)<10000'],
  },
};

export function setup() {
  const r = http.post(
    `${API}/api/auth/dev-login`,
    JSON.stringify({ email: 'analyst@org01.test' }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  return { token: r.json('accessToken') };
}

export default function ({ token }) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
  const conv = http.post(`${API}/api/conversations`, '{}', {
    headers,
    tags: { name: 'new-conversation' },
  });
  const id = conv.json('conversationId');
  const q = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
  const res = http.post(
    `${API}/api/conversations/${id}/messages`,
    JSON.stringify({ question: q }),
    { headers, tags: { name: 'ask' } },
  );
  check(res, {
    'status 200': (r) => r.status === 200,
    'has status field': (r) => !!r.json('status'),
  });
  sleep(1);
}
