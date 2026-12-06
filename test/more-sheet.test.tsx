import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { Box } from "lucide-react";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

// Apps build their tab items afresh on each render (Portal maps its nav nodes), so the same page
// reaches the sheet as different objects in `tabs` and `available`.
test("編輯分頁列 compares pages by ID, not by object", async () => {
  const [{ act }, { createRoot }, { MoreSheet }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("../src/tab-bar"),
  ]);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const item = (id: string) => ({ id, href: id, label: id.slice(1), icon: Box });
  const ids = ["/a", "/b", "/c", "/d", "/e"];
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () =>
    root.render(
      <MoreSheet
        open
        onOpenChange={() => {}}
        editing
        onEditingChange={() => {}}
        tabs={ids.slice(0, 4).map(item)}
        priority={ids}
        available={ids.map(item)}
        groups={[{ items: ids.map(item) }]}
        onSave={() => {}}
        onNavigate={() => {}}
      />,
    ),
  );
  const adds = [...document.querySelectorAll("[aria-label^='加入「']")].map((node) =>
    node.getAttribute("aria-label"),
  );
  expect(adds).toEqual(["加入「e」"]);
  expect(document.body.textContent).not.toContain("回復預設順序");
  await act(async () => root.unmount());
});
