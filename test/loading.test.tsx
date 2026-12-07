import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, expect, jest, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PageState } from "../src/loading";
import { ListSkeleton, RowSkeleton, StatSkeleton, clampRows } from "../src/skeleton";
import { row } from "../src/tokens";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

const skeleton = <ListSkeleton rows={4} variant="profile" />;

test("server HTML of a pending page has the frame's slot but no placeholder", () => {
  const html = renderToStaticMarkup(<PageState status="loading" skeleton={skeleton} />);
  expect(html).toContain('aria-busy="true"');
  expect(html).not.toContain("bg-placeholder");
  expect(html).not.toContain("opacity:0");
});

test("ready content renders as is, without a fade, when it was there at once", () => {
  const html = renderToStaticMarkup(
    <PageState status="ready" skeleton={skeleton}>
      <p>內容</p>
    </PageState>,
  );
  expect(html).toContain("<p>內容</p>");
  expect(html).not.toContain("hsl-fade");
});

test("an error is one row with what happened and one action (§6 level 3)", () => {
  const html = renderToStaticMarkup(
    <PageState
      status="error"
      message="清單暫時無法讀取。"
      onRetry={() => {}}
      skeleton={skeleton}
    />,
  );
  expect(html).toContain('role="alert"');
  expect(html).toContain("清單暫時無法讀取。");
  expect(html.match(/<button/g)?.length).toBe(1);
  expect(html).toContain("再試一次");
});

test("placeholders are built from the rows' own box and are quiet (no pulse)", () => {
  const html = renderToStaticMarkup(<RowSkeleton leading="icon" detail chevron />);
  expect(html).toContain(row.body.replaceAll("&", "&amp;"));
  expect(html).toContain(row.pad);
  expect(html).not.toContain("animate-pulse");
  expect(html).not.toContain("animate-");
  const list = renderToStaticMarkup(<ListSkeleton rows={20} variant="navigation" caption />);
  expect(list.match(/<li/g)?.length).toBe(8);
  expect(clampRows(0)).toBe(1);
  expect(
    renderToStaticMarkup(<StatSkeleton count={3} meter />).match(/group-surface/g)?.length,
  ).toBe(3);
});

test("in the browser: fast loads show nothing; slow ones show, hold, then fade content in", async () => {
  const [{ act }, { createRoot }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
  ]);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  try {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const render = (status: "loading" | "ready") =>
      act(() =>
        root.render(
          <PageState status={status} skeleton={skeleton}>
            {status === "ready" && <p id="content">內容</p>}
          </PageState>,
        ),
      );
    const placeholder = () => host.querySelector(".bg-placeholder") !== null;
    const advance = (ms: number) => act(() => void jest.advanceTimersByTime(ms));

    // Fast: ready at 200 ms, no placeholder ever, no fade.
    await render("loading");
    await advance(200);
    expect(placeholder()).toBe(false);
    await render("ready");
    expect(host.querySelector("#content")).not.toBeNull();
    expect(host.querySelector(".hsl-fade")).toBeNull();
    await act(() => root.unmount());

    // Slow: placeholder at 300 ms; ready at 350 ms; content only at 600 ms, fading in.
    const second = createRoot(host);
    const renderSecond = (status: "loading" | "ready") =>
      act(() =>
        second.render(
          <PageState status={status} skeleton={skeleton}>
            {status === "ready" && <p id="content">內容</p>}
          </PageState>,
        ),
      );
    await renderSecond("loading");
    await advance(299);
    expect(placeholder()).toBe(false);
    await advance(1);
    expect(placeholder()).toBe(true);
    await advance(50);
    await renderSecond("ready");
    expect(placeholder()).toBe(true);
    expect(host.querySelector("#content")).toBeNull();
    await advance(249);
    expect(placeholder()).toBe(true);
    await advance(1);
    expect(placeholder()).toBe(false);
    expect(host.querySelector("#content")?.parentElement?.className).toContain("hsl-fade");
    await act(() => second.unmount());
  } finally {
    jest.useRealTimers();
  }
});

test("inside a group: rows only, the caption stays, rows that replace a placeholder fade", async () => {
  const [{ act }, { createRoot }, { Section, ValueRow }, { RowSkeleton }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("../src/list"),
    import("../src/skeleton"),
  ]);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  try {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const render = (status: "loading" | "ready" | "error") =>
      act(() =>
        root.render(
          <Section caption="成員">
            <PageState status={status} skeleton={<RowSkeleton leading="avatar" />}>
              {status === "ready" && <ValueRow label="王小明" />}
            </PageState>
          </Section>,
        ),
      );
    const list = () => host.querySelector("ul")!;
    const onlyItems = () => [...list().children].every((child) => child.tagName === "LI");
    await render("loading");
    expect(host.querySelector("h2")?.textContent).toBe("成員");
    expect(onlyItems()).toBe(true);
    expect(host.querySelector(".bg-placeholder")).toBeNull();
    await act(() => void jest.advanceTimersByTime(300));
    expect(host.querySelector(".bg-placeholder")?.closest("li")?.className).toContain("hsl-fade");
    await render("ready");
    await act(() => void jest.advanceTimersByTime(300));
    expect(onlyItems()).toBe(true);
    expect(list().textContent).toContain("王小明");
    expect(list().querySelector("li")?.className).toContain("hsl-fade");
    await render("error");
    expect(list().querySelector("li[role=alert]")).not.toBeNull();
    expect(list().querySelector(".group-surface")).toBeNull();
    await act(() => root.unmount());
  } finally {
    jest.useRealTimers();
  }
});

test("useContentSwap: holds a shown placeholder its minimum, then fades; fast swaps stay still", async () => {
  const [{ act }, { createRoot }, { useContentSwap }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("../src/loading"),
  ]);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  try {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    function Probe({ pending }: { pending: boolean }) {
      const swap = useContentSwap(pending);
      return <p data-hold={String(swap.hold)} data-fade={swap.fade ?? ""} />;
    }
    const render = (pending: boolean) => act(() => root.render(<Probe pending={pending} />));
    const state = () => host.querySelector("p")!;
    await render(true);
    await act(() => void jest.advanceTimersByTime(100));
    await render(false);
    expect(state().dataset.hold).toBe("false");
    expect(state().dataset.fade).toBe("");
    await render(true);
    await act(() => void jest.advanceTimersByTime(320));
    await render(false);
    expect(state().dataset.hold).toBe("true");
    await act(() => void jest.advanceTimersByTime(300));
    expect(state().dataset.hold).toBe("false");
    expect(state().dataset.fade).toBe("hsl-fade");
    await act(() => root.unmount());
  } finally {
    jest.useRealTimers();
  }
});

test("a page that arrives while its Suspense placeholder shows takes over without a gap", async () => {
  const [{ act }, { createRoot }, { DelayedFallback }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("../src/loading"),
  ]);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  try {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const placeholder = () => host.querySelector(".bg-placeholder") !== null;
    await act(() => root.render(<DelayedFallback>{skeleton}</DelayedFallback>));
    await act(() => void jest.advanceTimersByTime(350));
    expect(placeholder()).toBe(true);
    // The code arrived; the data is still loading: the page's placeholder is there at once.
    await act(() => root.render(<PageState status="loading" skeleton={skeleton} />));
    expect(placeholder()).toBe(true);
    await act(() =>
      root.render(
        <PageState status="ready" skeleton={skeleton}>
          <p id="content">內容</p>
        </PageState>,
      ),
    );
    // The placeholder keeps its minimum (counted from the fallback's), then the content fades in.
    await act(() => void jest.advanceTimersByTime(300));
    expect(host.querySelector("#content")?.parentElement?.className).toContain("hsl-fade");
    await act(() => root.unmount());
  } finally {
    jest.useRealTimers();
  }
});
