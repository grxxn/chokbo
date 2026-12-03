import type { Metadata } from "next";
import { Jua, Noto_Sans_KR } from "next/font/google";
import Link from "next/link";
import { Choki } from "./_components/Choki";
import "./globals.css";

const noto = Noto_Sans_KR({
  variable: "--font-noto-kr",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const jua = Jua({
  variable: "--font-jua",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: { default: "촉보", template: "%s · 촉보" },
  description: "촉보 기자 촉이가 하루 한 번 전하는 주식 참고 소식 (투자 권유 아님)",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${noto.variable} ${jua.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b-2 border-ink bg-white">
          <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-6 px-5">
            <Link href="/" className="flex items-center gap-2" aria-label="촉보 홈">
              <Choki size={36} effects={false} />
              <span className="font-display text-[26px] leading-none">촉보</span>
              <span className="rounded bg-news px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white">NEWS</span>
            </Link>
            <nav className="flex gap-5 text-sm">
              <Link href="/" className="font-bold hover:text-news">
                오늘의 소식
              </Link>
              <span title="10단계에서 추가 예정" className="hidden cursor-default text-muted sm:inline">
                백테스트 (준비 중)
              </span>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 py-7">{children}</main>
        <footer className="border-t-2 border-dashed border-line">
          <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-5 py-5">
            <Choki mood="calm" size={32} effects={false} />
            <p className="text-xs leading-relaxed text-muted">
              촉이는 기자지 투자 상담사가 아니에요. 촉보는 공개 데이터와 판단 모델로 만든 참고 정보이며 투자 권유가 아닙니다. 투자
              판단과 그 결과의 책임은 본인에게 있습니다.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
