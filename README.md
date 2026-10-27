# Mikoroku OG Service (Vercel)

Microservice generate Open Graph image untuk mikoroku.top.

## Deploy ke Vercel

1. Push folder ini ke GitHub (repo baru, mis. `mikoroku-og`).
2. Import di [vercel.com/new](https://vercel.com/new).
3. Tambah Environment Variable:
   - Name: `OG_API_KEY`
   - Value: string rahasia panjang (sama dengan yang dipakai di Cloudflare Workers)
4. Deploy.

URL contoh: `https://mikoroku-og.vercel.app/api/og`

## Test manual

```bash
curl -H "x-og-key: RAHASIA_KAMU" \
  "https://mikoroku-og.vercel.app/api/og?title=Test&description=Hello&label=Manga%20Chapter" \
  -o test.png
```

## Query params

| Param         | Wajib | Keterangan              |
|---------------|-------|-------------------------|
| title         | tidak | Judul (max ~72 char)    |
| description   | tidak | Deskripsi singkat       |
| label         | tidak | Badge (default Manga)   |
| cover         | tidak | URL cover http(s)       |
| key           | alt   | Bisa di query sebagai alternatif header x-og-key |

## Local development

```bash
npm install
# set OG_API_KEY di .env.local
echo "OG_API_KEY=dev-secret" > .env.local
npm run dev
```

Lalu test:

```bash
curl -H "x-og-key: dev-secret" \
  "http://localhost:3000/api/og?title=Test&description=Hello" \
  -o test.png
```
