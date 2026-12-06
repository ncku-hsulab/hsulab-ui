import { expect, test } from "bun:test";
import type { NavigationMotion } from "../src/navigation/history";
import { NAVIGATION_FRESH_MS, stageKeyframes, stageMotion } from "../src/navigation/stage-motion";

const nav = (over: Partial<NavigationMotion>): NavigationMotion => ({
  kind: "push",
  animate: true,
  direction: 0,
  seq: 2,
  at: 1000,
  ...over,
});
const shown = { key: "list", depth: 0, seq: 1 };
const at = { now: 1100 };

test("deeper is forward, shallower back, same depth a sibling", () => {
  expect(stageMotion(shown, { key: "a", depth: 1 }, nav({}), at)).toBe("forward");
  expect(stageMotion({ ...shown, depth: 1 }, { key: "list", depth: 0 }, nav({}), at)).toBe("back");
  expect(stageMotion(shown, { key: "b", depth: 0 }, nav({}), at)).toBe("sibling");
  expect(stageMotion(shown, { key: "b", depth: 0 }, nav({ kind: "replace" }), at)).toBe("sibling");
});

test("the app's own back to a page at the same depth still reads as back", () => {
  const back = nav({ kind: "traverse", direction: -1 });
  expect(stageMotion(shown, { key: "b", depth: 0 }, back, at)).toBe("back");
});

test("first load, browser traverse and reduced motion are still", () => {
  expect(
    stageMotion(shown, { key: "a", depth: 1 }, nav({ kind: "initial", animate: false }), at),
  ).toBe("still");
  const browser = nav({ kind: "traverse", animate: false, direction: -1 });
  expect(stageMotion({ ...shown, depth: 1 }, { key: "list", depth: 0 }, browser, at)).toBe("still");
  expect(stageMotion(shown, { key: "a", depth: 1 }, nav({}), { ...at, reduced: true })).toBe(
    "still",
  );
});

test("a change no navigation caused is still (data, a rename, a breakpoint)", () => {
  // The stage already changed for this navigation.
  expect(stageMotion({ ...shown, seq: 2 }, { key: "a", depth: 1 }, nav({}), at)).toBe("still");
  // Long after the navigation.
  expect(
    stageMotion(shown, { key: "a", depth: 1 }, nav({}), { now: 1000 + NAVIGATION_FRESH_MS + 1 }),
  ).toBe("still");
});

test("keyframes end at the view's own style; still has none", () => {
  expect(stageKeyframes("still")).toBeNull();
  for (const kind of ["forward", "back", "sibling"] as const) {
    const frames = stageKeyframes(kind)!;
    expect(frames.at(-1)).toEqual({ opacity: 1, transform: "none" });
  }
  expect(stageKeyframes("forward", true)).toEqual([{ opacity: 0 }, { opacity: 1 }]);
});
