# Dates

ggts parses dates from strings without preprocessing.

:::code

```tsx fragment
<GGPlot
  data={[
    { year: "1835", value: 12 },
    { year: "1900", value: 19 },
    { year: "2026", value: 31 },
  ]}
  aes={{ x: "year", y: "value" }}
>
  <GeomLine />
  <ScaleXDate />
</GGPlot>
```

```svelte fragment
<GGPlot
  data={[
    { year: "1835", value: 12 },
    { year: "1900", value: 19 },
    { year: "2026", value: 31 },
  ]}
  aes={{ x: "year", y: "value" }}
>
  <GeomLine />
  <ScaleXDate />
</GGPlot>
```

```ts fragment
gg(
  [
    { year: "1835", value: 12 },
    { year: "1900", value: 19 },
    { year: "2026", value: 31 },
  ],
  aes({ x: "year", y: "value" }),
)
  .geomLine()
  .scaleXDate();
```

:::

`ScaleXDate` requires `date` values and `ScaleXDatetime` requires `datetime` values. Pairing a `date`
column with `ScaleXDatetime`, or a `datetime` column with `ScaleXDate`, throws `temporal-parse-failed`
at render time.

## Load the date code

Rendering a date scale component (`ScaleXDate`, `ScaleXDatetime`, or another date scale) calls
`installTemporal()` and installs temporal support for the current runtime. Without a date scale
component, call `installTemporal()` before the first render.

```ts fragment
import { installTemporal } from "@ggts-sh/react";

installTemporal();
```

`@ggts-sh/svelte` and `@ggts-sh/core` export the same function, and `registerAll()` calls it. Without
temporal code, ggts parses ISO dates only and formats ticks as `2026-03-04`. Other formats stay
categorical.

## Values that become dates

| Value                             | Example                                  |
| --------------------------------- | ---------------------------------------- |
| ISO date, or date and time        | `"2026-03-04"`, `"2026-03-04T09:30:00Z"` |
| Year                              | `"1835"`                                 |
| Year and month, or month and year | `"2026-03"`, `"03/2026"`                 |
| Year and quarter                  | `"2026-Q1"`                              |
| Day, month, and year in one order | `"23/04/2024"`                           |
| `Date` object                     | `new Date()`                             |

One format must match every value in the column; a single mismatch keeps the column categorical. The
number `1835` stays numeric. Timestamps without a zone default to UTC.

## Name the format

`"03/04/2024"` matches both 3 April and 4 March. ggts keeps the column categorical and emits the hint
`temporal-inference-ambiguous` in `model.advisories`. Pass `parse` to declare the order.

:::code

```tsx fragment
<ScaleXDate parse="dmy" />
```

```svelte fragment
<ScaleXDate parse="dmy" />
```

```ts fragment
gg(rows, aes({ x: "when", y: "value" }))
  .geomLine()
  .scaleXDate({ parse: "dmy" })
  .spec();
```

:::

`parse` accepts `{{temporalParsers}}`. For other patterns, pass `{ format: "%d.%m.%Y" }`. For numeric
timestamps, pass `{ epoch: "seconds" }` or `{ epoch: "milliseconds" }`.

Values that fail `parse` throw an error. With `parseFailure: "censor"`, ggts drops invalid values and
emits a warning.

To parse values outside the chart, call helpers from `@ggts-sh/spec` such as `dmy("04/03/2026")` or
`ymd_hms("2026-03-04 09:30:00")`, which return `Date` objects.

To treat years such as `"2024"` as categories, add `<ScaleXDiscrete />` or `.scaleXDiscrete()`.

## Responsive calendar labels

ggts selects ticks from the panel width and label widths, targeting three to seven non-overlapping
labels on calendar boundaries. Narrow containers step up to coarser intervals.

Defaults use locale `en-US`, time zone UTC, and Monday week starts; override with `locale`,
`timezone`, and `weekStart`. Repeated years omit the duplicate year text, and `<title>` holds the full
date.

## Explicit intervals

Set `dateBreaks` when the chart requires a fixed interval such as one tick per quarter.

```tsx fragment
<ScaleXDate dateBreaks="1 quarter" dateMinorBreaks="1 month" dateLabels="%b %Y" locale="en-GB" />
```

Intervals take a whole number and unit: `millisecond`, `second`, `minute`, `hour`, `day`, `week`,
`month`, `quarter`, or `year`. ggts draws every requested tick. When labels collide, `model.scaleDiagnostics`
records the reason and fix. Intervals producing more than 64 labels throw an error.

`breaks` accepts an array of dates and takes precedence over `dateBreaks`.

## Formatting

| Token            | Meaning                                          |
| ---------------- | ------------------------------------------------ |
| `%Y`, `%y`       | Year in four digits, or in two                   |
| `%q`             | Quarter                                          |
| `%m`, `%b`, `%B` | Month as a number, a short name, or a full name  |
| `%d`, `%e`       | Day of the month, with a leading zero or without |
| `%a`, `%A`       | Weekday as a short name, or a full name          |
| `%H`, `%I`, `%p` | Hour of 24, hour of 12, and AM or PM             |
| `%M`, `%S`, `%L` | Minute, second, and millisecond                  |
| `%z`, `%Z`       | Offset from UTC, and name of the zone            |
| `%%`             | Percent sign                                     |

## Read the decision

`onrender` receives the chart model. `model.scaleDecisions` records the inferred format, value count,
domain, and a `portableOverride` snippet for each date scale. `model.guidePlans` lists every axis tick
and label.

## Dates in a JSON spec

`PortableSpec` accepts strings and numbers, not `Date` objects. `gg()` and the components convert
`Date` values to ISO strings. JSON specs use identical option names.

```json fragment
{ "scales": { "x": { "type": "time", "parse": "dmy", "dateBreaks": "1 month" } } }
```
