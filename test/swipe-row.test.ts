import { expect, test } from "bun:test";
import { settle, tapIntent } from "../src/swipe-row";

const at = (offset: number, velocity = 0) => settle({ offset, velocity, open: 88, full: 225 });

test("a swipe settles the way iOS Mail does", () => {
  // Small moves close; past half the button stays open.
  expect(at(-30)).toBe("closed");
  expect(at(-50)).toBe("open");
  // A fling decides over the distance.
  expect(at(-20, -600)).toBe("open");
  expect(at(-80, 600)).toBe("closed");
  // A full swipe, or a hard fling past the buttons, deletes.
  expect(at(-225)).toBe("commit");
  expect(at(-120, -2400)).toBe("commit");
  expect(at(-60, -2400)).toBe("open");
});

test("a tap on a revealed button reaches it; elsewhere on an open row it only closes", () => {
  const tap = (state: Partial<Parameters<typeof tapIntent>[0]>) =>
    tapIntent({ moved: false, open: false, selecting: false, onAction: false, ...state });
  expect(tap({ open: true, onAction: true })).toBe("pass");
  expect(tap({ open: true })).toBe("close");
  expect(tap({ moved: true, open: true, onAction: true })).toBe("swallow");
  expect(tap({ selecting: true })).toBe("select");
  expect(tap({})).toBe("pass");
});
