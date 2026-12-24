/** updateMarkup must give the same DOM as a new parse, for each pair of chrome texts. */
import { expect, it } from "vitest";

import { updateMarkup } from "@ggts-sh/core/svg-live";

const texts = [
  "",
  `<g class="a"><text x="1">one</text></g>`,
  `<g class="a"><text x="2">one &amp; &lt;b&gt; &quot;c&quot;</text><line x2="3"/></g>`,
  `<g class="b" opacity="0.5"><text x="1">one</text><line x2="3"/><line x2="4"/></g>`,
  `<g class="a"><text x="1"><tspan x="0">one</tspan><tspan x="0">two</tspan></text></g>`,
  `<g class="a"><text x="1"><tspan x="0">one</tspan></text></g><rect width="1"/>`,
  `<rect width="1"/><g class="a"><g class="t"><title>5</title><text>5</text></g></g>`,
  `<rect width="2"/><g class="a"><g class="t"><title>5</title><text>5</text></g><g class="t"><text>6</text></g></g>`,
  `<g class="a"><text x="1">line</text><text x="1"></text></g>`,
  `<g></g><g class="a"><text x="a &gt; b">one</text></g>`,
];

function groupWith(markup: string): Element {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.innerHTML = `<g>${markup}</g>`;
  return svg.firstElementChild!;
}

it("updates from and to each text", () => {
  for (const prev of texts) {
    for (const next of texts) {
      const host = groupWith(prev);
      updateMarkup(host, prev, next);
      expect(host.isEqualNode(groupWith(next)), `${prev} to ${next}`).toBe(true);
    }
  }
});
