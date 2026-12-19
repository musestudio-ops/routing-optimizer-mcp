'use strict';
/**
 * Routing Optimizer — MCP server (Streamable HTTP JSON-RPC, zero deps).
 * AI-built disclosure: developed with AI assistance by Muse Studio,
 * tested on synthetic + benchmark-style CVRP instances.
 * Run: node server.js   (PORT env, default 8080)
 */
const http = require('http');
const { optimizeRoutes, verifyRoutes } = require('./solver');

const TOOLS = [
  {
    name: 'optimize_routes',
    description: 'Solve a capacitated vehicle routing problem (CVRP). coords[0] is the depot; demand[0] should be 0. Returns capacity-feasible routes, total length, savings-baseline comparison, and a verification flag. Solver: Clarke-Wright savings + 2-opt / relocate / swap local search within the time budget. Distances: Euclidean, rounded to 2 decimals per leg.',
    inputSchema: {
      type: 'object',
      properties: {
        coords: { type: 'array', items: { type: 'array', items: { type: 'number' } } },
        demand: { type: 'array', items: { type: 'number' } },
        capacity: { type: 'number' },
        time_budget_seconds: { type: 'number', description: 'Default 8, max 55' },
      },
      required: ['coords', 'demand', 'capacity'],
    },
  },
  {
    name: 'verify_routes',
    description: 'Verify a CVRP solution: exactly-once coverage, capacity feasibility, and recomputed total length.',
    inputSchema: {
      type: 'object',
      properties: {
        coords: { type: 'array', items: { type: 'array', items: { type: 'number' } } },
        demand: { type: 'array', items: { type: 'number' } },
        capacity: { type: 'number' },
        routes: { type: 'array', items: { type: 'array', items: { type: 'integer' } } },
      },
      required: ['coords', 'demand', 'capacity', 'routes'],
    },
  },
];

function handle(req) {
  const { method, id } = req;
  if (method === 'initialize') {
    return { jsonrpc: '2.0', id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'routing-optimizer', version: '1.0.0' } } };
  }
  if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  if (method === 'tools/call') {
    const { name, arguments: args = {} } = req.params;
    try {
      let result;
      if (name === 'optimize_routes') result = optimizeRoutes(args.coords, args.demand, args.capacity, args.time_budget_seconds);
      else if (name === 'verify_routes') result = verifyRoutes(args.coords, args.demand, args.capacity, args.routes);
      else return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown tool ${name}` } };
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], structuredContent: result } };
    } catch (e) {
      return { jsonrpc: '2.0', id, error: { code: -32603, message: String(e && e.message || e) } };
    }
  }
  if (id === undefined || id === null) return null;
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
}

const port = Number(process.env.PORT || 8080);
http.createServer((req, res) => {
  if (req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'ok', server: 'routing-optimizer', version: '1.0.0' }));
  }
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    let out;
    try { out = handle(JSON.parse(body || '{}')); }
    catch (e) { out = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }; }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out || { jsonrpc: '2.0', result: {} }));
  });
}).listen(port, () => console.log(`routing-optimizer MCP listening on :${port}`));
