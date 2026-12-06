import { describe, expect, test } from "bun:test";
import { formatDay, formatRange, formatTime } from "../src/lib/format";

// Local times (the formatter reads the device's zone, like the person sees it).
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi);
const now = at(2026, 12, 6, 12);

describe("formatRange", () => {
  test("the same day keeps one date", () => {
    expect(formatRange(at(2026, 12, 7, 21), at(2026, 12, 7, 23, 30), { now })).toBe(
      "12/7 21:00–23:30",
    );
  });
  test("a night into the next morning leaves out the second date", () => {
    expect(formatRange(at(2026, 12, 7, 21), at(2026, 12, 8, 1), { now })).toBe("12/7 21:00–01:00");
  });
  test("a longer range across days shows both dates", () => {
    expect(formatRange(at(2026, 12, 7, 21), at(2026, 12, 8, 9), { now })).toBe(
      "12/7 21:00–12/8 09:00",
    );
    expect(formatRange(at(2026, 12, 7, 9), at(2026, 12, 9, 9), { now })).toBe(
      "12/7 09:00–12/9 09:00",
    );
  });
  test("whole days show only the days, the end exclusive", () => {
    expect(formatRange(at(2026, 12, 7), at(2026, 12, 9), { now })).toBe("12/7–12/8");
    expect(formatRange(at(2026, 12, 7), at(2026, 12, 8), { now })).toBe("12/7");
  });
  test("another year shows the year on both ends", () => {
    expect(formatRange(at(2026, 12, 31, 22), at(2027, 1, 1, 2), { now })).toBe(
      "2026/12/31 22:00–02:00",
    );
    expect(formatRange(at(2027, 1, 3, 9), at(2027, 1, 3, 10), { now })).toBe(
      "2027/1/3 09:00–10:00",
    );
  });
  test("an open end and a bad end", () => {
    expect(formatRange(at(2026, 12, 7, 21), null, { now })).toBe("12/7 21:00 起");
    expect(formatRange(at(2026, 12, 7, 21), at(2026, 12, 7, 20), { now })).toBe("12/7 21:00");
    expect(formatRange("nope", null, { now })).toBe("—");
  });
});

test("formatDay and formatTime", () => {
  expect(formatDay(at(2026, 3, 9), now)).toBe("3/9");
  expect(formatDay(at(2025, 3, 9), now)).toBe("2025/3/9");
  expect(formatTime(at(2026, 3, 9, 7, 5))).toBe("07:05");
});
