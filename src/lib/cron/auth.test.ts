import { describe, expect, it } from "vitest";
import { isCronAuthorized } from "./auth";

describe("isCronAuthorized", () => {
  it("맞는 Bearer 토큰만 통과시킨다", () => {
    expect(isCronAuthorized("Bearer s3cret", "s3cret")).toBe(true);
    expect(isCronAuthorized("Bearer wrong", "s3cret")).toBe(false);
    expect(isCronAuthorized("s3cret", "s3cret")).toBe(false);
    expect(isCronAuthorized("Bearer s3cret ", "s3cret")).toBe(false);
  });

  it("헤더가 없으면 막는다", () => {
    expect(isCronAuthorized(null, "s3cret")).toBe(false);
  });

  it("비밀값이 설정되지 않았으면 무엇이 와도 막는다", () => {
    expect(isCronAuthorized("Bearer ", "")).toBe(false);
    expect(isCronAuthorized("Bearer undefined", undefined)).toBe(false);
  });
});
