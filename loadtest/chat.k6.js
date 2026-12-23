// Load test (k6): chat under growing load. Run (no install, k6 in Docker):
//   docker run --rm --network host -e DEMO_PASSWORD -v "$PWD/loadtest:/s" \
//     grafana/k6 run /s/chat.k6.js
// API_URL defaults to http://localhost:8000. Results and "what broke
// first" are written up in docs/SCALING.md.
//
// Each virtual user signs in as one of the three demo users (the API
// limits requests per signed-in session, RATE_LIMIT_PER_MINUTE), starts a
// conversation and asks one question from the test set, then waits 1 s.
// A 429 (rate limited) is counted on its own, not as an error.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

const API = __ENV.API_URL || 'http://localhost:8000';
const USERS = ['analyst@org01.test', 'admin@org01.test', 'admin@org02.test'];
const QUESTIONS = [
  'By when must monthly ESG data be entered?', // search + model
  'What is the difference between Scope 1 and Scope 2 emissions?',
  'How many tCO2e is 50,000 kWh of grid electricity in India in 2025?',
  'What is the India grid electricity factor for 2025 in our factor table?',
];
const rateLimited = new Counter('rate_limited');

export const options = {
  scenarios: {
    chat: {
      executor: 'ramping-vus',
      stages: [
        { duration: '30s', target: 2 },
        { duration: '1m', target: 5 },
        { duration: '1m', target: 10 },
        { duration: '20s', target: 0 },
      ],
    },
  },
  thresholds: {
    'http_req_failed{name:ask}': ['rate<0.01'],
    'http_req_duration{name:ask}': ['p(95)<10000'],
  },
};

export function setup() {
  const tokens = USERS.map((email) => {
    const r = http.post(
      `${API}/api/auth/login`,
      JSON.stringify({ email, password: __ENV.DEMO_PASSWORD }),
      { headers: { 'Content-Type': 'application/json' } },
    );
    if (r.status !== 200) throw new Error(`login ${email}: ${r.status}`);
    return r.json('accessToken');
  });
  return { tokens };
}

export default function ({ tokens }) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${tokens[__VU % tokens.length]}`,
  };
  const conv = http.post(`${API}/api/conversations`, '{}', {
    headers,
    tags: { name: 'new-conversation' },
  });
  if (conv.status === 429) {
    rateLimited.add(1);
    sleep(1);
    return;
  }
  const id = conv.json('conversationId');
  const q = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
  const res = http.post(
    `${API}/api/conversations/${id}/messages`,
    JSON.stringify({ question: q }),
    {
      headers,
      tags: { name: 'ask' },
      responseCallback: http.expectedStatuses(200, 429),
    },
  );
  if (res.status === 429) rateLimited.add(1);
  check(res, {
    'status 200 or 429': (r) => r.status === 200 || r.status === 429,
    'answer has a status': (r) => r.status !== 200 || !!r.json('status'),
  });
  sleep(1);
}
