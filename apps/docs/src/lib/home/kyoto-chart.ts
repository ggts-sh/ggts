/**
 * Homepage hero chart: Kyoto cherry-blossom full-bloom dates (812 to 2026),
 * adapted from Edward Tufte's Beautiful Evidence composition and
 * examples/showcase/kyoto-sakura/spec.ts. Every color reads a page CSS custom
 * property so one spec serves light and dark modes.
 */
import { kyotoSakura } from "@ggts-sh/core/data";
import { aes, gg } from "@ggts-sh/spec";

const SPAN = { top: "03-18", bottom: "05-10" };
const EPOCHS = [
  { name: "Medieval warm period", short: "Medieval", from: 950, until: 1250, fill: "warm" },
  { name: "Little Ice Age", short: "Little Ice Age", from: 1300, until: 1850, fill: "cold" },
  { name: "Industrial era", short: "Industrial", from: 1850, until: 2026, fill: "industrial" },
] as const;

const color = (name: string) => ({ value: `var(--kyoto-${name})` });

/** `narrow` uses compact labels below the 480px container breakpoint. */
export function kyotoChart({ narrow }: { narrow: boolean }) {
  const epochNames = EPOCHS.map((band) => ({
    midYear: Math.round((band.from + band.until) / 2),
    nameDate: "03-14",
    label: narrow ? band.short : band.name,
  }));

  const records = [
    {
      year: 1323,
      bloomDate: "05-04",
      label: narrow ? "1323 · May 4" : "1323 · May 4, latest on record",
      labelYear: narrow ? 1300 : 1305,
      labelDate: "05-07",
    },
    {
      year: 1409,
      bloomDate: "03-27",
      label: narrow ? "1409 · Mar 27" : "1409 · March 27, earliest for six centuries",
      labelYear: narrow ? 1396 : 1400,
      labelDate: "03-22",
    },
    {
      year: 2023,
      bloomDate: "03-25",
      label: narrow ? "2023 · Mar 25" : "2023 · March 25,",
      labelYear: narrow ? 2005 : 2016,
      labelDate: "03-20",
    },
  ];
  const recordSecondLine = [
    { labelYear: 2016, labelDate: "03-20", label: "earliest in 1,200 years" },
  ];
  const baselineLabel = [
    { year: 812, bloomDate: "04-15", label: narrow ? "median" : "pre-industrial median" },
  ];
  const [latest, earliest, recent] = records;
  const ringLatest = [{ year: latest.year, bloomDate: latest.bloomDate }];
  const ringEarliest = [{ year: earliest.year, bloomDate: earliest.bloomDate }];
  const recordRecent = [{ year: recent.year, bloomDate: recent.bloomDate }];

  let chart = gg(kyotoSakura, aes({ x: "year", y: "bloomDate" }));
  for (const { from, until, fill } of EPOCHS) {
    chart = chart.geomRect({
      data: [{ from, until, ...SPAN }],
      aes: {
        x: null,
        y: null,
        xmin: "from",
        xmax: "until",
        ymin: "top",
        ymax: "bottom",
        fill: color(fill),
      },
      alpha: 0.72,
      inspect: false,
    });
  }

  chart = chart
    .geomText({
      data: epochNames,
      aes: { x: "midYear", y: "nameDate", label: "label", color: color("epoch") },
      size: narrow ? 10.5 : 11.5,
      inspect: false,
    })
    .geomRule({
      yintercept: "04-05",
      linewidth: 0.75,
      aes: { color: color("ref"), linetype: { value: "dotted" } },
      inspect: false,
    })
    .geomRule({
      yintercept: "04-25",
      linewidth: 0.75,
      aes: { color: color("ref"), linetype: { value: "dotted" } },
      inspect: false,
    })
    .geomPoint({ alpha: 0.55, size: narrow ? 1.1 : 1.5, aes: { color: color("dot") } })
    .geomRule({
      yintercept: "04-15",
      linewidth: 1,
      aes: { color: color("baseline") },
      inspect: false,
    })
    .geomText({
      data: baselineLabel,
      aes: { x: "year", y: "bloomDate", label: "label", color: color("baseline") },
      size: 10.5,
      anchor: "start",
      dy: narrow ? 22 : 16,
      inspect: false,
    })
    .geomLine({
      stat: "summary_rolling",
      fun: "median",
      window: 30,
      curve: "linear",
      linewidth: 1.8,
      aes: { color: color("line") },
    })
    .geomPoint({
      data: ringLatest,
      shape: "circle-open",
      size: 3.5,
      aes: { color: color("latest") },
    })
    .geomPoint({
      data: ringEarliest,
      shape: "circle-open",
      size: 3.5,
      aes: { color: color("earliest") },
    })
    .geomPoint({ data: recordRecent, size: 3, aes: { color: color("earliest") } })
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
      alpha: 0.9,
      inspect: false,
    })
    .geomText({
      data: records,
      aes: { x: "labelYear", y: "labelDate", label: "label", color: color("record") },
      size: narrow ? 10.5 : 11.5,
      anchor: "end",
      dx: -4,
      inspect: false,
    });
  if (!narrow) {
    chart = chart.geomText({
      data: recordSecondLine,
      aes: { x: "labelYear", y: "labelDate", label: "label", color: color("record") },
      size: 11.5,
      anchor: "end",
      dx: -4,
      dy: 14,
      inspect: false,
    });
  }
  return chart
    .scaleXContinuous({ labels: "d", domain: [800, 2030] })
    .scaleYMonthDay({
      reverse: true,
      breaks: ["04-05", "04-15", "04-25"],
      dateLabels: "%b %e",
      domain: ["05-10", "03-10"],
    })
    .theme("tufte")
    .labs({
      title: "Kyoto cherry-blossom full-bloom date",
      subtitle: "812 to 2026, 30-year rolling median",
      x: "Year",
      y: narrow ? "" : "Bloom date (earlier ↑)",
    })
    .spec();
}
