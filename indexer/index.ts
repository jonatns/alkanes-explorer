import { rpcCall } from "./rpc.js";
import { db } from "./db.js";

const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL || "5000");
const ALKANES_RPC_URL = process.env.ALKANES_RPC_URL || "http://localhost:18888";
const ALKANES_RPC_USER = process.env.ALKANES_RPC_USER || "user";
const ALKANES_RPC_PASSWORD = process.env.ALKANES_RPC_PASSWORD || "password";

let running = true;
let lastIndexedHeight = 0;

async function getBlockCount(): Promise<number> {
  return rpcCall("btc_getblockcount", [], ALKANES_RPC_URL, ALKANES_RPC_USER, ALKANES_RPC_PASSWORD);
}

async function getBlockHash(height: number): Promise<string> {
  return rpcCall("btc_getblockhash", [height], ALKANES_RPC_URL, ALKANES_RPC_USER, ALKANES_RPC_PASSWORD);
}

async function getBlock(hash: string): Promise<BlockInfo> {
  return rpcCall("btc_getblock", [hash, 1], ALKANES_RPC_URL, ALKANES_RPC_USER, ALKANES_RPC_PASSWORD);
}

async function traceTransaction(txid: string, vout: number): Promise<TraceEvent[] | null> {
  try {
    const bytes = Buffer.from(txid, "hex");
    const reversed = Buffer.from(bytes).reverse().toString("hex");
    return await rpcCall("alkanes_trace", [{ txid: reversed, vout }], ALKANES_RPC_URL, ALKANES_RPC_USER, ALKANES_RPC_PASSWORD);
  } catch {
    return null;
  }
}

async function indexBlock(height: number): Promise<number> {
  const hash = await getBlockHash(height);
  const block = await getBlock(hash);
  
  let indexed = 0;

  for (const txid of block.tx) {
    // Try different vouts (3 is common for Alkanes)
    for (const vout of [3, 4, 2]) {
      const trace = await traceTransaction(txid, vout);
      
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

            await db.insertTransaction({
              txid,
              blockHeight: height,
              contractBlock,
              contractTx,
              opcode,
              status,
              vout,
              data: JSON.stringify(trace),
            });

            // Upsert contract
            await db.upsertContract({
              block: contractBlock,
              tx: contractTx,
              status: "active",
            });

            indexed++;
            console.log(`  📝 ${txid.slice(0, 16)}... → ${contractBlock}:${contractTx} (opcode ${opcode})`);
          }
        }
        break; // Found trace, don't try other vouts
      }
    }
  }

  return indexed;
}

async function runIndexer() {
  console.log("🔍 Alkanes Indexer started");
  console.log(`   RPC: ${ALKANES_RPC_URL}`);
  console.log(`   Poll interval: ${POLL_INTERVAL}ms`);

  // Get last indexed height from DB
  lastIndexedHeight = await db.getLastIndexedHeight();
  console.log(`   Resuming from height: ${lastIndexedHeight}`);

  while (running) {
    try {
      const currentHeight = await getBlockCount();

      if (currentHeight > lastIndexedHeight) {
        const startHeight = lastIndexedHeight + 1;
        const blocksToIndex = currentHeight - lastIndexedHeight;
        
        console.log(`\n📦 Indexing ${blocksToIndex} blocks (${startHeight} → ${currentHeight})`);

        for (let height = startHeight; height <= currentHeight && running; height++) {
          const indexed = await indexBlock(height);
          if (indexed > 0) {
            console.log(`   Block ${height}: ${indexed} transactions`);
          }
          await db.setLastIndexedHeight(height);
          lastIndexedHeight = height;
        }
      }
    } catch (error) {
      console.error("Indexer error:", error);
    }

    await sleep(POLL_INTERVAL);
  }

  console.log("🛑 Indexer stopped");
  db.close();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("\nReceived SIGTERM, stopping...");
  running = false;
});

process.on("SIGINT", () => {
  console.log("\nReceived SIGINT, stopping...");
  running = false;
});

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

// Start
runIndexer();
