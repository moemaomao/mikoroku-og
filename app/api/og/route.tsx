import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export const runtime = "edge";

const OG_WIDTH = 600;
const OG_HEIGHT = 315;
const COVER_W = 150;
const COVER_H = 225;
const MAX_COVER_BYTES = 400_000;
const FAVICON_URL = "https://i.ibb.co/B5g000HF/apple-touch-icon.png";

const ABSURD_FOOTERS = [
  "keep calm and horny",
  "one more chapter won't hurt",
  "touched by the plot",
  "brainrot certified",
  "this is fine. everything is fine.",
  "horny on main",
  "just one more... said 3 hours ago",
  "plot? what plot?",
  "i can quit anytime i want",
  "reading for the plot (lying)",
  "my browser history is a crime scene",
  "certified gooner material",
  "down bad and thriving",
  "this manga ruined my sleep schedule",
  "i came for the story, stayed for the thighs",
  "horny but make it literary",
  "chapter 69 hit different",
  "my soul left, my dick stayed",
  "currently experiencing plot-induced arousal",
  "read at your own risk (and arousal)",
];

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

function getRandomFooter(): string {
  const index = Math.floor(Math.random() * ABSURD_FOOTERS.length);
  return ABSURD_FOOTERS[index];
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
  // Biarkan lebih panjang supaya bisa 4-5 baris
  const safeDesc = (description || "Baca manga di Mikoroku.").slice(0, 220);
  const hasCover =
    typeof coverUrl === "string" &&
    (coverUrl.startsWith("http") || coverUrl.startsWith("data:image/")) &&
    !isPlaceholderCover(coverUrl);

  const footerText = getRandomFooter();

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
      {/* background cover */}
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
            opacity: 0.42,
          }}
        />
      ) : null}

      {/* overlay */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: "100%",
          height: "100%",
          background:
            "linear-gradient(90deg, rgba(10,10,14,0.78) 0%, rgba(10,10,14,0.55) 45%, rgba(10,10,14,0.38) 100%)",
        }}
      />

      {/* accent bar kiri */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 5,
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
          padding: "18px 22px",
          alignItems: "center",
          gap: 18,
        }}
      >
        {/* cover */}
        {hasCover ? (
          <div
            style={{
              display: "flex",
              width: COVER_W,
              height: COVER_H,
              borderRadius: 12,
              overflow: "hidden",
              border: "1px solid rgba(255,255,255,0.2)",
              boxShadow: "0 10px 24px rgba(0,0,0,0.5)",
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
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {/* brand */}
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <img
                src={FAVICON_URL}
                width={26}
                height={26}
                alt=""
                style={{ width: 26, height: 26, borderRadius: 6 }}
              />
              <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: 0.7,
                    color: "#fb7185",
                  }}
                >
                  MIKOROKU
                </span>
                <span style={{ fontSize: 9, color: "rgba(255,255,255,0.55)" }}>
                  READ YOUR NEXT STORY
                </span>
              </div>
            </div>

            {/* badge */}
            <div style={{ display: "flex" }}>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: 0.4,
                  textTransform: "uppercase",
                  color: "#fda4af",
                  background: "rgba(225, 29, 72, 0.22)",
                  border: "1px solid rgba(251, 113, 133, 0.4)",
                  borderRadius: 999,
                  padding: "3px 9px",
                }}
              >
                {label || "Manga Chapter"}
              </span>
            </div>

            {/* title */}
            <div
              style={{
                fontSize: 20,
                fontWeight: 800,
                lineHeight: 1.15,
                color: "#fff",
                maxHeight: 48,
                overflow: "hidden",
              }}
            >
              {safeTitle}
            </div>

            {/* description - sekarang lebih tinggi (4-5 baris) */}
            <div
              style={{
                fontSize: 12.5,
                lineHeight: 1.35,
                color: "rgba(255,255,255,0.75)",
                maxHeight: 85, // cukup untuk ±4-5 baris
                overflow: "hidden",
              }}
            >
              {safeDesc}
            </div>
          </div>

          {/* footer absurd */}
          <div
            style={{
              display: "flex",
              fontSize: 11,
              color: "rgba(255,255,255,0.55)",
              gap: 5,
              fontStyle: "italic",
            }}
          >
            <span>{footerText}</span>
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