'use strict';
/**
 * CVRP solver: Clarke-Wright savings construction, then local-search
 * improvement (intra-route 2-opt, inter-route relocate + swap) until the
 * time budget expires. Distances are Euclidean, rounded to 2 decimals
 * per leg (matching common benchmark conventions).
 */
function dist(a, b) {
  const dx = a[0] - b[0], dy = a[1] - b[1];
  return Math.round(Math.hypot(dx, dy) * 100) / 100;
}
function routeLength(coords, route) {
  let len = 0, prev = 0;
  for (const c of route) { len += dist(coords[prev], coords[c]); prev = c; }
  len += dist(coords[prev], coords[0]);
  return Math.round(len * 100) / 100;
}
function routeLoad(demand, route) { return route.reduce((s, c) => s + demand[c], 0); }

function savingsRoutes(coords, demand, capacity) {
  const n = coords.length - 1;
  const savings = [];
  for (let i = 1; i <= n; i++) for (let j = i + 1; j <= n; j++) {
    savings.push([dist(coords[i], coords[0]) + dist(coords[0], coords[j]) - dist(coords[i], coords[j]), i, j]);
  }
  savings.sort((a, b) => b[0] - a[0]);
  let routes = [];
  for (let i = 1; i <= n; i++) routes.push([i]);
  const findRoute = (c) => routes.findIndex(r => r.includes(c));
  for (const [, i, j] of savings) {
    const ri = findRoute(i), rj = findRoute(j);
    if (ri === rj || ri < 0 || rj < 0) continue;
    const R = routes[ri], S = routes[rj];
    if (routeLoad(demand, R) + routeLoad(demand, S) > capacity) continue;
    const iAtEnd = R[R.length - 1] === i, iAtStart = R[0] === i;
    const jAtEnd = S[S.length - 1] === j, jAtStart = S[0] === j;
    if (!((iAtEnd || iAtStart) && (jAtEnd || jAtStart))) continue;
    let merged = null;
    if (iAtEnd && jAtStart) merged = [...R, ...S];
    else if (iAtStart && jAtEnd) merged = [...S, ...R];
    else if (iAtEnd && jAtEnd) merged = [...R, ...[...S].reverse()];
    else if (iAtStart && jAtStart) merged = [...[...R].reverse(), ...S];
    if (!merged) continue;
    routes = routes.filter((_, k) => k !== ri && k !== rj);
    routes.push(merged);
  }
  return routes;
}

function twoOpt(coords, route) {
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < route.length - 1; i++) {
      for (let j = i + 1; j < route.length; j++) {
        const cand = [...route.slice(0, i), ...route.slice(i, j + 1).reverse(), ...route.slice(j + 1)];
        if (routeLength(coords, cand) < routeLength(coords, route) - 1e-9) { route = cand; improved = true; }
      }
    }
  }
  return route;
}

function improve(coords, demand, capacity, routes, deadline) {
  routes = routes.map(r => twoOpt(coords, r));
  const total = () => routes.reduce((s, r) => s + routeLength(coords, r), 0);
  let best = total();
  let progress = true;
  while (progress && Date.now() < deadline) {
    progress = false;
    // relocate one customer to another route
    outer:
    for (let a = 0; a < routes.length; a++) {
      for (let b = 0; b < routes.length; b++) {
        if (a === b) continue;
        for (let idx = 0; idx < routes[a].length; idx++) {
          const cust = routes[a][idx];
          if (routeLoad(demand, routes[b]) + demand[cust] > capacity) continue;
          const newA = routes[a].filter((_, k) => k !== idx);
          for (let pos = 0; pos <= routes[b].length; pos++) {
            const newB = [...routes[b].slice(0, pos), cust, ...routes[b].slice(pos)];
            const delta = (newA.length ? routeLength(coords, newA) : 0) + routeLength(coords, newB)
                        - routeLength(coords, routes[a]) - routeLength(coords, routes[b]);
            if (delta < -1e-9) {
              routes[a] = newA.length ? twoOpt(coords, newA) : newA;
              routes[b] = twoOpt(coords, newB);
              routes = routes.filter(r => r.length);
              progress = true; best = total();
              break outer;
            }
          }
        }
      }
    }
    if (progress) continue;
    // swap one customer between two routes
    outer2:
    for (let a = 0; a < routes.length; a++) {
      for (let b = a + 1; b < routes.length; b++) {
        for (let i = 0; i < routes[a].length; i++) {
          for (let j = 0; j < routes[b].length; j++) {
            const ca = routes[a][i], cb = routes[b][j];
            if (routeLoad(demand, routes[a]) - demand[ca] + demand[cb] > capacity) continue;
            if (routeLoad(demand, routes[b]) - demand[cb] + demand[ca] > capacity) continue;
            const newA = [...routes[a]]; newA[i] = cb;
            const newB = [...routes[b]]; newB[j] = ca;
            const delta = routeLength(coords, newA) + routeLength(coords, newB)
                        - routeLength(coords, routes[a]) - routeLength(coords, routes[b]);
            if (delta < -1e-9) {
              routes[a] = twoOpt(coords, newA); routes[b] = twoOpt(coords, newB);
              progress = true; best = total();
              break outer2;
            }
          }
        }
      }
    }
  }
  return { routes, total_length: Math.round(best * 100) / 100 };
}

function verifyRoutes(coords, demand, capacity, routes) {
  const errors = [];
  const seen = new Map();
  let total = 0;
  routes.forEach((r, ri) => {
    const load = routeLoad(demand, r);
    if (load > capacity) errors.push(`Route ${ri} load ${load} exceeds capacity ${capacity}`);
    for (const c of r) {
      if (c < 1 || c >= coords.length) errors.push(`Route ${ri} has invalid customer ${c}`);
      seen.set(c, (seen.get(c) || 0) + 1);
    }
    total += routeLength(coords, r);
  });
  for (let c = 1; c < coords.length; c++) {
    if (!seen.has(c)) errors.push(`Customer ${c} not served`);
    else if (seen.get(c) > 1) errors.push(`Customer ${c} served ${seen.get(c)} times`);
  }
  return { valid: errors.length === 0, total_length: Math.round(total * 100) / 100, errors };
}

function optimizeRoutes(coords, demand, capacity, timeBudgetSeconds = 8) {
  const budget = Math.min(Math.max(timeBudgetSeconds || 8, 1), 55);
  const deadline = Date.now() + budget * 1000;
  const baseline = savingsRoutes(coords, demand, capacity);
  const baselineLength = baseline.reduce((s, r) => s + routeLength(coords, r), 0);
  const { routes, total_length } = improve(coords, demand, capacity, baseline, deadline);
  const check = verifyRoutes(coords, demand, capacity, routes);
  return {
    routes, total_length, route_count: routes.length,
    savings_baseline_length: Math.round(baselineLength * 100) / 100,
    improvement_percent: baselineLength ? Math.round((1 - total_length / baselineLength) * 10000) / 100 : 0,
    verified: check.valid, verification_errors: check.errors,
  };
}

module.exports = { optimizeRoutes, verifyRoutes, routeLength };
