import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const noto = Noto_Sans_KR({
  variable: "--font-noto-kr",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: { default: "촉보", template: "%s · 촉보" },
  description: "하루 한 번 나오는 직감형 주식 참고 리포트 (투자 권유 아님)",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${noto.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b border-line bg-white">
          <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center gap-8 px-5">
            <Link href="/" className="text-lg font-bold tracking-tight">
              촉보
            </Link>
            <nav className="flex gap-5 text-sm text-muted">
              <Link href="/" className="hover:text-ink">
                홈
              </Link>
              <span title="10단계에서 추가 예정" className="cursor-default text-muted/60">
                백테스트 (준비 중)
              </span>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-6">{children}</main>
        <footer className="border-t border-line bg-white">
          <p className="mx-auto max-w-[1200px] px-5 py-4 text-xs leading-relaxed text-muted">
            촉보는 공개 데이터와 판단 모델로 만든 참고 정보이며 투자 권유가 아닙니다. 투자 판단과 그 결과의 책임은 본인에게
            있습니다.
          </p>
        </footer>
      </body>
    </html>
  );
}
