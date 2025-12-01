import "dotenv/config";
import { rpcCall, rpcCallBatch } from "./rpc.js";
import { db } from "./db.js";
import { startApi, stopApi } from "./api.js";

const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL || "5000");
const START_BLOCK = parseInt(
  process.env.ALKANES_START_BLOCK ||
    process.env.START_BLOCK ||
    process.env.BLOCK_START ||
    "0"
);
const RPC_ENDPOINT =
  process.env.SANDSHREW_API_URL ||
  process.env.ALKANES_RPC_URL ||
  "http://localhost:18888";
const USING_SANSHREW = Boolean(process.env.SANDSHREW_API_URL);
const DISCOVERY_INTERVAL = parseInt(
  process.env.CONTRACT_DISCOVERY_INTERVAL || "60000"
);
const DISCOVERY_BLOCKS = (() => {
  const raw = process.env.CONTRACT_DISCOVERY_BLOCKS;
  const parsed = (raw ?? "2")
    .split(",")
    .map((value) => parseInt(value.trim(), 10))
    .filter((value) => Number.isFinite(value) && value >= 0);
  return parsed.length > 0 ? parsed : [2];
})();
const DISCOVERY_MAX_TX = parseInt(
  process.env.CONTRACT_DISCOVERY_MAX_TX || "256"
);
const DISCOVERY_MAX_EMPTY = parseInt(
  process.env.CONTRACT_DISCOVERY_MAX_EMPTY || "25"
);
const CONCURRENCY = parseInt(process.env.INDEXER_CONCURRENCY || "10");

let running = true;
let shuttingDown = false;
let lastIndexedHeight = 0;
let lastDiscoveryRun = 0;
let discoveringContracts = false;
let sleepTimer: NodeJS.Timeout | null = null;

async function getBlockCount(): Promise<number> {
  return rpcCall("btc_getblockcount", []);
}

async function getBlockHash(height: number): Promise<string> {
  return rpcCall("btc_getblockhash", [height]);
}

async function getBlock(hash: string): Promise<BlockInfo> {
  return rpcCall("btc_getblock", [hash, 1]);
}

async function traceTransaction(
  txid: string,
  vout: number
): Promise<TraceEvent[] | null> {
  try {
    const bytes = Buffer.from(txid, "hex");
    const reversed = Buffer.from(bytes).reverse().toString("hex");
    return await rpcCall("alkanes_trace", [{ txid: reversed, vout }]);
  } catch {
    return null;
  }
}

function determineContractType(
  contractBlock: number,
  contractTx: number,
  opcode: number | null,
  inputs: string[]
): {
  contractType: string;
  factoryBlock: number | null;
  factoryTx: number | null;
} {
  // Check if this is a deployment transaction (opcode in first two inputs)
  if (opcode !== null) {
    const secondInput = inputs[1] ? parseInt(inputs[1], 16) : null;

    // Single contract deploy: [1, 0] -> results in [2, n]
    if (opcode === 1 && contractBlock === 2) {
      return { contractType: "contract", factoryBlock: null, factoryTx: null };
    }

    // Factory deploy: [3, n] -> results in [4, n]
    if (opcode === 3 && contractBlock === 4) {
      return { contractType: "factory", factoryBlock: null, factoryTx: null };
    }

    // Factory clone: [6, n] -> clones [4, n] factory, results in [2, m]
    if (opcode === 6 && contractBlock === 2) {
      return {
        contractType: "clone",
        factoryBlock: 4,
        factoryTx: secondInput,
      };
    }
  }

  // Fallback: infer from block
  if (contractBlock === 2) {
    return { contractType: "contract", factoryBlock: null, factoryTx: null };
  } else if (contractBlock === 4) {
    return { contractType: "factory", factoryBlock: null, factoryTx: null };
  }

  return { contractType: "unknown", factoryBlock: null, factoryTx: null };
}

async function indexBlock(height: number): Promise<number> {
  const hash = await getBlockHash(height);
  const block = await getBlock(hash);

  let indexed = 0;
  const txs = block.tx;

  // Process in chunks to limit concurrency
  for (let i = 0; i < txs.length; i += CONCURRENCY) {
    if (!running) break;
    const chunk = txs.slice(i, i + CONCURRENCY);

    // Prepare trace requests for all txs in chunk and all vouts
    // We'll use batch RPC to fetch them all at once
    const traceRequests: {
      txid: string;
      vout: number;
      id: string;
    }[] = [];

    chunk.forEach((txid) => {
      [3, 4].forEach((vout) => {
        traceRequests.push({
          txid,
          vout,
          id: `${txid}-${vout}`,
        });
      });
    });

    if (traceRequests.length === 0) continue;

    try {
      const batchParams = traceRequests.map((req) => {
        const bytes = Buffer.from(req.txid, "hex");
        const reversed = Buffer.from(bytes).reverse().toString("hex");
        return {
          method: "alkanes_trace",
          params: [{ txid: reversed, vout: req.vout }],
          id: req.id,
        };
      });

      // Execute batch request
      const results = await rpcCallBatch<TraceEvent[]>(batchParams);

      // Process results
      for (let j = 0; j < results.length; j++) {
        if (!running) break;

        const trace = results[j];
        const req = traceRequests[j];

        if (trace && trace.length > 0) {
          // Extract contract info from trace
          const invokeEvent = trace.find((e) => e.event === "invoke");
          const returnEvent = trace.find((e) => e.event === "return");

          if (invokeEvent) {
            const context = (invokeEvent.data as any)?.context;
            const myself = context?.myself;
            const inputs = context?.inputs || [];
            const returnData = returnEvent?.data as any;

            if (myself) {
              const contractBlock = parseInt(myself.block, 16);
              const contractTx = parseInt(myself.tx, 16);
              const opcode = inputs[0] ? parseInt(inputs[0], 16) : null;
              const status = returnData?.status === 0 ? "success" : "error";

              // Determine contract type and factory relationship
              const { contractType, factoryBlock, factoryTx } =
                determineContractType(
                  contractBlock,
                  contractTx,
                  opcode,
                  inputs
                );

              // Determine contract status
              let contractStatus = "active";
              const isDeployment =
                (opcode === 1 && contractBlock === 2) ||
                (opcode === 3 && contractBlock === 4) ||
                (opcode === 6 && contractBlock === 2);

              if (isDeployment) {
                contractStatus = status === "success" ? "active" : "error";
              }

              await db.insertTransaction({
                txid: req.txid,
                blockHeight: height,
                contractBlock,
                contractTx,
                opcode,
                status,
                vout: req.vout,
                data: JSON.stringify(trace),
              });

              // Upsert contract with type info
              await db.upsertContract({
                block: contractBlock,
                tx: contractTx,
                status: contractStatus,
                contractType,
                factoryBlock: factoryBlock ?? undefined,
                factoryTx: factoryTx ?? undefined,
              });

              indexed++;
              console.log(
                `  📝 ${req.txid.slice(
                  0,
                  16
                )}... → ${contractBlock}:${contractTx} (${contractType}, opcode ${opcode})`
              );
            }
          }
          // Note: We process all vouts in parallel now, so we don't "break" early like before.
          // This is safer as multiple vouts could theoretically contain alkane interactions.
        }
      }
    } catch (error) {
      console.error(`Error processing batch for block ${height}:`, error);
    }
  }

  return indexed;
}

async function runIndexer() {
  console.log("🔍 Alkanes Indexer started");
  console.log(`   RPC: ${RPC_ENDPOINT}${USING_SANSHREW ? " (Sandshrew)" : ""}`);
  console.log(`   Poll interval: ${POLL_INTERVAL}ms`);

  // Get last indexed height from DB
  lastIndexedHeight = await db.getLastIndexedHeight();
  if (
    (!lastIndexedHeight || lastIndexedHeight < START_BLOCK - 1) &&
    START_BLOCK > 0
  ) {
    lastIndexedHeight = START_BLOCK - 1;
  }
  console.log(`   Resuming from height: ${lastIndexedHeight}`);
  await maybeDiscoverContracts(true);

  while (running) {
    let forceDiscovery = false;
    try {
      const currentHeight = await getBlockCount();

      if (currentHeight > lastIndexedHeight) {
        const startHeight = lastIndexedHeight + 1;
        const blocksToIndex = currentHeight - lastIndexedHeight;

        console.log(
          `\n📦 Indexing ${blocksToIndex} blocks (${startHeight} → ${currentHeight})`
        );

        for (
          let height = startHeight;
          height <= currentHeight && running;
          height++
        ) {
          const indexed = await indexBlock(height);
          if (indexed > 0) {
            console.log(`   Block ${height}: ${indexed} transactions`);
            forceDiscovery = true;
          }
          await db.setLastIndexedHeight(height);
          lastIndexedHeight = height;
        }
      }
    } catch (error) {
      console.error("Indexer error:", error);
    }

    await maybeDiscoverContracts(forceDiscovery);
    await sleep(POLL_INTERVAL);
  }

  console.log("🛑 Indexer stopped");
  db.close();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    sleepTimer = setTimeout(() => {
      sleepTimer = null;
      resolve();
    }, ms);
  });
}

function cancelSleep() {
  if (sleepTimer) {
    clearTimeout(sleepTimer);
    sleepTimer = null;
  }
}

async function discoverContracts() {
  let discovered = 0;
  for (const block of DISCOVERY_BLOCKS) {
    let consecutiveEmpty = 0;
    if (!running) break;

    for (
      let txBase = 1;
      txBase <= DISCOVERY_MAX_TX && consecutiveEmpty < DISCOVERY_MAX_EMPTY;
      txBase += CONCURRENCY
    ) {
      if (!running) break;

      const chunkCount = Math.min(CONCURRENCY, DISCOVERY_MAX_TX - txBase + 1);
      const txs = Array.from({ length: chunkCount }, (_, i) => txBase + i);

      const results = await Promise.all(
        txs.map(async (tx) => {
          if (!running) return { type: "empty", tx };
          try {
            const target = {
              block: block.toString(),
              tx: tx.toString(),
            };

            const result = await rpcCall<SimulateResult>("alkanes_simulate", [
              {
                alkanes: [],
                transaction: "0x",
                block: "0x",
                height: "0x",
                txindex: 0,
                target,
                inputs: ["0"],
                pointer: 0,
                refundPointer: 0,
                vout: 0,
              },
            ]);

            const errorMessage = result?.execution?.error ?? "";
            if (missingBytecode(errorMessage)) {
              return { type: "empty", tx };
            }

            // Determine contract type for discovered contracts
            let contractType = "unknown";
            if (block === 2) contractType = "contract";
            if (block === 4) contractType = "factory";

            // Since discovery uses simulate with empty inputs, we can't fully determine clones vs contracts here
            // But we can assume based on block.
            // We rely on transaction indexing to correct it later if it's a clone.

            return {
              type: "found",
              tx,
              data: {
                block,
                tx,
                status:
                  result?.status === undefined || result?.status === 0
                    ? "active"
                    : "error",
                contractType,
              },
            };
          } catch {
            return { type: "empty", tx };
          }
        })
      );

      if (!running) break;

      // Process results in order to maintain logic and update DB
      for (const res of results) {
        if (res.type === "found" && res.data) {
          consecutiveEmpty = 0;
          await db.upsertContract(res.data);
          discovered++;
        } else {
          consecutiveEmpty++;
        }
        // If we hit the limit within the chunk, we still technically processed the others in parallel,
        // but we can stop the outer loop for next chunk
      }
    }
  }

  if (discovered > 0) {
    console.log(`   🔎 Discovered ${discovered} contract slots`);
  }
}

function missingBytecode(error?: string | null): boolean {
  if (!error) return false;
  const normalized = error.toLowerCase();
  return (
    normalized.includes("end-of-file") ||
    normalized.includes("no binary") ||
    normalized.includes("bytecode")
  );
}

async function maybeDiscoverContracts(force = false) {
  if (discoveringContracts) return;
  if (!running) return;
  const interval = Math.max(DISCOVERY_INTERVAL, 0);
  const now = Date.now();
  if (!force && now - lastDiscoveryRun < interval) {
    return;
  }

  discoveringContracts = true;
  try {
    if (!running) return;
    await discoverContracts();
  } catch (error) {
    console.error("Contract discovery error:", error);
  } finally {
    lastDiscoveryRun = Date.now();
    discoveringContracts = false;
  }
}

// Graceful shutdown
function handleSignal(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\nReceived ${signal}, stopping...`);
  running = false;
  cancelSleep();
  stopApi();

  // Force exit if it hangs for more than 5s
  setTimeout(() => {
    console.error("Force exiting...");
    process.exit(1);
  }, 5000);
}

process.on("SIGTERM", () => handleSignal("SIGTERM"));
process.on("SIGINT", () => handleSignal("SIGINT"));

// Types
interface BlockInfo {
  hash: string;
  height: number;
  tx: string[];
}

interface TraceEvent {
  event: string;
  data: unknown;
}

interface SimulateResult {
  status: number;
  execution?: {
    error?: string | null;
  };
}

// Start
// Only start API if running as main module (not imported)
// In this file's case, it's the entry point, so we start it.
// The API file also has a check to start itself if run directly.
if (!process.env.API_ALREADY_STARTED) {
  startApi();
  process.env.API_ALREADY_STARTED = "true";
}
runIndexer();
