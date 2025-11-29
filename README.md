# Alkanes Explorer

A modern block explorer for the Alkanes protocol on Bitcoin, with a built-in indexer.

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

### Development

```bash
# Install dependencies
pnpm install

# Terminal 1: Run indexer
pnpm indexer

# Terminal 2: Run indexer API
pnpm indexer:api

# Terminal 3: Run Next.js
pnpm dev
```

### Docker

```bash
docker-compose up -d
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `ALKANES_RPC_URL` | `http://localhost:18888` | Alkanes RPC endpoint |
| `ALKANES_RPC_USER` | `user` | RPC username |
| `ALKANES_RPC_PASSWORD` | `password` | RPC password |
| `INDEXER_API_URL` | `http://localhost:4001` | Indexer API URL (for Next.js) |
| `DATABASE_PATH` | `./data/indexer.db` | SQLite database path |
| `POLL_INTERVAL` | `5000` | Block polling interval (ms) |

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

- **Contract Browser** - View all deployed contracts
- **Transaction List** - Browse indexed transactions
- **Contract Search** - Filter by ID or name
- **Simulate** - Dry-run contract calls
- **Trace** - Inspect execution traces
- **Real-time Indexing** - Background service indexes new blocks

## How the Indexer Works

1. Polls for new blocks every 5 seconds
2. For each transaction, tries to trace it via `alkanes_trace`
3. If successful, extracts contract ID, opcode, and status
4. Stores in SQLite database
5. Serves data via REST API

## License

MIT
