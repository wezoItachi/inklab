import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  applicationName: 'INKLAB',
  manifest: '/site.webmanifest',
  title: 'INKLAB · Splatoon 3 配装实验室',
  description:
    '面向 Splatoon 3 玩家的非官方配装与鲑鱼跑研究工具：比较装备能力收益、关键 AP 档位、武器参数与轮换编成。',
  icons: { icon: '/favicon.svg' },
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    siteName: 'INKLAB',
    title: 'INKLAB · Splatoon 3 配装实验室',
    description:
      '非官方 Splatoon 3 玩家研究工具：比较装备能力收益、关键 AP 档位、来源可追溯的武器参数与鲑鱼跑轮换编成。',
  },
  twitter: {
    card: 'summary',
    title: 'INKLAB · Splatoon 3 配装实验室',
    description:
      '非官方 Splatoon 3 玩家研究工具：比较装备能力收益、关键 AP 档位、来源可追溯的武器参数与鲑鱼跑轮换编成。',
  },
  formatDetection: {
    telephone: false,
    address: false,
    email: false,
  },
};

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#6d4aff',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">
        <noscript>
          <p className="javascript-required">
            INKLAB 的配装计算、栏目切换与本地保存需要浏览器启用
            JavaScript；工具不会因此自动上传配装或个人信息。
          </p>
        </noscript>
        {children}
      </body>
    </html>
  );
}
