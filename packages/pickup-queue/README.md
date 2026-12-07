# Pickup Queue

A dependency-free Node.js module for a community kitchen, mutual-aid group or meal
marketplace that takes portion reservations for one pickup slot. It plans which
requests fit in a fixed stock without splitting a household's order or moving a
smaller request ahead of someone already waiting.

## Try it locally

Use Node.js 22 or later. No installation, platform account or database is required.

```sh
cd packages/pickup-queue
npm test
npm run example
```

## Use the planner

```js
import { planPickup } from './packages/pickup-queue/index.js';

const plan = planPickup({
  capacity: 8,
  confirmed: [{ id: 'existing-booking', portions: 3 }],
  pending: [
    { id: 'household-a', portions: 4 },
    { id: 'household-b', portions: 2 },
    { id: 'household-c', portions: 1 }
  ]
});
```

This confirms household A, leaves one portion unallocated, and waitlists B and C.
B has insufficient capacity; C waits because B was ahead of it. Strict FIFO is
deliberate: it favors arrival order over filling every last portion.

Supply pending requests in server-recorded arrival order with a stable tie-breaker.
Include previously confirmed orders in `confirmed`, not in `pending`. IDs
must be unique within a slot, and portions must be positive whole numbers. The
result separates existing and newly confirmed orders so callers can persist only
new decisions.

This is a pure planner; to avoid double-booking, load the current stock and
requests and commit assignments within an atomic transaction or use optimistic
locking and retry on conflicts. The module does not store orders, implement
cancellations, handle payment, or send notifications.

This prototype is install-free and not published on npm. MIT applies to the new
files in this package, not automatically to the rest of the repository.
