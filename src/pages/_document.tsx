import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta charSet="UTF-8" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <meta name="theme-color" content="#15161a" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
        {/* 字體改由 next/font 自架（見 pages/_app.tsx 的 Geist / Geist Mono），
            Material Symbols 也一併移除 —— 行銷頁的圖示全部換成 lucide-react，
            站上已無 .material-symbols-outlined 用法。省下三個外部 CSS 往返。 */}
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
} 