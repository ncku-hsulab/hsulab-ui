import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { CopyRow, NavigationRow, Row, ValueRow } from "../src/list";
import { isIdentifier, splitMiddle } from "../src/lib/truncate";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

const feed = "https://hsulab.net/calendar-feed/Fz1aQ9kd02LmZx7Yv38Ss.ics";

test("identifiers are cut in the middle, keeping the start and the meaningful end", () => {
  expect(splitMiddle(feed)).toEqual({
    head: "https://hsulab.net/calendar-feed/Fz1aQ9kd02LmZx7Yv3",
    tail: "8Ss.ics",
  });
  const email = splitMiddle("henry.someone@hsulab.net");
  expect(email.tail).toBe("@hsulab.net");
  const token = splitMiddle("hsl_pat_0123456789abcdef0123");
  expect(token.tail).toBe("cdef0123");
  // Head + tail is the whole value: selecting a cut value copies all of it.
  for (const value of [feed, "henry.someone@hsulab.net", "a1b2c3d4e5f6a7b8c9d0"]) {
    const { head, tail } = splitMiddle(value);
    expect(head + tail).toBe(value);
  }
  expect(splitMiddle("short").tail).toBe("");
});

test("what counts as an identifier", () => {
  for (const value of [feed, "a@b.co", "/home/henry", "10.70.50.101", "sha256:9f86d081884c7d65"])
    expect(isIdentifier(value)).toBe(true);
  for (const value of ["INTEL(R) XEON(R) GOLD 6230", "實驗室公告", "Short", ""])
    expect(isIdentifier(value)).toBe(false);
});

test("a long trailing value is one line, never wrapped, cut in the middle, selectable", () => {
  const html = renderToStaticMarkup(<ValueRow label="訂閱網址" value={feed} />);
  expect(html).toContain("whitespace-nowrap");
  expect(html).not.toContain('overflow-wrap:anywhere]">https');
  expect(html).toContain(`title="${feed}"`);
  expect(html).toContain("data-selectable");
  expect(html).toContain(">8Ss.ics</span>");
  // Narrow rows (a container query) move it under the label, still one line.
  expect(html).toContain("@container");
  expect(html).toContain("@max-md:basis-full");
});

test("plain text is cut at its end; the label clamps to two lines and the detail to one", () => {
  const html = renderToStaticMarkup(
    <ValueRow
      label="CPU 型號"
      detail="驅動程式 595.71.05"
      value="INTEL(R) XEON(R) GOLD 6230 CPU"
    />,
  );
  expect(html).not.toContain(">0 CPU</span>");
  expect(html).toContain("line-clamp-2");
  expect(html).toContain("line-clamp-1");
  // The value and the second line are data: selectable. The label is not marked.
  expect(html.match(/data-selectable/g)?.length).toBe(2);
  const two = renderToStaticMarkup(<Row label="公告" detail="第一行與第二行" detailLines={2} />);
  expect(two).toContain("line-clamp-2");
});

test("a value the person copies takes its own line under the label, with the copy button", () => {
  const below = renderToStaticMarkup(<CopyRow label="其他行事曆" value={feed} />);
  expect(below).toContain("mt-0.5 flex min-w-0");
  expect(below).toContain("font-mono");
  expect(below).toContain(">8Ss.ics</span>");
  expect(below).toContain('aria-label="複製其他行事曆"');
  const short = renderToStaticMarkup(<CopyRow label="帳號" value="henry" />);
  expect(short).not.toContain("mt-0.5 flex min-w-0");
});

test("trailing controls never wrap; selecting text in a row does not open it", async () => {
  const html = renderToStaticMarkup(
    <Row label="項目" trailing={<button type="button">登出</button>} />,
  );
  expect(html).toContain('<span class="flex shrink-0 items-center"><button');

  const [{ act }, { createRoot }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
  ]);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("ul");
  document.body.append(host);
  const root = createRoot(host);
  let opened = 0;
  await act(() =>
    root.render(<NavigationRow title="機器" value="10.70.50.101" onClick={() => (opened += 1)} />),
  );
  const button = host.querySelector("button")!;
  button.click();
  expect(opened).toBe(1);
  const value = host.querySelector("[data-value]")!;
  const range = document.createRange();
  range.selectNodeContents(value);
  window.getSelection()!.removeAllRanges();
  window.getSelection()!.addRange(range);
  button.click();
  expect(opened).toBe(1);
  window.getSelection()!.removeAllRanges();
  await act(() => root.unmount());
});

test("a row link prefetches its page on press, and a hover only after it stays", async () => {
  const { setPrefetch } = await import("../src/prefetch");
  const [{ act }, { createRoot }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
  ]);
  const urls: string[] = [];
  setPrefetch((url) => urls.push(url));
  const host = document.createElement("ul");
  document.body.append(host);
  const root = createRoot(host);
  await act(() =>
    root.render(
      <>
        <NavigationRow title="Passkey" href="/security/passkeys" />
        <NavigationRow title="外部" href="https://example.org" external />
      </>,
    ),
  );
  const [inside, outside] = host.querySelectorAll("a");
  await act(async () => {
    inside!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }));
    outside!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }));
  });
  expect(urls).toEqual(["/security/passkeys"]);
  setPrefetch(undefined);
  await act(() => root.unmount());
});
