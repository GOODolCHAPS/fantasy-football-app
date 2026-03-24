import { NextResponse } from 'next/server';
import { parseUdkCsv } from '@/lib/edge/udk';
import { getUdkNamespace, setUdkNamespace } from '@/lib/edge/udk-store';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const namespace = searchParams.get('namespace')?.trim() || 'players-default';
    const data = await getUdkNamespace(namespace);
    return NextResponse.json(
      data ?? { updatedAt: null, rowCount: 0, headers: [], rows: [] },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to load UDK data' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const namespace = String(formData.get('namespace') || 'players-default').trim() || 'players-default';
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Missing CSV file' }, { status: 400 });
    }
    const raw = await file.text();
    const parsed = parseUdkCsv(raw);
    if (parsed.rows.length === 0) {
      return NextResponse.json(
        { error: 'No valid player rows found. Verify CSV includes a player name column.' },
        { status: 400 }
      );
    }

    const payload = {
      updatedAt: new Date().toISOString(),
      rowCount: parsed.rows.length,
      headers: parsed.headers,
      rows: parsed.rows,
    };
    await setUdkNamespace(namespace, payload);
    return NextResponse.json(payload);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to import UDK CSV' }, { status: 500 });
  }
}
