import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ViewTransition } from "../src/view-transition";
import { navigationMotion } from "../src/navigation/history";

// Server HTML must be visible as sent (website, 2026-12-07: SSR sent the first page at
// opacity 0 until hydration).
test("the first page of a load is still: no transparent styles in server HTML", () => {
  expect(navigationMotion()).toMatchObject({ kind: "initial", animate: false });
  const html = renderToStaticMarkup(
    <ViewTransition viewKey="/workspace" depth={0}>
      <h1>工作區</h1>
    </ViewTransition>,
  );
  expect(html).toContain("<h1>工作區</h1>");
  expect(html).not.toMatch(/opacity:\s*0/);
  expect(html).not.toMatch(/transform:/);
});
