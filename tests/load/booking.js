import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

http.setResponseCallback(http.expectedStatuses(200, 201, 409));

const apiBaseUrl = __ENV.API_BASE_URL || 'http://localhost:5000/api';
const email = __ENV.LOAD_USER_EMAIL;
const password = __ENV.LOAD_USER_PASSWORD;
const eventId = __ENV.LOAD_EVENT_ID;
const acceptedReservations = new Counter('slotrush_reservations_accepted');
const unavailableReservations = new Counter('slotrush_reservations_unavailable');

export const options = {
  vus: Number(__ENV.VUS || 10),
  duration: __ENV.DURATION || '30s',
  thresholds: { checks: ['rate>0.95'] },
};

let authenticated = false;

export default function () {
  if (!email || !password || !eventId) {
    throw new Error('Set LOAD_USER_EMAIL, LOAD_USER_PASSWORD, and LOAD_EVENT_ID');
  }

  if (!authenticated) {
    const login = http.post(`${apiBaseUrl}/auth/login`, JSON.stringify({ email, password }), {
      headers: { 'Content-Type': 'application/json' },
    });
    if (!check(login, { 'login succeeds': (response) => response.status === 200 })) {
      sleep(1);
      return;
    }
    authenticated = true;
  }

  const idempotencyKey = `k6-${__VU}-${__ITER}-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const response = http.post(`${apiBaseUrl}/bookings`, JSON.stringify({ eventId, quantity: 1 }), {
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
  });

  const expectedResult = check(response, {
    'reservation accepted or inventory unavailable': (result) =>
      result.status === 201 || result.status === 409,
  });
  if (response.status === 201) acceptedReservations.add(1);
  if (response.status === 409) unavailableReservations.add(1);
  if (!expectedResult) console.error(`Unexpected reservation response: ${response.status}`);
  sleep(0.1);
}
