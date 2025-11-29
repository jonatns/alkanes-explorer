import { NextRequest, NextResponse } from 'next/server';
import { trace } from '@/lib/rpc';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const txid = searchParams.get('txid');
    const vout = parseInt(searchParams.get('vout') || '3');

    if (!txid) {
      return NextResponse.json(
        { success: false, error: 'Missing txid' },
        { status: 400 }
      );
    }

    const result = await trace(txid, vout);

    return NextResponse.json({
      success: true,
      data: { trace: result },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

