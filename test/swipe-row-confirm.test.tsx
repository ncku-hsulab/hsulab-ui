import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, expect, mock, test } from "bun:test";

// The confirm-first flow in a DOM (happy-dom), with reduced motion (no animation frames).
// Mocked rather than read from matchMedia: Motion caches the preference the first time any
// test file asks, which may be before this DOM exists.
beforeAll(async () => {
  GlobalRegistrator.register();
  const motion = await import("motion/react");
  mock.module("motion/react", () => ({ ...motion, useReducedMotion: () => true }));
});
afterAll(() => GlobalRegistrator.unregister());

async function mount(props: {
  onDelete: () => void;
  confirmDelete?: () => Promise<boolean>;
  primary?: import("../src/swipe-row").SwipePrimary;
}) {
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
  /** Waits (up to 3 s) for the row's exit, however the runner times animation frames. */
  const until = (done: () => boolean) =>
    act(async () => {
      for (let waited = 0; !done() && waited < 3000; waited += 20)
        await new Promise((resolve) => setTimeout(resolve, 20));
    });
  return { host, click, settleAll, until, unmount: () => act(async () => root.unmount()) };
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
  await row.until(() => deleted.length > 0);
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
  await row.until(() => deleted.length > 0);
  expect(deleted).toEqual(["row"]);
  await row.unmount();
});

test("a reversible primary action names itself and is not red", async () => {
  const done: string[] = [];
  const row = await mount({
    onDelete: () => void done.push("archived"),
    primary: { label: "封存", tone: "primary" },
  });
  const revealed = row.host.querySelector<HTMLElement>("[aria-hidden] button:last-child")!;
  expect(revealed.textContent).toBe("封存");
  expect(revealed.className).toContain("bg-primary");
  expect(revealed.className).not.toContain("bg-destructive");
  expect(row.host.querySelector("[data-delete]")!.getAttribute("aria-label")).toBe("封存：測試");
  await row.click("[data-delete]");
  await row.until(() => done.length > 0);
  expect(done).toEqual(["archived"]);
  await row.unmount();
});

test("by default the primary action is 刪除, in red", async () => {
  const row = await mount({ onDelete: () => undefined });
  const revealed = row.host.querySelector<HTMLElement>("[aria-hidden] button:last-child")!;
  expect(revealed.textContent).toBe("刪除");
  expect(revealed.className).toContain("bg-destructive");
  expect(row.host.querySelector("[data-delete]")!.getAttribute("aria-label")).toBe("刪除：測試");
  await row.unmount();
});
