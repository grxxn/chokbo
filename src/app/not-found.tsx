import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-lg font-bold">찾는 페이지가 없어요</h1>
      <p className="mt-2 text-sm text-muted">촉보는 시가총액 상위 종목만 리포트를 만듭니다.</p>
      <Link href="/" className="mt-5 inline-block rounded-lg bg-accent px-4 py-2 text-sm text-white">
        홈으로
      </Link>
    </div>
  );
}
