import { afterEach, beforeEach, expect, jest, test } from "bun:test";
import {
  createIntentGate,
  createPendingGate,
  INTENT_HOVER_MS,
  LOADING_DELAY_MS,
  LOADING_MIN_MS,
  placeholderVisible,
  type PendingPhase,
} from "../src/lib/pending";

// Fake timers drive both setTimeout and Date.now, so the gate's own clock advances with them.
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

function gate() {
  const phases: PendingPhase[] = [];
  const own = createPendingGate({ onChange: (phase) => phases.push(phase) });
  return { own, phases, visible: () => placeholderVisible(own.phase()) };
}

test("the timing is 300 ms before a placeholder and 300 ms at least once shown", () => {
  expect(LOADING_DELAY_MS).toBe(300);
  expect(LOADING_MIN_MS).toBe(300);
});

test("a load that ends within the delay never shows a placeholder", () => {
  const { own, phases, visible } = gate();
  own.set(true);
  jest.advanceTimersByTime(LOADING_DELAY_MS - 1);
  expect(visible()).toBe(false);
  own.set(false);
  jest.advanceTimersByTime(1000);
  expect(phases).toEqual(["waiting", "idle"]);
});

test("a slow load shows the placeholder after the delay and holds it for the minimum", () => {
  const { own, phases, visible } = gate();
  own.set(true);
  jest.advanceTimersByTime(LOADING_DELAY_MS);
  expect(own.phase()).toBe("shown");
  // Done 50 ms after it appeared: it stays the remaining 250 ms.
  jest.advanceTimersByTime(50);
  own.set(false);
  expect(own.phase()).toBe("holding");
  expect(visible()).toBe(true);
  jest.advanceTimersByTime(LOADING_MIN_MS - 51);
  expect(visible()).toBe(true);
  jest.advanceTimersByTime(1);
  expect(own.phase()).toBe("idle");
  expect(phases).toEqual(["waiting", "shown", "holding", "idle"]);
});

test("a placeholder shown longer than the minimum leaves at once", () => {
  const { own, phases } = gate();
  own.set(true);
  jest.advanceTimersByTime(LOADING_DELAY_MS + LOADING_MIN_MS + 200);
  own.set(false);
  expect(phases).toEqual(["waiting", "shown", "idle"]);
});

test("pending again during the hold keeps the placeholder without a blink", () => {
  const { own, phases } = gate();
  own.set(true);
  jest.advanceTimersByTime(LOADING_DELAY_MS + 10);
  own.set(false);
  own.set(true);
  jest.advanceTimersByTime(5000);
  expect(own.phase()).toBe("shown");
  expect(phases).toEqual(["waiting", "shown", "holding", "shown"]);
});

test("repeated pending signals do not restart the delay; dispose stops the timers", () => {
  const { own, phases } = gate();
  own.set(true);
  jest.advanceTimersByTime(200);
  own.set(true);
  jest.advanceTimersByTime(100);
  expect(own.phase()).toBe("shown");
  const second = gate();
  second.own.set(true);
  second.own.dispose();
  jest.advanceTimersByTime(1000);
  expect(second.phases).toEqual(["waiting"]);
  expect(phases).toEqual(["waiting", "shown"]);
});

test("a press prefetches at once; a hover only after it stays", () => {
  const calls: string[] = [];
  const intent = createIntentGate(() => calls.push("go"));
  intent.hover();
  jest.advanceTimersByTime(INTENT_HOVER_MS - 1);
  expect(calls).toEqual([]);
  intent.leave();
  jest.advanceTimersByTime(1000);
  expect(calls).toEqual([]);
  intent.hover();
  jest.advanceTimersByTime(INTENT_HOVER_MS);
  expect(calls).toEqual(["go"]);
  // The press that follows the hover does not fetch again.
  intent.press();
  expect(calls).toEqual(["go"]);
  // A new intent after leaving does.
  intent.leave();
  intent.press();
  expect(calls).toEqual(["go", "go"]);
});

test("a press during a hover's dwell fetches once, now", () => {
  const calls: number[] = [];
  const intent = createIntentGate(() => calls.push(Date.now()));
  intent.hover();
  jest.advanceTimersByTime(20);
  intent.press();
  jest.advanceTimersByTime(1000);
  expect(calls.length).toBe(1);
});
