"use client";

import { useEffect } from "react";
import { pushRecent } from "./recent";

/** 종목 리포트를 열면 최근 본 종목에 남긴다 */
export function RememberStock({ code, name }: { code: string; name: string }) {
  useEffect(() => pushRecent({ code, name }), [code, name]);
  return null;
}
