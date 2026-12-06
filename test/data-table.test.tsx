import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, expect, test } from "bun:test";

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

test("the header and every row share one grid, and empty cells stay empty", async () => {
  const [{ act }, { createRoot }, { DataTable, DataTableGroup, DataTableRow }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("../src/data-table"),
  ]);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const columns = [
    { key: "time", label: "時間", width: "4.5rem", muted: true },
    { key: "who", label: "誰", width: "minmax(6rem,1fr)" },
    { key: "bytes", label: "流量", width: "6rem", align: "end" as const },
  ];
  await act(async () =>
    root.render(
      <DataTable label="紀錄" columns={columns}>
        <DataTableGroup label="12月6日 週日">
          <DataTableRow
            cells={{ time: "09:12", who: "張宏宇", bytes: "" }}
            compact={{ title: "張宏宇 · SSH", trailing: "09:12" }}
          />
        </DataTableGroup>
      </DataTable>,
    ),
  );
  const header = host.querySelector('[role="columnheader"]')!.parentElement as HTMLElement;
  const gridRow = host.querySelectorAll('[role="row"]')[2] as HTMLElement;
  expect(gridRow.style.gridTemplateColumns).toBe(header.style.gridTemplateColumns);
  const cells = gridRow.querySelectorAll('[role="cell"]');
  expect([...cells].map((cell) => cell.textContent)).toEqual(["09:12", "張宏宇", ""]);
  expect(cells[2]!.className).toContain("text-right");
  expect(host.textContent).not.toContain("—");
  await act(async () => root.unmount());
  host.remove();
});

test("divs carry table semantics: table › rowgroup › row › columnheader/cell", async () => {
  const [{ act }, { createRoot }, { DataTable, DataTableGroup, DataTableRow }] = await Promise.all([
    import("react"),
    import("react-dom/client"),
    import("../src/data-table"),
  ]);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const columns = [
    { key: "time", label: "時間", width: "4.5rem" },
    { key: "who", label: "誰", width: "1fr" },
  ];
  await act(async () =>
    root.render(
      <DataTable label="紀錄" columns={columns}>
        <DataTableGroup label="12月6日 週日">
          <DataTableRow cells={{ time: "09:12", who: "張宏宇" }} compact={{ title: "張宏宇" }} />
          <DataTableRow cells={{ time: "10:40", who: "李" }} />
        </DataTableGroup>
      </DataTable>,
    ),
  );
  // The nearest ancestor with a role other than none/presentation (generic divs are transparent).
  const owner = (element: Element) => {
    let parent = element.parentElement;
    while (parent && (!parent.hasAttribute("role") || parent.getAttribute("role") === "none"))
      parent = parent.parentElement;
    return parent?.getAttribute("role");
  };
  const table = host.querySelector('[role="table"]')!;
  expect(table.getAttribute("aria-label")).toBe("紀錄");
  expect(table.getAttribute("aria-colcount")).toBe("2");
  const groups = table.querySelectorAll('[role="rowgroup"]');
  expect(groups.length).toBe(2);
  for (const group of groups) expect(owner(group)).toBe("table");
  const rows = table.querySelectorAll('[role="row"]');
  for (const row of rows) {
    expect(owner(row)).toBe("rowgroup");
    // Every row spans the table's columns exactly once.
    const cells = [...row.children].filter((cell) =>
      ["cell", "columnheader", "rowheader"].includes(cell.getAttribute("role") ?? ""),
    );
    expect(cells.length).toBe(row.children.length);
    const span = cells.reduce(
      (sum, cell) => sum + Number(cell.getAttribute("aria-colspan") ?? 1),
      0,
    );
    expect(span).toBe(columns.length);
  }
  expect([...table.querySelectorAll('[role="columnheader"]')].map((c) => c.textContent)).toEqual([
    "時間",
    "誰",
  ]);
  expect(table.querySelector('[role="rowheader"]')!.textContent).toBe("12月6日 週日");
  await act(async () => root.unmount());
  host.remove();
});
