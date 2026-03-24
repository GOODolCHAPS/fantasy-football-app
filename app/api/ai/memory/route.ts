import { NextResponse } from 'next/server';
import { readAiMemory } from '@/lib/ai/memory';

export async function GET() {
  try {
    const memory = await readAiMemory();
    return NextResponse.json(memory, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to read AI memory' }, { status: 500 });
  }
}
