import { Redis } from "@upstash/redis";
import { NextRequest, NextResponse } from "next/server";

const redis = new Redis({
  url: process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN!,
});

const SLUG = /^[a-z0-9][a-z0-9-]{0,150}$/;

const DEFAULT_ALLOWED_ORIGINS = [
  "https://mikoroku.com",
  "https://www.mikoroku.com",
  "https://mikoroku.top",
  "https://www.mikoroku.top",
];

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

export async function GET(req: NextRequest) {
  const headers = {
    ...cors(req),
    "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
  };

  const slugs = (req.nextUrl.searchParams.get("slugs") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((slug) => SLUG.test(slug))
    .slice(0, 100);

  if (slugs.length === 0) {
    return NextResponse.json({}, { headers });
  }

  const values = await redis.mget<(number | null)[]>(
    ...slugs.map((slug) => `bookmarks:${slug}`),
  );

  const result: Record<string, number> = {};
  slugs.forEach((slug, index) => {
    result[slug] = Number(values[index] ?? 0);
  });

  return NextResponse.json(result, { headers });
}

export async function POST(req: NextRequest) {
  const headers = cors(req);
  const origin = req.headers.get("origin") ?? "";

  if (!allowedOrigins().includes(origin)) {
    return NextResponse.json({ ok: false }, { status: 403, headers });
  }

  let body: { slug?: string; action?: string } = {};

  try {
    body = JSON.parse(await req.text());
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_json" },
      { status: 400, headers },
    );
  }

  const slug = String(body.slug ?? "");
  const action = String(body.action ?? "").toLowerCase();

  if (!SLUG.test(slug)) {
    return NextResponse.json(
      { ok: false, error: "invalid_slug" },
      { status: 400, headers },
    );
  }

  if (action !== "inc" && action !== "dec") {
    return NextResponse.json(
      { ok: false, error: "invalid_action" },
      { status: 400, headers },
    );
  }

  const key = `bookmarks:${slug}`;

  if (action === "inc") {
    const value = await redis.incr(key);
    return NextResponse.json({ ok: true, count: value }, { headers });
  }

  const current = Number((await redis.get<number>(key)) ?? 0);
  if (current <= 0) {
    await redis.set(key, 0);
    return NextResponse.json({ ok: true, count: 0 }, { headers });
  }

  const value = await redis.decr(key);
  const safe = Math.max(0, value);
  if (value < 0) {
    await redis.set(key, 0);
  }

  return NextResponse.json({ ok: true, count: safe }, { headers });
}
