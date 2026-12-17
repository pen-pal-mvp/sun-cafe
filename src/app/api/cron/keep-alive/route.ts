import { NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const redis = Redis.fromEnv();
    const timestamp = new Date().toISOString();

    await redis.set('keep_alive_last_ping', timestamp);

    return NextResponse.json({
      ok: true,
      pingedAt: timestamp,
    });
  } catch (error: any) {
    console.error('Upstash Keep-Alive Error:', error);
    return NextResponse.json(
      { error: 'Keep-alive failed' },
      { status: 500 }
    );
  }
}