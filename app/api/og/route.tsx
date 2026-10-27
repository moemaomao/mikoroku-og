import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export const runtime = "edge";

// lebih kecil dari 1200×630 → hemat & tetap bagus di Discord/Twitter
const OG_WIDTH = 800;
const OG_HEIGHT = 420;
const COVER_W = 200;
const COVER_H = 300;
const MAX_COVER_BYTES = 400_000;
const FAVICON_URL = "https://i.ibb.co/B5g000HF/apple-touch-icon.png";

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return btoa(binary);
}

function shrinkBloggerUrl(url: string): string {
  if (!url.includes("blogger.googleusercontent.com")) return url;
  if (/\/s\d+(-[cwcwhh\d]+)?\//.test(url)) {
    return url.replace(/\/s\d+(-[cwcwhh\d]+)?\//, "/s300/");
  }
  const base = url.split(/[?=]/)[0].replace(/\/$/, "");
  return `${base}=s300`;
}

function isPlaceholderCover(url: string): boolean {
  return (
    !url ||
    url.includes("MIKOROKU.png") ||
    url.includes("apple-touch-icon")
  );
}

async function toOgCoverSrc(
  coverUrl: string | null | undefined,
): Promise<string | null> {
  if (!coverUrl || !coverUrl.startsWith("http") || isPlaceholderCover(coverUrl)) {
    return null;
  }

  const candidates = [
    shrinkBloggerUrl(coverUrl),
    shrinkBloggerUrl(coverUrl).replace(/=s\d+$/, "=s200"),
    coverUrl,
  ];

  for (const url of candidates) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(url, {
        method: "GET",
        signal: controller.signal,
        headers: {
          Accept: "image/jpeg,image/png,image/webp,image/*;q=0.8",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
        redirect: "follow",
      }).finally(() => clearTimeout(timer));

      if (!res.ok) continue;
      const contentType = (res.headers.get("content-type") || "")
        .split(";")[0]
        .trim();
      if (contentType && !contentType.startsWith("image/")) continue;
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 100 || buf.byteLength > MAX_COVER_BYTES) continue;
      return `data:${contentType || "image/jpeg"};base64,${arrayBufferToBase64(buf)}`;
    } catch {
      // next
    }
  }
  return coverUrl;
}

function buildOgJsx({
  title,
  description,
  label,
  coverUrl,
}: {
  title: string;
  description: string;
  label: string;
  coverUrl?: string | null;
}) {
  const safeTitle = (title || "Mikoroku").slice(0, 64);
  const safeDesc = (description || "Baca manga di Mikoroku.").slice(0, 100);
  const hasCover =
    typeof coverUrl === "string" &&
    (coverUrl.startsWith("http") || coverUrl.startsWith("data:image/")) &&
    !isPlaceholderCover(coverUrl);

  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        position: "relative",
        overflow: "hidden",
        fontFamily: "Arial, sans-serif",
        color: "#f5f5f5",
        background: "linear-gradient(135deg, #0f1115 0%, #17141a 55%, #241018 100%)",
      }}
    >
      {/* background cover (simulasi blur: besar + gelap) */}
      {hasCover ? (
        <img
          src={coverUrl!}
          width={OG_WIDTH}
          height={OG_HEIGHT}
          alt=""
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: 0.28,
          }}
        />
      ) : null}

      {/* overlay gelap */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: "100%",
          height: "100%",
          background:
            "linear-gradient(90deg, rgba(10,10,14,0.92) 0%, rgba(10,10,14,0.75) 45%, rgba(10,10,14,0.55) 100%)",
        }}
      />

      {/* accent bar kiri */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 6,
          background: "linear-gradient(180deg, #e11d48 0%, #f59e0b 100%)",
        }}
      />

      {/* content */}
      <div
        style={{
          display: "flex",
          position: "relative",
          width: "100%",
          height: "100%",
          padding: "28px 32px",
          alignItems: "center",
          gap: 28,
        }}
      >
        {/* cover tajam kiri */}
        {hasCover ? (
          <div
            style={{
              display: "flex",
              width: COVER_W,
              height: COVER_H,
              borderRadius: 14,
              overflow: "hidden",
              border: "1px solid rgba(255,255,255,0.2)",
              boxShadow: "0 12px 32px rgba(0,0,0,0.55)",
              flexShrink: 0,
              background: "#1a1a20",
            }}
          >
            <img
              src={coverUrl!}
              width={COVER_W}
              height={COVER_H}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
        ) : null}

        {/* teks */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            height: COVER_H,
            flex: 1,
            minWidth: 0,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {/* brand */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <img
                src={FAVICON_URL}
                width={32}
                height={32}
                alt=""
                style={{ width: 32, height: 32, borderRadius: 8 }}
              />
              <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    letterSpacing: 0.8,
                    color: "#fb7185",
                  }}
                >
                  MIKOROKU
                </span>
                <span style={{ fontSize: 10, color: "rgba(255,255,255,0.5)" }}>
                  READ YOUR NEXT STORY
                </span>
              </div>
            </div>

            {/* badge */}
            <div style={{ display: "flex" }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: 0.5,
                  textTransform: "uppercase",
                  color: "#fda4af",
                  background: "rgba(225, 29, 72, 0.22)",
                  border: "1px solid rgba(251, 113, 133, 0.4)",
                  borderRadius: 999,
                  padding: "4px 10px",
                }}
              >
                {label || "Manga Chapter"}
              </span>
            </div>

            {/* title */}
            <div
              style={{
                fontSize: 28,
                fontWeight: 800,
                lineHeight: 1.15,
                color: "#fff",
                maxHeight: 72,
                overflow: "hidden",
              }}
            >
              {safeTitle}
            </div>

            {/* description */}
            <div
              style={{
                fontSize: 15,
                lineHeight: 1.35,
                color: "rgba(255,255,255,0.7)",
                maxHeight: 48,
                overflow: "hidden",
              }}
            >
              {safeDesc}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 12,
              color: "rgba(255,255,255,0.45)",
              gap: 6,
            }}
          >
            <span>mikoroku.top</span>
            <span>·</span>
            <span>Manga, manhwa & more</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function isAuthorized(request: NextRequest): boolean {
  const expected = process.env.OG_API_KEY;
  if (!expected) return false;
  const headerKey = request.headers.get("x-og-key");
  if (headerKey && headerKey === expected) return true;
  const queryKey = request.nextUrl.searchParams.get("key");
  if (queryKey && queryKey === expected) return true;
  return false;
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const title = searchParams.get("title") || "Mikoroku";
  const description =
    searchParams.get("description") || "Baca manga di Mikoroku.";
  const label = searchParams.get("label") || "Manga";
  const coverParam = searchParams.get("cover");

  let coverUrl: string | null = null;
  if (coverParam) {
    coverUrl = await toOgCoverSrc(coverParam);
  }

  try {
    return new ImageResponse(
      buildOgJsx({ title, description, label, coverUrl }),
      {
        width: OG_WIDTH,
        height: OG_HEIGHT,
        headers: {
          "Cache-Control":
            "public, s-maxage=86400, stale-while-revalidate=604800",
          "Access-Control-Allow-Origin": "*",
        },
      },
    );
  } catch (error) {
    console.error("[OG] render failed", error);
    try {
      return new ImageResponse(
        buildOgJsx({ title, description, label, coverUrl: null }),
        {
          width: OG_WIDTH,
          height: OG_HEIGHT,
          headers: {
            "Cache-Control":
              "public, s-maxage=3600, stale-while-revalidate=86400",
            "Access-Control-Allow-Origin": "*",
          },
        },
      );
    } catch {
      return new Response("OG render failed", { status: 500 });
    }
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "x-og-key, Content-Type",
    },
  });
}