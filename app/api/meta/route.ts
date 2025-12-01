import { NextRequest, NextResponse } from "next/server";
import { getMeta } from "@/lib/rpc";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const block = searchParams.get("block") || "2";
  const tx = searchParams.get("tx") || "1";

  try {
    const data = await getMeta(block, tx);
    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

