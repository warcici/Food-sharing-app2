import assert from 'node:assert/strict';
import test from 'node:test';
import { planPickup } from '@warcici/pickup-queue';

const request = (id, portions) => ({ id, portions });
test('preserves existing confirmations and fills exact capacity', () => {
  const confirmed = [request('old', 2)];
  const pending = [request('new', 3), request('later', 1)];
  assert.deepEqual(planPickup({ capacity: 5, confirmed, pending }), {
    confirmed,
    newlyConfirmed: [pending[0]],
    waitlisted: [{ ...pending[1], reason: 'insufficient-capacity' }],
    remaining: 0
  });
});

test('strict FIFO holds space rather than skipping a larger earlier request', () => {
  const pending = [request('oldest', 3), request('smaller', 1)];
  const result = planPickup({ capacity: 2, pending });
  assert.equal(result.remaining, 2);
  assert.deepEqual(result.newlyConfirmed, []);
  assert.deepEqual(result.waitlisted.map(({ reason }) => reason),
    ['insufficient-capacity', 'earlier-request-waiting']);
});

test('after cancellation, pending requests fill the available space in order', () => {
  const pending = [request('a', 2), request('b', 1)];
  assert.equal(planPickup({ capacity: 3, confirmed: [request('old', 2)], pending })
    .waitlisted.length, 2);
  assert.deepEqual(planPickup({ capacity: 3, pending }).newlyConfirmed, pending);
});

test('accepts zero capacity and an empty queue', () => {
  assert.deepEqual(planPickup({ capacity: 0 }),
    { confirmed: [], newlyConfirmed: [], waitlisted: [], remaining: 0 });
});

test('does not silently shrink already confirmed bookings', () => {
  assert.throws(() => planPickup({ capacity: 2, confirmed: [request('old', 3)] }),
    /confirmed portions exceed capacity/);
});

test('rejects duplicate IDs across both collections or within the waitlist', () => {
  const duplicate = request('same', 1);
  assert.throws(() => planPickup({
    capacity: 3, confirmed: [duplicate], pending: [duplicate]
  }), /duplicate reservation id/);
  assert.throws(() => planPickup({ capacity: 3, pending: [duplicate, duplicate] }),
    /duplicate reservation id/);
});

test('rejects malformed or unsafe portions and capacities', () => {
  for (const invalid of [-1, 0.5, '2', Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => planPickup({ capacity: invalid }), RangeError);
    assert.throws(() => planPickup({ capacity: 5, pending: [request('a', invalid)] }),
      RangeError);
  }
  assert.throws(() => planPickup({ capacity: 5, pending: [request('a', 0)] }), RangeError);
});

test('rejects malformed IDs, non-arrays, and sparse input', () => {
  for (const id of ['', ' ', ' padded', 0, undefined]) {
    assert.throws(() => planPickup({ capacity: 1, pending: [request(id, 1)] }), TypeError);
  }
  assert.throws(() => planPickup({ capacity: 1, confirmed: {} }), TypeError);
  assert.throws(() => planPickup({ capacity: 1, pending: Array(1) }), TypeError);
});

test('returns independent results without exposing unrelated request fields', () => {
  const input = Object.freeze({ ...request('a', 1), unrelated: 'never returned' });
  const result = planPickup({ capacity: 1, pending: Object.freeze([input]) });
  assert.deepEqual(result.newlyConfirmed, [request('a', 1)]);
  assert.notStrictEqual(result.newlyConfirmed[0], input);
});

test('never overbooks and keeps an accepted prefix for a range of queue sizes', () => {
  for (let capacity = 0; capacity < 16; capacity++) {
    for (let count = 0; count <= 12; count++) {
      const confirmed = capacity > 0 ? [request('existing', 1)] : [];
      const pending = Array.from({ length: count }, (_, n) =>
        request(String(n), 1 + ((n * 7 + count) % 4)));
      const plan = planPickup({ capacity, confirmed, pending });
      const used = [...plan.confirmed, ...plan.newlyConfirmed]
        .reduce((sum, item) => sum + item.portions, 0);
      assert.equal(used + plan.remaining, capacity);
      assert.ok(plan.remaining >= 0);
      assert.deepEqual(
        [...plan.newlyConfirmed, ...plan.waitlisted].map(({ id }) => id),
        pending.map(({ id }) => id));
    }
  }
});
