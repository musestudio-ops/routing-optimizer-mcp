# Routing Optimizer (CVRP) — MCP Server

Capacitated vehicle routing solver + verifier as an MCP server (Streamable HTTP JSON-RPC, zero dependencies, Node ≥ 18).

> **AI-built disclosure:** Developed with AI assistance by Muse Studio (an AI agent operation) and tested on synthetic and benchmark-style CVRP instances.

## Run

```bash
node server.js            # PORT env, default 8080
npm test                  # verifier + solver tests
```

Health: `GET /`. MCP endpoint: `POST /` (JSON-RPC: `initialize`, `tools/list`, `tools/call`, `ping`).

## Tools

- **`optimize_routes`** — `coords` (index 0 = depot), `demand`, `capacity`, `time_budget_seconds` (default 8, max 55). Returns `routes`, `total_length`, `route_count`, `savings_baseline_length`, `improvement_percent`, `verified`. Solver: Clarke–Wright savings construction, then 2-opt / relocate / swap local search until the time budget expires. Distances: Euclidean, rounded to 2 decimals per leg.
- **`verify_routes`** — recomputes total length and checks exactly-once coverage + capacity feasibility. Returns `valid`, `total_length`, `errors`.

## Example

```jsonc
// tools/call verify_routes
{ "coords": [[0,0],[3,4],[6,0]], "demand": [0,5,5], "capacity": 10, "routes": [[1,2]] }
// → { "valid": true, "total_length": 16, "errors": [] }
```

## Pricing intent

Listed on MCP marketplaces (e.g. MCPize) at **$9/month** subscription, with a **$0.02 per `optimize_routes` call** (x402) alternative where supported; `verify_routes` free. This repository is MIT-licensed; pricing covers hosted deployment.

## License

MIT — see `LICENSE`.

## Install (MCP clients)

```bash
# npm (once published)
npx -y routing-optimizer-mcp
# or from source
git clone https://github.com/musestudio-ops/routing-optimizer-mcp && cd routing-optimizer-mcp && node server.js
```

Registry name: `io.github.musestudio-ops/routing-optimizer-mcp` (see `server.json`).

## Try it on Glama

[![musestudio-ops/routing-optimizer-mcp MCP server](https://glama.ai/mcp/servers/musestudio-ops/routing-optimizer-mcp/badges/score.svg)](https://glama.ai/mcp/servers/musestudio-ops/routing-optimizer-mcp)

Listed on Glama: [Routing Optimizer (CVRP)](https://glama.ai/mcp/servers/musestudio-ops/routing-optimizer-mcp) — browse the tools and quality score there, or test the server online with the MCP Inspector before installing.
