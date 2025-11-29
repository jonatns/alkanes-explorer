import { NextRequest, NextResponse } from 'next/server';
import { listContracts } from '@/lib/rpc';
import { getContracts, upsertContract } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const refresh = searchParams.get('refresh') === 'true';
    const limit = parseInt(searchParams.get('limit') || '100');
    const offset = parseInt(searchParams.get('offset') || '0');

    const cached = getContracts(limit, offset);

    if (refresh || cached.length === 0) {
      const contracts = await listContracts(50);

      for (const contract of contracts) {
        upsertContract({
          block: contract.id.block,
          tx: contract.id.tx,
          status: contract.status,
        });
      }

      return NextResponse.json({
        success: true,
        data: {
          contracts,
          count: contracts.length,
          cached: false,
        },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        contracts: cached.map(c => ({
          id: { block: c.block, tx: c.tx },
          status: c.status,
          name: c.name,
          symbol: c.symbol,
        })),
        count: cached.length,
        cached: true,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

