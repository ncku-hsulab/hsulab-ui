import { expect, test } from "bun:test";
import { createRouteTable, nameRoute, withOwnTitle } from "../src/navigation/route-chrome";

/*
 * The route table's trail: titles from the table until a page names its URL, parents from the
 * URL unless the table or the page says otherwise, and never a loop.
 */

const table = createRouteTable([
  { path: "/", title: "首頁", parent: null },
  { path: "/m", title: "機器" },
  { path: "/m/shared", title: "分享給我" },
  { path: "/m/:id", title: ({ id }) => id! },
  { path: "/m/:id/settings", title: "設定", tab: true },
  { path: "/m/:id/settings/handover", title: "移交" },
  { path: "/m/:id/accounts/confirm/:cid", title: "建立本機帳號" },
  { path: "/status", title: "服務狀態", parent: null },
  { path: "/loop/a", title: "A", parent: "/loop/b" },
  { path: "/loop/b", title: "B", parent: "/loop/a" },
]);

test("the URL's nearest page above is the parent", () => {
  expect(table.trail("/m/gpu/settings/handover")).toEqual([
    { label: "首頁", href: "/" },
    { label: "機器", href: "/m" },
    { label: "gpu", href: "/m/gpu" },
    { label: "設定", href: "/m/gpu/settings" },
    { label: "移交", href: "/m/gpu/settings/handover" },
  ]);
});

test("a URL that is not a page is skipped", () => {
  expect(table.trail("/m/gpu/accounts/confirm/c1").map((crumb) => crumb.href)).toEqual([
    "/",
    "/m",
    "/m/gpu",
    "/m/gpu/accounts/confirm/c1",
  ]);
});

test("fixed segments win over parameters", () => {
  expect(table.match("/m/shared")?.entry.title).toBe("分享給我");
  expect(table.match("/m/gpu")?.params).toEqual({ id: "gpu" });
  expect(table.match("/nowhere")).toBeNull();
  expect(table.trail("/nowhere")).toEqual([]);
});

test("null parent is the top; a page's name and parent win over the table", () => {
  expect(table.trail("/status")).toEqual([{ label: "服務狀態", href: "/status" }]);
  nameRoute("/m/lab", "lab-box", "/m/shared");
  expect(table.trail("/m/lab/settings/handover").map((crumb) => crumb.label)).toEqual([
    "首頁",
    "機器",
    "分享給我",
    "lab-box",
    "設定",
    "移交",
  ]);
});

test("a cycle in the table ends", () => {
  expect(table.trail("/loop/a").length).toBeLessThanOrEqual(2);
});

test("a page names itself as the last crumb", () => {
  const trail = [
    { label: "機器", href: "/m" },
    { label: "x", href: "/m/x" },
  ];
  expect(withOwnTitle(trail, "gpu").at(-1)).toEqual({ label: "gpu", href: "/m/x" });
  expect(withOwnTitle(trail, undefined)).toBe(trail);
});

test("a tab shown ends the trail at its parent; a page below it goes through it", () => {
  expect(table.trail("/m/gpu/settings").at(-1)?.href).toBe("/m/gpu");
  expect(table.trail("/m/gpu/settings/handover").at(-2)?.href).toBe("/m/gpu/settings");
});
