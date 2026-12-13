import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { ReactNode } from "react";
import { LayoutList, SquareTerminal } from "lucide-react";

/*
 * A page below a section's tab (SectionLayout `below`, DESIGN.md §7): on phones it is its own
 * screen; from 768 px it replaces only the pane, under the section's header and tabs, with
 * `‹ tab` over a small title.
 */

let width = 1440;
beforeAll(() => {
  GlobalRegistrator.register({ url: "http://localhost/m/k3s/ssh/people" });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = ((query: string) => {
    const min = /min-width:\s*(\d+)/.exec(query);
    const max = /max-width:\s*([\d.]+)/.exec(query);
    const matches = min ? width >= Number(min[1]) : max ? width <= Number(max[1]) : false;
    return {
      matches,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    } as unknown as MediaQueryList;
  }) as typeof window.matchMedia;
  HTMLElement.prototype.animate = function () {
    return { cancel: () => undefined } as unknown as Animation;
  } as typeof HTMLElement.prototype.animate;
});
afterAll(() => GlobalRegistrator.unregister());

async function render(at: number, below: boolean, backOnly = false) {
  width = at;
  const [{ act }, { createRoot }, { SectionLayout }, { PageHeader }, { TabIntro }] =
    await Promise.all([
      import("react"),
      import("react-dom/client"),
      import("../src/section-layout"),
      import("../src/page-header"),
      import("../src/tab-intro"),
    ]);
  const crumbs = [
    { label: "我的工作區", href: "/" },
    { label: "分享給我", href: "/shared" },
    { label: "k3s", href: "/m/k3s" },
  ];
  const page = (): ReactNode =>
    below ? (
      <>
        <PageHeader
          title="可登入的人"
          breadcrumbs={[
            ...crumbs,
            { label: "SSH 與終端機", href: "/m/k3s/ssh" },
            { label: "可登入的人", href: "" },
          ]}
        />
        <TabIntro title="可登入的人" info="誰能登入這台機器。" />
        <p>名單</p>
      </>
    ) : (
      <p>SSH 內容</p>
    );
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  await act(async () =>
    createRoot(host).render(
      <SectionLayout
        label="k3s 的頁面"
        title="k3s"
        crumbs={crumbs}
        header={<PageHeader title="k3s" breadcrumbs={crumbs} backOnly={backOnly} />}
        pages={[
          { value: "overview", label: "概覽", href: "/m/k3s", icon: LayoutList },
          { value: "ssh", label: "SSH 與終端機", href: "/m/k3s/ssh", icon: SquareTerminal },
        ]}
        value="ssh"
        root="overview"
        below={below ? { key: "people" } : null}
      >
        {page()}
      </SectionLayout>,
    ),
  );
  return host;
}

test("desktops: the header and tabs stay, the tab stays selected, the pane says ‹ tab", async () => {
  const host = await render(1440, true);
  expect(host.querySelector("h1")?.textContent).toBe("k3s");
  const tab = host.querySelector('nav[aria-label="k3s 的頁面"] a[aria-current="page"]');
  expect(tab?.textContent).toBe("SSH 與終端機");
  const heading = host.querySelector("[data-pane-heading]")!;
  expect(heading.querySelector('a[aria-label="返回SSH 與終端機"]')?.getAttribute("href")).toBe(
    "/m/k3s/ssh",
  );
  expect(heading.querySelector("h2")?.textContent).toContain("可登入的人");
  // The sub-page's ⓘ joins the pane heading; no second title.
  expect(heading.querySelector("button")).not.toBeNull();
  expect(host.querySelectorAll("h2")).toHaveLength(1);
  expect(host.querySelector("[data-view-key]")?.getAttribute("data-view-key")).toBe("below/people");
});

test("tablets (820): the same split view with the page in the pane", async () => {
  const host = await render(820, true);
  expect(host.querySelector("h1")?.textContent).toBe("k3s");
  expect(host.querySelector("[data-pane-heading]")).not.toBeNull();
});

test("desktops: the section header has ‹ parent before its breadcrumbs", async () => {
  const host = await render(1440, false);
  const back = host.querySelector('header a[aria-label="返回分享給我"]');
  expect(back?.getAttribute("href")).toBe("/shared");
  expect(host.querySelector("[data-pane-heading]")).toBeNull();
});

test("phones: the page below is its own screen with its own title", async () => {
  const host = await render(375, true);
  expect(host.querySelector("[data-pane-heading]")).toBeNull();
  expect(host.querySelector("h1")?.textContent).toBe("可登入的人");
  expect(host.querySelector('nav[aria-label="k3s 的頁面"]')).toBeNull();
});

test("a back-only section retains its parent without repeating the trail", async () => {
  const host = await render(1440, false, true);
  expect(host.querySelector('header nav[aria-label="頁面位置"]')).toBeNull();
  expect(host.querySelector('header a[aria-label="返回分享給我"]')?.getAttribute("href")).toBe(
    "/shared",
  );
  expect(host.querySelector("h1")?.textContent).toBe("k3s");
});
