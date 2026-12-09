import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { ReactNode } from "react";

/*
 * The navigation module, the stage rule and NavLevel together, on a fake app whose router is the
 * package's own browser driver (as in Portal): a list at /items, each item at /items/<id>.
 * Entrances are Web Animations; the test records them instead of playing them.
 */

type Played = { key: string; first: Keyframe; cancelled: boolean };
let played: Played[] = [];

beforeAll(() => {
  GlobalRegistrator.register({ url: "http://localhost/items" });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  HTMLElement.prototype.animate = function (this: HTMLElement, keyframes: Keyframe[]) {
    const entry: Played = {
      key: this.dataset.viewKey ?? "",
      first: keyframes[0]!,
      cancelled: false,
    };
    played.push(entry);
    return {
      cancel: () => {
        entry.cancelled = true;
      },
    } as unknown as Animation;
  } as typeof HTMLElement.prototype.animate;
});
afterAll(() => GlobalRegistrator.unregister());

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function mountApp() {
  const [{ act, useEffect, useState }, { createRoot }, history, { NavLevel }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("../src/navigation/history"),
    import("../src/navigation/nav-level"),
  ]);
  let go: (href: string) => void = () => undefined;

  function App(): ReactNode {
    const [path, setPath] = useState(window.location.pathname);
    useEffect(() => {
      const follow = () => setPath(window.location.pathname);
      window.addEventListener("popstate", follow);
      return () => window.removeEventListener("popstate", follow);
    }, []);
    go = (href) => {
      history.pushUrl(href);
      setPath(href);
    };
    const open = /^\/items\/(\w+)/.exec(path)?.[1] ?? null;
    return (
      <NavLevel open={open} list={<p>清單</p>}>
        <p>項目 {open}</p>
      </NavLevel>
    );
  }

  const scroller = document.createElement("div");
  scroller.id = "app-scroll";
  document.body.append(scroller);
  const host = document.createElement("div");
  scroller.append(host);
  history.installNavigation();
  const root = createRoot(host);
  await act(async () => root.render(<App />));
  return {
    act,
    scroller,
    history,
    shown: () => [...host.querySelectorAll<HTMLElement>("[data-view-key]")],
    tap: (href: string) => act(async () => go(href)),
    /** history.back() and its popstate (async in the DOM). */
    back: (inApp: boolean) =>
      act(async () => {
        if (inApp) history.appBack();
        else window.history.back();
        await wait(30);
      }),
  };
}

let app: Awaited<ReturnType<typeof mountApp>>;

test("the first page of a load is still", async () => {
  app = await mountApp();
  expect(app.shown().map((view) => view.dataset.viewKey)).toEqual(["list"]);
  expect(played).toEqual([]);
  expect(app.shown()[0]!.getAttribute("style")).toBeNull();
});

test("opening an item animates forward", async () => {
  played = [];
  app.scroller.scrollTop = 300;
  await app.tap("/items/a");
  expect(app.shown().map((view) => view.dataset.viewKey)).toEqual(["open:a"]);
  expect(played).toHaveLength(1);
  expect(played[0]!.first.transform).toContain("28px");
  expect(played[0]!.first.transform).not.toContain("-28px");
  // A page opens at its top.
  expect(app.scroller.scrollTop).toBe(0);
});

test("the app's own back animates back", async () => {
  played = [];
  await app.back(true);
  expect(app.shown().map((view) => view.dataset.viewKey)).toEqual(["list"]);
  expect(played).toHaveLength(1);
  expect(played[0]!.first.transform).toContain("-28px");
});

test("browser back shows the page still, where it was", async () => {
  app.scroller.scrollTop = 300;
  await app.tap("/items/a");
  app.scroller.scrollTop = 50;
  played = [];
  await app.back(false);
  expect(app.shown().map((view) => view.dataset.viewKey)).toEqual(["list"]);
  expect(played).toEqual([]);
  expect(app.shown()[0]!.dataset.stageMotion).toBe("still");
  // Held while the page settles, then left where it was.
  await app.act(() => wait(500));
  expect(app.scroller.scrollTop).toBe(300);
});

test("another item at the same level rises, every time the same way", async () => {
  await app.tap("/items/a");
  played = [];
  await app.tap("/items/b");
  await app.tap("/items/c");
  expect(played.map((entry) => entry.first.transform)).toEqual([
    "translate3d(0, 8px, 0)",
    "translate3d(0, 8px, 0)",
  ]);
});

test("rapid taps end on the last page, fully drawn, one view on screen", async () => {
  await app.tap("/items");
  played = [];
  // Each tap renders before the next (an entrance still running), then a batch in one task.
  await app.tap("/items/d");
  await app.tap("/items/e");
  await app.act(async () => {
    for (const id of ["f", "g", "h"]) app.history.pushUrl(`/items/${id}`);
    await app.tap("/items/i");
  });
  const views = app.shown();
  expect(views.map((view) => view.dataset.viewKey)).toEqual(["open:i"]);
  expect(views[0]!.textContent).toBe("項目 i");
  // No inline style ever: a cancelled or unplayed entrance leaves the view as it is.
  expect(views[0]!.getAttribute("style")).toBeNull();
  // Every earlier entrance was cancelled with its view; only the last one runs.
  expect(played.filter((entry) => !entry.cancelled).map((entry) => entry.key)).toEqual(["open:i"]);
});

test("a change no navigation caused stays still", async () => {
  const [{ act, useState }, { createRoot }, { ViewTransition }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("../src/view-transition"),
  ]);
  let rename: (key: string) => void = () => undefined;
  function Renamed() {
    const [key, setKey] = useState("machine/old");
    rename = setKey;
    return (
      <ViewTransition viewKey={key} depth={1}>
        <p>{key}</p>
      </ViewTransition>
    );
  }
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<Renamed />));
  played = [];
  await act(async () => rename("machine/new"));
  expect(host.textContent).toBe("machine/new");
  expect(played).toEqual([]);
});

test("a double click on ‹ goes back once", async () => {
  await app.tap("/items");
  await app.tap("/items/x");
  await app.tap("/items/y");
  // Browsers deliver the traverse later (happy-dom does it at once): the second press comes
  // before the first back has landed.
  const back = window.history.back.bind(window.history);
  window.history.back = () => void setTimeout(back, 10);
  await app.act(async () => {
    app.history.appBack();
    app.history.appBack();
    await wait(60);
  });
  window.history.back = back;
  expect(app.shown().map((view) => view.dataset.viewKey)).toEqual(["open:x"]);
});
