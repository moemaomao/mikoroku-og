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
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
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
    .slice(0, 50);

  if (slugs.length === 0) {
    return NextResponse.json({}, { headers });
  }

  const keys = slugs.flatMap((slug) => [
    `views:${slug}`,
    `bookmarks:${slug}`,
    `notifies:${slug}`,
  ]);
  const values = await redis.mget<(number | null)[]>(...keys);

  const result: Record<
    string,
    { views: number; bookmarks: number; notifies: number }
  > = {};

  slugs.forEach((slug, i) => {
    const base = i * 3;
    result[slug] = {
      views: Number(values[base] ?? 0),
      bookmarks: Number(values[base + 1] ?? 0),
      notifies: Number(values[base + 2] ?? 0),
    };
  });

  return NextResponse.json(result, { headers });
}
