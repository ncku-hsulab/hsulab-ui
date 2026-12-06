import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { FocusScreen } from "../src/focus-screen";
import { Row } from "../src/list";

// Entrances must play from server HTML: never sent transparent, waiting for JavaScript.
test("entrances are CSS, so they play from server HTML", () => {
  const screen = renderToStaticMarkup(<FocusScreen className="fixed inset-0">簽署</FocusScreen>);
  expect(screen).not.toMatch(/opacity:\s*0/);
  expect(screen).toContain("hsl-focus-in");
  expect(renderToStaticMarkup(<FocusScreen fade>x</FocusScreen>)).toContain("hsl-fade");
  const rise = renderToStaticMarkup(<Row label="一列" appear index={2} />);
  expect(rise).not.toMatch(/opacity:\s*0/);
  expect(rise).toContain("hsl-rise");
  expect(rise).toContain("--hsl-delay:70ms");
});
