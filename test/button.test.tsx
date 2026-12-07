import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, expect, jest, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "../src/button";
import { NavButton } from "../src/page-layout";
import { PageHeader } from "../src/page-header";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

async function mount() {
  const [{ act }, { createRoot }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
  ]);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  return {
    act,
    host,
    render: (node: React.ReactNode) => act(() => root.render(node)),
    advance: (ms: number) => act(() => void jest.advanceTimersByTime(ms)),
    press: () => act(() => host.querySelector("button")?.click()),
    spinner: () => host.querySelector("[data-slot=spinner]") !== null,
    unmount: () => act(() => root.unmount()),
  };
}

test("server HTML of a pending button has no spinner, and the button is not dimmed", () => {
  const html = renderToStaticMarkup(<Button pending>儲存</Button>);
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain('aria-disabled="true"');
  expect(html).not.toContain(" disabled=");
  expect(html).not.toContain("animate-spin");
});

test("a pending button ignores presses at once; its spinner waits 300 ms (§6.1)", async () => {
  jest.useFakeTimers();
  try {
    const ui = await mount();
    let presses = 0;
    const draw = (pending: boolean) =>
      ui.render(
        <Button pending={pending} onClick={() => void presses++}>
          儲存
        </Button>,
      );
    await draw(false);
    await ui.press();
    expect(presses).toBe(1);
    // Fast: done within 300 ms, never a spinner.
    await draw(true);
    await ui.press();
    expect(presses).toBe(1);
    await ui.advance(299);
    expect(ui.spinner()).toBe(false);
    await draw(false);
    await ui.advance(500);
    expect(ui.spinner()).toBe(false);
    // Slow: the spinner shows at 300 ms.
    await draw(true);
    await ui.advance(300);
    expect(ui.spinner()).toBe(true);
    await ui.unmount();
  } finally {
    jest.useRealTimers();
  }
});

test("an onClick that returns a promise keeps the button pending until it settles", async () => {
  jest.useFakeTimers();
  try {
    const ui = await mount();
    let presses = 0;
    let finish = () => {};
    await ui.render(
      <Button
        onClick={() => {
          presses++;
          return new Promise<void>((resolve) => (finish = resolve));
        }}
      >
        送出
      </Button>,
    );
    // A double press before any re-render still runs the action once.
    await ui.act(() => {
      ui.host.querySelector("button")?.click();
      ui.host.querySelector("button")?.click();
    });
    expect(presses).toBe(1);
    expect(ui.host.querySelector("button")?.getAttribute("aria-busy")).toBe("true");
    await ui.advance(300);
    expect(ui.spinner()).toBe(true);
    await ui.act(async () => finish());
    await ui.advance(300);
    expect(ui.spinner()).toBe(false);
    expect(ui.host.querySelector("button")?.hasAttribute("aria-busy")).toBe(false);
    await ui.press();
    expect(presses).toBe(2);
    await ui.unmount();
  } finally {
    jest.useRealTimers();
  }
});

test("NavButton: busy blocks presses at once, greys only after 300 ms", async () => {
  jest.useFakeTimers();
  try {
    const ui = await mount();
    let presses = 0;
    await ui.render(
      <NavButton busy onClick={() => void presses++}>
        儲存
      </NavButton>,
    );
    await ui.press();
    expect(presses).toBe(0);
    expect(ui.host.querySelector("button")?.disabled).toBe(false);
    await ui.advance(300);
    expect(ui.host.querySelector("button")?.disabled).toBe(true);
    expect(ui.spinner()).toBe(true);
    await ui.unmount();
  } finally {
    jest.useRealTimers();
  }
});

test("PageHeader: a background refresh shows its spinner only past 300 ms", async () => {
  jest.useFakeTimers();
  try {
    const ui = await mount();
    const visible = () =>
      [...ui.host.querySelectorAll(".animate-spin")].some(
        (e) => !e.closest(".invisible") && !e.classList.contains("invisible"),
      );
    const draw = (refreshing: boolean) =>
      ui.render(<PageHeader title="成員" refreshing={refreshing} />);
    // A cached page revisited: its refresh is done within 300 ms, no spinner at all.
    await draw(true);
    expect(visible()).toBe(false);
    await ui.advance(250);
    await draw(false);
    await ui.advance(500);
    expect(visible()).toBe(false);
    // A slow refresh: the spinner shows at 300 ms.
    await draw(true);
    await ui.advance(300);
    expect(visible()).toBe(true);
    await ui.unmount();
  } finally {
    jest.useRealTimers();
  }
});
