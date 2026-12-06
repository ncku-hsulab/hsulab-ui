import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Segmented } from "../src/segmented";

// A label with a mark before its text (Portal's live dot in 即時) lays out in a row, so an empty
// sized span keeps its size and its gap instead of collapsing as an inline box.
test("a segment's label lays out its mark and text in a row", () => {
  const html = renderToStaticMarkup(
    <Segmented
      label="時間範圍"
      value="live"
      onChange={() => {}}
      options={[
        {
          value: "live",
          label: (
            <>
              <span className="size-1.5 rounded-full" />
              即時
            </>
          ),
        },
        { value: "24h", label: "24 小時" },
      ]}
    />,
  );
  const labels = html.match(/<span class="col-start-1 row-start-1[^"]*"/g) ?? [];
  expect(labels.length).toBe(2);
  for (const label of labels) expect(label).toContain("inline-flex items-center gap-1.5");
});
