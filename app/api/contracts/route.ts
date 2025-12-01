import { NextRequest, NextResponse } from "next/server";
import { getContracts } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "100", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);

    const contracts = await getContracts(limit, offset);

    return NextResponse.json({
      success: true,
      data: {
        contracts: contracts.map((contract) => ({
          id: { block: contract.block, tx: contract.tx },
          status: contract.status,
          name: contract.name,
          symbol: contract.symbol,
        })),
        count: contracts.length,
        cached: true,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
