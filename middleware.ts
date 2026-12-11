export const config = {
  matcher: '/(.*)',
};

export default function middleware(request: Request) {
  const url = new URL(request.url);

  // ١. ڕێگەدان بە پەڕەی ئەدمین (?admin) لە هەموو شوێنێکی جیهانەوە
  if (url.searchParams.has('admin')) {
    return;
  }

  // ٢. ڕێگەدان بە فایلە تەکنیکییەکانی ناو سایت (ستایل، فۆنت، ئایکۆن) بۆ ئەوەی پەڕەی ئەدمین تێکنەچێت
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.ico')
  ) {
    return;
  }

  // ٣. پشکنینی وڵاتی سەردانیکەر لە ڕێگەی Vercel
  const country = request.headers.get('x-vercel-ip-country') || 'IQ';

  // ٤. بلۆککردنی هەموو سەردانیکەرانی دەرەوەی عێراق (IQ)
  if (country !== 'IQ') {
    return new Response(
      `<!DOCTYPE html>
      <html lang="ku" dir="rtl">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>بەردەست نییە</title>
        <style>
          body {
            background: #0f172a;
            color: #f8fafc;
            font-family: system-ui, sans-serif;
            display: flex;
            align-items: center;
            justify-content: center;
            height: 100vh;
            margin: 0;
            text-align: center;
            padding: 20px;
          }
          .box {
            background: #1e293b;
            padding: 32px;
            border-radius: 16px;
            border: 1px solid rgba(255,255,255,0.1);
            max-width: 400px;
          }
          h1 { color: #c6f432; font-size: 22px; margin-bottom: 12px; }
          p { color: #94a3b8; font-size: 15px; line-height: 1.6; }
        </style>
      </head>
      <body>
        <div class="box">
          <h1>ببوورە، پەخشەکە بەردەست نییە</h1>
          <p>ئەم ماڵپەڕە تەنها لە ناوخۆی هەرێمی کوردستان و عێراق کار دەکات.</p>
        </div>
      </body>
      </html>`,
      {
        status: 403,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      }
    );
  }
}
