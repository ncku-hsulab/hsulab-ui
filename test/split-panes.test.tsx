import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PageHeader } from "../src/page-layout";
import { Pane, PaneEmpty, SplitPanes, paneBar } from "../src/split-panes";

test("every pane starts with the same bar, on one scheme of surfaces", () => {
  const html = renderToStaticMarkup(
    <SplitPanes columns="grid-cols-3">
      <Pane tone="sidebar" aria-label="信箱" bar={<span>title</span>}>
        side
      </Pane>
      <Pane aria-label="信件" bar={<span>search</span>} subBar={<span>more</span>}>
        list
      </Pane>
      <Pane aria-label="閱讀">reader</Pane>
    </SplitPanes>,
  );
  // Two bars in the list pane, one in the sidebar, none drawn by Pane for the reader.
  expect(html.split(`class="${paneBar}"`).length - 1).toBe(3);
  expect(html).toContain("bg-background");
  expect(html.match(/bg-card/g)?.length).toBe(2);
  expect(html).not.toContain("<h1");
});

test("PageHeader in a pane: a small title with its ⓘ, no breadcrumbs or large title", () => {
  const html = renderToStaticMarkup(
    <PageHeader
      layout="pane"
      title="收件匣"
      info="3 封未讀"
      breadcrumbs={[
        { label: "我的工作區", href: "/" },
        { label: "收件匣", href: "/mailbox" },
      ]}
    />,
  );
  expect(html).toContain(">收件匣</h1>");
  expect(html).toContain("text-[17px]");
  expect(html).not.toContain("我的工作區");
  // The ⓘ sits in the title's line box, an empty inline block raised from the title's baseline
  // (2026-12-07: as a flex item nudged by 0.115em it sat 2 px high beside 17 px titles).
  const tip = /<span class="([^"]*)" data-info-tip="">/.exec(html)?.[1] ?? "";
  expect(tip).toContain("inline-block");
  expect(tip).toContain("align-[calc(0.36em_-_max(14px,0.64em)/2)]");
  expect(tip).not.toContain("translate-y");
  expect(html).toMatch(/<h1 class="inline">收件匣<\/h1>⁠<span class="[^"]*" data-info-tip/);
});

test("an empty pane is an icon, one line and a caption", () => {
  const html = renderToStaticMarkup(
    <PaneEmpty icon={<svg />} title="沒有選擇信件" caption="↑↓ 或 j／k 切換信件" />,
  );
  expect(html).toContain("沒有選擇信件");
  expect(html).toContain("text-[12px]");
});
