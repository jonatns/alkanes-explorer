import { NextRequest, NextResponse } from "next/server";

const RPC_URL = process.env.ALKANES_RPC_URL || "http://localhost:18888";
const RPC_USER = process.env.ALKANES_RPC_USER || "user";
const RPC_PASSWORD = process.env.ALKANES_RPC_PASSWORD || "password";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const block = searchParams.get("block") || "2";
  const tx = searchParams.get("tx") || "1";

  try {
    const auth = Buffer.from(`${RPC_USER}:${RPC_PASSWORD}`).toString("base64");

    const response = await fetch(RPC_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "meta-test",
        method: "alkanes_meta",
        params: [
          {
            alkanes: [],
            transaction: "0x",
            block: "0x",
            height: "0x",
            txindex: 0,
            target: { block, tx },
            inputs: [],
            pointer: 0,
            refundPointer: 0,
            vout: 0,
          },
        ],
      }),
      cache: "no-store",
    });

    const data = await response.json();

    // Try to decode if result exists
    let decoded = null;
    if (data.result && data.result !== "0x") {
      try {
        const hex = data.result.startsWith("0x")
          ? data.result.slice(2)
          : data.result;
        const json = Buffer.from(hex, "hex").toString("utf8");
        decoded = JSON.parse(json);
      } catch (e) {
        decoded = { error: "Failed to decode", raw: data.result };
      }
    }

    return NextResponse.json({
      success: true,
      raw: data,
      decoded,
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

