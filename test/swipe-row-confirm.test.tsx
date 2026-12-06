import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, expect, test } from "bun:test";

// Modules that touch Motion are imported after the DOM exists (Motion reads it on load).
// The confirm-first flow in a DOM (happy-dom), with reduced motion (no animation frames).
beforeAll(() => {
  GlobalRegistrator.register();
  const reduce = (query: string) =>
    ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }) as unknown as MediaQueryList;
  window.matchMedia = reduce;
});
afterAll(() => GlobalRegistrator.unregister());

async function mount(props: { onDelete: () => void; confirmDelete?: () => Promise<boolean> }) {
  const [{ act }, { createRoot }, { SwipeRow }, { TooltipProvider }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("../src/swipe-row"),
    import("../src/tooltip"),
  ]);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("ul");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () =>
    root.render(
      <TooltipProvider>
        <SwipeRow name="：測試" {...props}>
          <a href="/item">項目</a>
        </SwipeRow>
      </TooltipProvider>,
    ),
  );
  const click = (selector: string) =>
    act(async () => {
      host.querySelector<HTMLElement>(selector)!.click();
    });
  const settleAll = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  return { host, click, settleAll, unmount: () => act(async () => root.unmount()) };
}

test("with confirmDelete, the trash button asks first and the row stays until yes", async () => {
  const deleted: string[] = [];
  let answer!: (yes: boolean) => void;
  let asked = 0;
  const row = await mount({
    onDelete: () => void deleted.push("row"),
    confirmDelete: () => {
      asked++;
      return new Promise<boolean>((resolve) => (answer = resolve));
    },
  });
  await row.click("[data-delete]");
  expect(asked).toBe(1);
  expect(deleted).toEqual([]);
  // Asking twice while the review is open does nothing.
  await row.click("[data-delete]");
  expect(asked).toBe(1);

  // Cancel: the row is intact and can ask again.
  answer(false);
  await row.settleAll();
  expect(deleted).toEqual([]);
  expect(row.host.querySelector("li")!.style.height).toBe("");

  await row.click("[data-delete]");
  expect(asked).toBe(2);
  answer(true);
  await row.settleAll();
  expect(deleted).toEqual(["row"]);
  await row.unmount();
});

test("the revealed 刪除 asks too (a tap reaches the button)", async () => {
  let asked = 0;
  const row = await mount({
    onDelete: () => undefined,
    confirmDelete: async () => {
      asked++;
      return false;
    },
  });
  await row.click("[aria-hidden] button:last-child");
  expect(asked).toBe(1);
  await row.unmount();
});

test("without confirmDelete, the trash button deletes at once (the list offers 復原)", async () => {
  const deleted: string[] = [];
  const row = await mount({ onDelete: () => void deleted.push("row") });
  await row.click("[data-delete]");
  await row.settleAll();
  expect(deleted).toEqual(["row"]);
  await row.unmount();
});
