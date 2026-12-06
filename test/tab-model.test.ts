import { expect, test } from "bun:test";
import { moveItem, pickTabs, tabsToSave, type TabItem } from "../src/tab-model";
import { classifyTraverse } from "../src/navigation/history";

const icon = (() => null) as unknown as TabItem["icon"];
const item = (id: string): TabItem => ({ id, href: id, label: id, icon });
const pages = ["/a", "/b", "/c", "/d", "/e", "/f"].map(item);
const priority = ["/a", "/b", "/c", "/d", "/e"];
const ids = (items: readonly TabItem[]) => items.map((tab) => tab.id);

test("the bar is the choice, filled from the priority order, four at most", () => {
  expect(ids(pickTabs(undefined, priority, pages))).toEqual(["/a", "/b", "/c", "/d"]);
  expect(ids(pickTabs(["/e", "/c"], priority, pages))).toEqual(["/e", "/c", "/a", "/b"]);
  // A page that may not be a tab, or that this person cannot open, is skipped.
  expect(ids(pickTabs(["/f", "/x"], priority, pages))).toEqual(["/a", "/b", "/c", "/d"]);
  expect(ids(pickTabs(undefined, priority, pages.slice(1, 3)))).toEqual(["/b", "/c"]);
});

test("完成 stores the choice, or nothing for the default", () => {
  const defaults = pickTabs(undefined, priority, pages);
  const mine = pickTabs(["/e"], priority, pages);
  expect(tabsToSave(mine, defaults, defaults)).toEqual(["/e", "/a", "/b", "/c"]);
  expect(tabsToSave(defaults, mine, defaults)).toEqual([]);
  expect(tabsToSave(mine, mine, defaults)).toBeNull();
});

test("moveItem", () => {
  expect(moveItem(["a", "b", "c", "d"], 3, 0)).toEqual(["d", "a", "b", "c"]);
  expect(moveItem(["a", "b"], 0, 5)).toEqual(["a", "b"]);
});

test("only the app's own back animates a traverse", () => {
  const from = { key: "b", index: 2 };
  const back = { key: "a", index: 1 };
  expect(classifyTraverse(from, back, true, false)).toEqual({ direction: -1, animate: true });
  // The iOS edge swipe or the browser's button: the system already moved the page.
  expect(classifyTraverse(from, back, false, false)).toEqual({ direction: -1, animate: false });
  expect(classifyTraverse(from, back, true, true)).toEqual({ direction: -1, animate: false });
  expect(classifyTraverse(from, { key: "c", index: 3 }, false, false)).toEqual({
    direction: 1,
    animate: false,
  });
});
