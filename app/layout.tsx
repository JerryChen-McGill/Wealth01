import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const publicBase = isGitHubPages
  ? "https://jerrychen-mcgill.github.io/Wealth01"
  : "https://wealth-formula-cn.jerry723638.chatgpt.site";

export const metadata: Metadata = {
  metadataBase: new URL(publicBase),
  title: "财富公式｜一个公式，读懂一生投资",
  description: "用可互动财富计算器探索复利、定投、储蓄率、资产配置与财务自由。",
  openGraph: {
    title: "财富公式",
    description: "大道至简，财富有迹可循。",
    type: "website",
    url: publicBase,
    images: [
      {
        url: `${publicBase}/og.png`,
        width: 1536,
        height: 1024,
        alt: "财富公式互动投资知识网站",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "财富公式",
    description: "一个公式，读懂一生投资",
    images: [`${publicBase}/og.png`],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        {children}
        <Script async src="https://www.googletagmanager.com/gtag/js?id=G-7DH4H5N1Y9" strategy="afterInteractive" />
        <Script id="google-analytics" strategy="afterInteractive">{`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'G-7DH4H5N1Y9');
        `}</Script>
      </body>
    </html>
  );
}
