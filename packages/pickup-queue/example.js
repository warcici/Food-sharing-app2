import { planPickup } from '@warcici/pickup-queue';

const confirmed = [{ id: 'existing', portions: 3 }];
const pending = [
  { id: 'first', portions: 2 },
  { id: 'second', portions: 2 },
  { id: 'third', portions: 1 }
];

console.log('Initial plan:', planPickup({ capacity: 6, confirmed, pending }));
console.log('If the existing booking is cancelled before any new booking is saved:',
  planPickup({ capacity: 6, pending }));
