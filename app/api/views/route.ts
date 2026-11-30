import { Redis } from "@upstash/redis";
import { NextRequest, NextResponse } from "next/server";

const redis = new Redis({
  url: process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN!,
});

const SLUG = /^[a-z0-9][a-z0-9-]{0,150}$/;
const BOT = /bot|crawl|spider|slurp|preview|headless|curl|wget|python|node-fetch/i;
const DEDUPE_SECONDS = 6 * 60 * 60;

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
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };

  if (allowedOrigins().includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

async function visitorId(req: NextRequest): Promise<string> {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "0";
  const userAgent = req.headers.get("user-agent") ?? "";
  const data = new TextEncoder().encode(ip + "|" + userAgent);
  const digest = await crypto.subtle.digest("SHA-256", data);

  return Buffer.from(digest).toString("hex").slice(0, 16);
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: cors(req),
  });
}

export async function POST(req: NextRequest) {
  const headers = cors(req);
  const origin = req.headers.get("origin") ?? "";

  if (!allowedOrigins().includes(origin)) {
    return NextResponse.json({ ok: false }, { status: 403, headers });
  }

  if (BOT.test(req.headers.get("user-agent") ?? "")) {
    return NextResponse.json({ ok: true, counted: false }, { headers });
  }

  let slug = "";

  try {
    slug = String(JSON.parse(await req.text()).slug ?? "");
  } catch {
    // Invalid JSON will fail the slug check below.
  }

  if (!SLUG.test(slug)) {
    return NextResponse.json({ ok: false }, { status: 400, headers });
  }

  const id = await visitorId(req);
  const first = await redis.set(`seen:${slug}:${id}`, 1, {
    nx: true,
    ex: DEDUPE_SECONDS,
  });

  if (first) {
    await redis.incr(`views:${slug}`);
  }

  return NextResponse.json(
    { ok: true, counted: Boolean(first) },
    { headers },
  );
}

export async function GET(req: NextRequest) {
  const slugs = (req.nextUrl.searchParams.get("slugs") ?? "")
    .split(",")
    .filter((slug) => SLUG.test(slug))
    .slice(0, 100);

  const values = slugs.length
    ? await redis.mget<(number | null)[]>(
        ...slugs.map((slug) => `views:${slug}`),
      )
    : [];

  const result: Record<string, number> = {};

  slugs.forEach((slug, index) => {
    result[slug] = Number(values[index] ?? 0);
  });

  return NextResponse.json(result, {
    headers: {
      ...cors(req),
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
