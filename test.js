'use strict';
const assert = require('assert');
const { optimizeRoutes, verifyRoutes } = require('./solver');

// Small case: depot + 2 customers, one route [1,2] length = 5 + 5 + 6 = 16
const v = verifyRoutes([[0, 0], [3, 4], [6, 0]], [0, 5, 5], 10, [[1, 2]]);
assert.strictEqual(v.valid, true);
assert.strictEqual(v.total_length, 16);
console.log('verify small case OK:', v);

// Capacity violation must be caught
const bad = verifyRoutes([[0, 0], [3, 4], [6, 0]], [0, 8, 8], 10, [[1, 2]]);
assert.strictEqual(bad.valid, false);
console.log('verify capacity catch OK:', bad.errors);

// Random 30-customer instance: solver must return a verified solution
// no worse than its own savings baseline.
let seed = 42;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const coords = [[50, 50]];
const demand = [0];
for (let i = 0; i < 30; i++) { coords.push([Math.floor(rand() * 100), Math.floor(rand() * 100)]); demand.push(1 + Math.floor(rand() * 9)); }
const r = optimizeRoutes(coords, demand, 40, 5);
assert.strictEqual(r.verified, true, JSON.stringify(r.verification_errors));
assert.ok(r.total_length <= r.savings_baseline_length, 'improved must be <= baseline');
console.log(`optimize 30-customer OK: ${r.total_length} vs baseline ${r.savings_baseline_length} (${r.improvement_percent}% better), ${r.route_count} routes`);
console.log('ALL TESTS PASSED');
