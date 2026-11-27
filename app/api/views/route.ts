import { Redis } from "@upstash/redis";
import { NextRequest, NextResponse } from "next/server";

const redis = new Redis({
  url: process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN!,
});

const SLUG = /^[a-z0-9][a-z0-9-]{0,150}$/;
const BOT = /bot|crawl|spider|slurp|preview|headless|curl|wget|python|node-fetch/i;
const DEDUPE_SECONDS = 6 * 60 * 60;

function cors(req: NextRequest) {
  const allowed = process.env.ALLOWED_ORIGIN ?? "https://mikoroku.com";
  const origin = req.headers.get("origin");
  return {
    "Access-Control-Allow-Origin": origin === allowed ? allowed : allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

async function visitorId(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "0";
  const ua = req.headers.get("user-agent") ?? "";
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + ua));
  return Buffer.from(buf).toString("hex").slice(0, 16);
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function POST(req: NextRequest) {
  const headers = cors(req);
  if (req.headers.get("origin") !== (process.env.ALLOWED_ORIGIN ?? "https://mikoroku.com"))
    return NextResponse.json({ ok: false }, { status: 403, headers });
  if (BOT.test(req.headers.get("user-agent") ?? ""))
    return NextResponse.json({ ok: true, counted: false }, { headers });

  let slug = "";
  try { slug = String(JSON.parse(await req.text()).slug ?? ""); } catch {}
  if (!SLUG.test(slug)) return NextResponse.json({ ok: false }, { status: 400, headers });

  const first = await redis.set(`seen:${slug}:${await visitorId(req)}`, 1, {
    nx: true,
    ex: DEDUPE_SECONDS,
  });
  if (first) await redis.incr(`views:${slug}`);
  return NextResponse.json({ ok: true, counted: !!first }, { headers });
}

export async function GET(req: NextRequest) {
  const slugs = (req.nextUrl.searchParams.get("slugs") ?? "")
    .split(",").filter((s) => SLUG.test(s)).slice(0, 100);
  const values = slugs.length ? await redis.mget<(number | null)[]>(...slugs.map((s) => `views:${s}`)) : [];
  const out: Record<string, number> = {};
  slugs.forEach((s, i) => (out[s] = Number(values[i] ?? 0)));
  return NextResponse.json(out, {
    headers: { ...cors(req), "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
  });
}