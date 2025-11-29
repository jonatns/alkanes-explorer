import { NextRequest, NextResponse } from 'next/server';
import { simulate } from '@/lib/rpc';
import { decodeReturnData } from '@/lib/decode';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { target, inputs } = body;

    if (!target || !inputs) {
      return NextResponse.json(
        { success: false, error: 'Missing target or inputs' },
        { status: 400 }
      );
    }

    // Parse target
    let targetObj: { block: string; tx: string };
    if (typeof target === 'string') {
      const [block, tx] = target.split(':');
      targetObj = { block, tx };
    } else {
      targetObj = target;
    }

    const inputStrings = inputs.map((i: unknown) => String(i));
    const result = await simulate(targetObj, inputStrings);

    const decoded = decodeReturnData(result.execution?.data || '0x');

    return NextResponse.json({
      success: true,
      data: {
        status: result.status === 0 ? 'success' : 'error',
        gasUsed: result.gasUsed,
        execution: result.execution,
        decoded,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

