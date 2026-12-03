import Link from "next/link";
import { Choki } from "./_components/Choki";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center py-20 text-center">
      <Choki mood="unsure" size={96} />
      <h1 className="mt-4 font-display text-[28px]">취재한 적 없는 페이지예요</h1>
      <p className="mt-2 text-sm text-muted">촉보는 시가총액 상위 종목과 해외주식 ETF만 리포트를 만들어요.</p>
      <Link href="/" className="mt-5 inline-block rounded-xl border-2 border-ink bg-news px-4 py-2 text-sm font-bold text-white shadow-pop-sm">
        오늘의 소식으로
      </Link>
    </div>
  );
}
