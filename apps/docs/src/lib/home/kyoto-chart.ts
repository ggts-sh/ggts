/**
 * The first chart on the homepage: the date of full bloom of the Kyoto cherry
 * trees. The static SVG and the live chart use this spec. Every color is a CSS
 * variable of the page, so one chart serves light and dark mode.
 */
import { kyotoSakura } from "@ggts-sh/core/data";
import { aes, gg } from "@ggts-sh/spec";

const EPOCHS = [
  { name: "Medieval warm period", short: "Medieval", from: 950, until: 1250, fill: "warm" },
  { name: "Little Ice Age", short: "Little Ice Age", from: 1300, until: 1850, fill: "cold" },
  { name: "Industrial era", short: "Industrial", from: 1850, until: 2026, fill: "industrial" },
];

const color = (name: string) => ({ value: `var(--kyoto-${name})` });

/** `narrow` gives short labels, for a chart below 520px. */
export function kyotoChart({ narrow }: { narrow: boolean }) {
  const epochNames = EPOCHS.map((epoch) => ({
    year: (epoch.from + epoch.until) / 2,
    bloomDate: "03-14",
    label: narrow ? epoch.short : epoch.name,
  }));
  const records = [
    {
      year: 1323,
      bloomDate: "05-04",
      label: narrow ? "1323: May 4" : "1323: May 4, the latest",
      labelYear: 1305,
      labelDate: "05-07",
    },
    {
      year: 2023,
      bloomDate: "03-25",
      label: narrow ? "2023: March 25" : "2023: March 25, the earliest",
      labelYear: 2014,
      labelDate: "03-20",
    },
  ];
  let chart = gg(kyotoSakura, aes({ x: "year", y: "bloomDate" }));
  for (const { from, until, fill } of EPOCHS) {
    chart = chart.geomRect({
      data: [{ from, until, top: "03-18", bottom: "05-10" }],
      aes: {
        x: null,
        y: null,
        xmin: "from",
        xmax: "until",
        ymin: "top",
        ymax: "bottom",
        fill: color(fill),
      },
      inspect: false,
    });
  }
  return chart
    .geomText({
      data: epochNames,
      aes: { label: "label", color: color("epoch") },
      size: 11,
      inspect: false,
    })
    .geomPoint({ alpha: 0.55, size: narrow ? 1.1 : 1.6, aes: { color: color("dot") } })
    .geomLine({
      stat: "summary_rolling",
      fun: "median",
      window: 30,
      curve: "linear",
      linewidth: 2,
      aes: { color: color("line") },
      inspect: false,
    })
    .geomPoint({ data: records, size: 3.2, aes: { color: color("record") }, inspect: false })
    .geomSegment({
      data: records,
      aes: {
        x: "labelYear",
        y: "labelDate",
        xend: "year",
        yend: "bloomDate",
        color: color("record"),
      },
      linewidth: 0.7,
      inspect: false,
    })
    .geomText({
      data: records,
      aes: { x: "labelYear", y: "labelDate", label: "label", color: color("record") },
      size: 11,
      anchor: "end",
      dx: -4,
      inspect: false,
    })
    .scaleXContinuous({ labels: "d", domain: [800, 2030] })
    .scaleYMonthDay({
      reverse: true,
      breaks: ["04-05", "04-15", "04-25"],
      dateLabels: "%b %e",
      domain: ["05-10", "03-10"],
    })
    .theme("hrbr")
    .labs({
      title: "Kyoto's cherry trees bloom earlier",
      subtitle: narrow
        ? "Full bloom, 812 to 2026, 30-year rolling median"
        : "Date of full bloom, 812 to 2026, with a 30-year rolling median",
      x: "",
      y: "",
    })
    .spec();
}
