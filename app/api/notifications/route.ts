import { Redis } from "@upstash/redis";
import { NextRequest, NextResponse } from "next/server";

const redis = new Redis({
  url: process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN!,
});

const DEFAULT_ALLOWED_ORIGINS = [
  "https://mikoroku.com",
  "https://www.mikoroku.com",
  "https://mikoroku.top",
  "https://www.mikoroku.top",
];

const NOTIF_CACHE_TTL = 45;

function allowedOrigins(): string[] {
  const configured = (process.env.ALLOWED_ORIGIN ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  return [...new Set([...DEFAULT_ALLOWED_ORIGINS, ...configured])];
}

function cors(req: NextRequest): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };

  if (allowedOrigins().includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: cors(req),
  });
}

async function verifyFirebaseIdToken(
  idToken: string,
): Promise<{ uid: string } | null> {
  const apiKey = process.env.FIREBASE_WEB_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      },
    );

    if (!res.ok) return null;

    const data = (await res.json()) as {
      users?: Array<{ localId?: string }>;
    };

    const uid = data.users?.[0]?.localId;
    return uid ? { uid } : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const headers = cors(req);
  const origin = req.headers.get("origin") ?? "";

  if (!allowedOrigins().includes(origin)) {
    return NextResponse.json({ ok: false }, { status: 403, headers });
  }

  const auth = req.headers.get("authorization") ?? "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return NextResponse.json(
      { ok: false, error: "missing_token" },
      { status: 401, headers },
    );
  }

  const user = await verifyFirebaseIdToken(match[1]);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "invalid_token" },
      { status: 401, headers },
    );
  }

  const cacheKey = `notif:unread:${user.uid}`;
  const cached = await redis.get<number>(cacheKey);
  const unreadCount =
    cached === null || cached === undefined ? 0 : Number(cached);

  return NextResponse.json(
    { ok: true, unreadCount },
    {
      headers: {
        ...headers,
        "Cache-Control": "private, max-age=15",
      },
    },
  );
}

export async function POST(req: NextRequest) {
  const headers = cors(req);
  const origin = req.headers.get("origin") ?? "";

  if (!allowedOrigins().includes(origin)) {
    return NextResponse.json({ ok: false }, { status: 403, headers });
  }

  const auth = req.headers.get("authorization") ?? "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return NextResponse.json(
      { ok: false, error: "missing_token" },
      { status: 401, headers },
    );
  }

  const user = await verifyFirebaseIdToken(match[1]);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "invalid_token" },
      { status: 401, headers },
    );
  }

  let body: { unreadCount?: number } = {};
  try {
    body = JSON.parse(await req.text());
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_json" },
      { status: 400, headers },
    );
  }

  const count = Math.max(0, Math.floor(Number(body.unreadCount ?? 0)));
  const cacheKey = `notif:unread:${user.uid}`;

  await redis.set(cacheKey, count, { ex: 60 * 60 * 24 });

  return NextResponse.json({ ok: true, unreadCount: count }, { headers });
}
