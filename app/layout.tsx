import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const protocol = headerList.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const base = new URL(`${protocol}://${host}`);
  return {
    metadataBase: base,
    title: "财富公式｜一个公式，读懂一生投资",
    description: "用可互动财富计算器探索复利、定投、储蓄率、资产配置与财务自由。",
    openGraph: { title: "财富公式", description: "大道至简，财富有迹可循。", type: "website", images: [{ url: "/og.png", width: 1536, height: 1024, alt: "财富公式互动投资知识网站" }] },
    twitter: { card: "summary_large_image", title: "财富公式", description: "一个公式，读懂一生投资", images: ["/og.png"] },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
