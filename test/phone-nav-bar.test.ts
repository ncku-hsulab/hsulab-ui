import { expect, test } from "bun:test";
import { placeTitle } from "../src/phone-nav-bar";

// Leading widths, widest first: the full name, 返回, then ‹ alone (BACK_CHROME, BACK_CHEVRON).
const leading = [123, 72, 36];
const bar = (inner: number, trailing: number, title: number) =>
  placeTitle({ inner, padLeft: 16, leading, trailing, title });

test("the title is centred, and the back link gives way first", () => {
  // Room for the full name on both sides: centred, nothing shrinks.
  expect(bar(968, 230, 100)).toEqual({ chosen: 0, left: null, maxWidth: 968 - 2 * 238 });
  // The full name would push the title off centre, 返回 keeps it centred.
  expect(bar(343, 60, 100)).toEqual({ chosen: 1, left: null, maxWidth: 343 - 2 * 80 });
});

test("without room to centre, the back link shortens before the title is truncated", () => {
  // 375 px with a wide trailing edge: 返回 fits beside a 96 px title minimum, so the title starts after it.
  const placed = placeTitle({ inner: 359, padLeft: 16, leading, trailing: 150, title: 400 });
  expect(placed.chosen).toBe(1);
  expect(placed.left).toBe(16 + 72 + 8);
  expect(placed.maxWidth).toBe(359 - 72 - 150 - 16);
});

test("the last candidate is ‹ alone when even 返回 leaves the title too little room", () => {
  const placed = placeTitle({ inner: 343, padLeft: 16, leading, trailing: 230, title: 100 });
  expect(placed.chosen).toBe(2);
  expect(placed.left).toBe(16 + 36 + 8);
  expect(placed.maxWidth).toBe(343 - 36 - 230 - 16);
});

test("no title: the widest back link that clears the trailing buttons", () => {
  expect(bar(968, 230, 0)).toEqual({ chosen: 0, left: null, maxWidth: 968 - 123 - 230 - 16 });
  expect(bar(343, 230, 0)).toEqual({ chosen: 1, left: null, maxWidth: 343 - 72 - 230 - 16 });
});
