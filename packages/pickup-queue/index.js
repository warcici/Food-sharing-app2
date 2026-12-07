/**
 * Plan allocations for one pickup slot. Existing confirmations take priority.
 * Pending requests must be provided in trusted arrival order, oldest first.
 * This is a pure planner, not a reservation store or a concurrency control.
 */
export function planPickup({ capacity, confirmed = [], pending = [] }) {
  if (!Number.isSafeInteger(capacity) || capacity < 0) {
    throw new RangeError('capacity must be a non-negative safe integer');
  }
  if (!Array.isArray(confirmed) || !Array.isArray(pending)) {
    throw new TypeError('confirmed and pending must be arrays');
  }
  const ids = new Set();
  function normalize(request) {
    const { id, portions } = request ?? {};
    if (typeof id !== 'string' || id.length === 0 || id !== id.trim()) {
      throw new TypeError('request id must be a non-empty, trimmed string');
    }
    if (ids.has(id)) throw new TypeError('duplicate reservation id');
    ids.add(id);
    if (!Number.isSafeInteger(portions) || portions < 1) {
      throw new RangeError('portions must be a positive safe integer');
    }
    return { id, portions };
  }

  const existing = Array.from(confirmed, normalize);
  const queue = Array.from(pending, normalize);
  let remaining = capacity;
  for (const { portions } of existing) {
    if (portions > remaining) throw new RangeError('confirmed portions exceed capacity');
    remaining -= portions;
  }
  const newlyConfirmed = [];
  const waitlisted = [];
  for (const request of queue) {
    if (waitlisted.length > 0) {
      waitlisted.push({ ...request, reason: 'earlier-request-waiting' });
    } else if (request.portions > remaining) {
      waitlisted.push({ ...request, reason: 'insufficient-capacity' });
    } else {
      remaining -= request.portions;
      newlyConfirmed.push(request);
    }
  }

  return { confirmed: existing, newlyConfirmed, waitlisted, remaining };
}
