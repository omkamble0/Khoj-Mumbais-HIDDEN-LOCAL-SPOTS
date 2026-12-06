import { NextRequest, NextResponse } from 'next/server';
import { PlaceReportPayload } from '@/lib/types';

const ALLOWED_REASONS = new Set<PlaceReportPayload['reason']>([
  'private_property',
  'unsafe',
  'closed',
  'wrong_location',
  'other',
]);
const SAFE_PLACE_ID_REGEX = /^[a-zA-Z0-9_-]{1,120}$/;
const MAX_REPORTS_BUFFER = 200;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 10;

const reportsLog: (PlaceReportPayload & { timestamp: string })[] = [];
const rateLimitBuckets = new Map<string, number[]>();

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitBuckets.get(clientKey) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitBuckets.set(clientKey, timestamps);
    return true;
  }
  timestamps.push(now);
  rateLimitBuckets.set(clientKey, timestamps);
  // Prevent unbounded growth of IP map
  if (rateLimitBuckets.size > 1000) {
    const oldestKey = rateLimitBuckets.keys().next().value;
    if (oldestKey) rateLimitBuckets.delete(oldestKey);
  }
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const forwardedFor = request.headers.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : 'unknown';

    if (isRateLimited(clientIp)) {
      return NextResponse.json(
        { error: 'Too many report submissions. Please try again later.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const placeId = typeof body?.placeId === 'string' ? body.placeId.trim() : '';
    const reason = body?.reason;
    const rawDetails = typeof body?.details === 'string' ? body.details.trim() : undefined;

    if (!placeId || !SAFE_PLACE_ID_REGEX.test(placeId)) {
      return NextResponse.json(
        { error: 'Invalid or missing placeId' },
        { status: 400 }
      );
    }

    if (!reason || !ALLOWED_REASONS.has(reason)) {
      return NextResponse.json(
        { error: 'Invalid report reason' },
        { status: 400 }
      );
    }

    const sanitizedDetails = rawDetails ? rawDetails.slice(0, 500) : undefined;

    const report: PlaceReportPayload & { timestamp: string } = {
      placeId,
      reason,
      ...(sanitizedDetails ? { details: sanitizedDetails } : {}),
      timestamp: new Date().toISOString(),
    };

    if (reportsLog.length >= MAX_REPORTS_BUFFER) {
      reportsLog.shift();
    }
    reportsLog.push(report);
    console.info('[SAFETY REPORT RECEIVED]:', {
      placeId: report.placeId,
      reason: report.reason,
      timestamp: report.timestamp,
    });

    return NextResponse.json({
      status: 'success',
      message: 'Thank you for keeping local discovery safe and legal. Report submitted for review.',
      reportId: `rep_${Date.now()}`,
    });
  } catch (error) {
    console.error('Failed to submit report');
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
  }
}

