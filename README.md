# Alkanes Explorer

A modern block explorer for the Alkanes protocol on Bitcoin, with a built-in indexer.

## Requirements

- Node.js 20+
- pnpm (enable via `corepack enable`)
- Running Alkanes RPC endpoint (e.g. `rockshrew` at `http://localhost:18888`)

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Next.js Web   │────▶│  Indexer API    │────▶│    SQLite DB    │
│   (port 3000)   │     │  (port 4001)    │     │                 │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                               ▲
                               │ polls blocks
                               ▼
                        ┌─────────────────┐
                        │  Alkanes RPC    │
                        │  (rockshrew)    │
                        └─────────────────┘
```

## Quick Start

Copy the sample environment file to `.env` (used by both the app and docker-compose):

```bash
cp .env.example .env
```

> The Next.js UI only talks to the indexer API. Ensure the indexer service is
> running—simulate/trace/meta requests are proxied through it rather than going
> directly to the Alkanes RPC.

If you have a Sandshrew developer key, set `SANDSHREW_API_URL` to
`https://mainnet.sandshrew.io/v1/<YOUR_KEY>` in the `.env` file to send all RPC
traffic through their hosted endpoint. Leave it unset to use your own JSON-RPC
server (`ALKANES_RPC_URL` + basic auth).

When syncing against mainnet, set `ALKANES_START_BLOCK=897413` (the height of the
first Alkanes contract) so the indexer skips earlier Bitcoin history.

### Development

```bash
# Install dependencies
pnpm install
```

Run the three processes in separate terminals:

```bash
# Terminal 1: indexer (polls RPC + writes SQLite)
pnpm indexer

# Terminal 2: indexer REST API (serves cached data)
pnpm indexer:api

# Terminal 3: Next.js app
pnpm dev
```

### Docker

Create (or reuse) the external network so the containers can reach `rockshrew`:

```bash
docker network create alkanes_default || true
```

Then build and start everything:

```bash
docker compose up -d --build
```

## Environment Variables

| Variable               | Dev Default              | Docker Default           | Description                                                                                             |
| ---------------------- | ------------------------ | ------------------------ | ------------------------------------------------------------------------------------------------------- |
| `ALKANES_RPC_URL`      | `http://localhost:18888` | `http://rockshrew:18888` | Alkanes RPC endpoint                                                                                    |
| `ALKANES_RPC_USER`     | `user`                   | `user`                   | RPC username                                                                                            |
| `ALKANES_RPC_PASSWORD` | `password`               | `password`               | RPC password                                                                                            |
| `INDEXER_API_URL`      | `http://localhost:4001`  | `http://indexer:4001`    | Base URL the Next.js app hits                                                                           |
| `DATABASE_PATH`        | `./data/indexer.db`      | `/data/indexer.db`       | SQLite database path                                                                                    |
| `POLL_INTERVAL`        | `5000`                   | `5000`                   | Block polling interval (ms)                                                                             |
| `API_PORT`             | `4001`                   | `4001`                   | Port exposed by the indexer API                                                                         |
| `EXPLORER_PORT`        | `3000`                   | `3000`                   | Port exposed by the Next.js app                                                                         |
| `INDEXER_PORT`         | `4001`                   | `4001`                   | Host port for indexer API                                                                               |
| `ALKANES_NETWORK`      | _n/a_                    | `alkanes_default`        | External Docker network that also contains `rockshrew`                                                  |
| `SANDSHREW_API_URL`    | (unset)                  | (unset)                  | Optional: set to `https://mainnet.sandshrew.io/v1/<DEV_KEY>` to use Sandshrew RPC (disables basic auth) |
| `ALKANES_START_BLOCK`  | `0`                      | `0`                      | Optional: first Bitcoin block height to index (set to `897413` on mainnet to skip earlier history)      |
| `CONTRACT_DISCOVERY_BLOCKS` | `2`                 | `2`                      | Comma-separated list of contract blocks to probe (e.g. `2,3`)                                           |
| `CONTRACT_DISCOVERY_MAX_TX` | `256`               | `256`                    | Maximum tx slots per block to attempt when probing for contracts                                        |
| `CONTRACT_DISCOVERY_MAX_EMPTY` | `25`             | `25`                     | Stop probing a block after this many consecutive empty slots                                            |
| `CONTRACT_DISCOVERY_INTERVAL` | `60000`           | `60000`                  | Milliseconds between background discovery runs                                                          |
| `DB_SAVE_INTERVAL`     | `10000`                | `10000`                  | Frequency (ms) for persisting the in-memory SQLite database to disk                                     |

## Project Structure

```
alkanes-explorer/
├── app/                  # Next.js App Router
│   ├── page.tsx          # Contracts list
│   ├── contracts/        # Contract details
│   ├── transactions/     # Transaction list
│   ├── simulate/         # Simulate calls
│   ├── trace/            # Trace transactions
│   └── api/              # API routes (fallback)
├── components/           # React components
├── lib/                  # Shared utilities
│   ├── rpc.ts            # Alkanes RPC client
│   ├── db.ts             # Indexer API client
│   └── decode.ts         # Data decoding
├── indexer/              # Indexer service
│   ├── index.ts          # Block indexer
│   ├── api.ts            # REST API
│   ├── db.ts             # SQLite database
│   └── rpc.ts            # RPC client
├── Dockerfile            # Next.js container
├── Dockerfile.indexer    # Indexer container
└── docker-compose.yml    # Full stack
```

## Features

- **Contract Browser** – View all deployed contracts with live metadata
- **Contract Search** – Filter by block:tx or friendly name
- **ABI viewer** – Fetches `alkanes_meta` to list methods and parameters
- **Balances & Transactions** – Browse indexed holdings and tx history
- **Simulate** – Dry-run contract calls and decode common types
- **Trace** – Inspect execution traces with collapsible events
- **Real-time Indexing** – Dedicated service keeps the SQLite cache fresh
- **Health endpoints** – `/api/health` (Next.js) and `/health` (indexer API)

## How the Indexer Works

1. Polls for new blocks every 5 seconds
2. For each transaction, tries to trace it via `alkanes_trace`
3. If successful, extracts contract ID, opcode, and status
4. Stores in SQLite database
5. Serves data via REST API
6. Separately probes configured contract blocks with `alkanes_simulate` so even idle contracts (no tx history yet) appear in the UI

## License

MIT
