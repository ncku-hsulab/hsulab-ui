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
