# Dates

ggts reads dates from strings, so you pass the values as they are in your data. In this chart, the space
between the points follows the calendar:

:::code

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

:::

`ScaleXDate` is for dates, and `ScaleXDatetime` is for dates with a time. A scale that does not match the
column is an error.

## Load the date code

A bundle contains the code for dates only if the application imports a date scale. To use dates without
a date scale, call `installTemporal()` once before the first render:

```ts fragment
import { installTemporal } from "@ggts-sh/react";

installTemporal();
```

`@ggts-sh/svelte` and `@ggts-sh/core` export the same function, and `registerAll()` calls it. Without the
date code, ggts reads ISO dates only and labels them as `2026-03-04`. Other formats stay categorical.

## Values that become dates

| Value                             | Example                                  |
| --------------------------------- | ---------------------------------------- |
| ISO date, or date and time        | `"2026-03-04"`, `"2026-03-04T09:30:00Z"` |
| Year                              | `"1835"`                                 |
| Year and month, or month and year | `"2026-03"`, `"03/2026"`                 |
| Year and quarter                  | `"2026-Q1"`                              |
| Day, month, and year in one order | `"23/04/2024"`                           |
| `Date` object                     | `new Date()`                             |

One format must fit every value of the column. If a value does not fit, the column stays categorical.
The number `1835` stays a number. A time without a zone is in UTC.

## Name the format

`"03/04/2024"` is 3 April or 4 March. ggts keeps such a column categorical and gives the advisory
`temporal-inference-ambiguous`. Name the order with `parse`:

```svelte fragment
<ScaleXDate parse="dmy" />
```

```ts fragment
gg(rows, aes({ x: "when", y: "value" }))
  .geomLine()
  .scaleXDate({ parse: "dmy" })
  .spec();
```

`parse` takes one of these names: `{{temporalParsers}}`. For another format, pass
`{ format: "%d.%m.%Y" }`. For numbers, pass `{ epoch: "seconds" }` or `{ epoch: "milliseconds" }`.

A value that does not fit `parse` is an error. With `parseFailure: "censor"`, ggts drops the value and
gives a warning.

To convert a value before the chart, call a function of `@ggts-sh/spec` such as
`dmy("04/03/2026")` or `ymd_hms("2026-03-04 09:30:00")`. It returns a `Date`.

To keep years as categories, for example `"2024"` as the name of a model, use `<ScaleXDiscrete />` or
`.scaleXDiscrete()`.

## Responsive calendar labels

ggts chooses the ticks from the width of the panel and the width of the labels. It aims for three to
seven labels, starts each one at a calendar unit such as a month or a week, and never lets them
overlap. When the container becomes narrow, the axis changes to a longer interval.

Labels use the locale `en-US`, the zone UTC, and weeks that start on Monday. Set `locale`, `timezone`,
and `weekStart` to change these values. ggts leaves out a repeated year. The full date is in the
`<title>` of the tick.

## Explicit intervals

Set the interval with `dateBreaks` when the reader expects one, such as a tick for each quarter:

```svelte fragment
<ScaleXDate dateBreaks="1 quarter" dateMinorBreaks="1 month" dateLabels="%b %Y" locale="en-GB" />
```

An interval is a whole number and a unit: `millisecond`, `second`, `minute`, `hour`, `day`, `week`,
`month`, `quarter`, or `year`. ggts draws each tick that you ask for. If the labels do not fit, the
chart keeps them and `model.scaleDiagnostics` holds the reason and a fix. An interval that gives more
than 64 labels is an error.

`breaks` takes a list of dates and has priority over `dateBreaks`.

## Formatting

`dateLabels` sets the text of the labels:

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

`onrender` gives you the model of the chart. `model.scaleDecisions` names the format, the number of
values, and the domain of each date scale, with a `portableOverride` that you can copy into the spec.
`model.guidePlans` lists the ticks and labels of each axis.

## Dates in a JSON spec

A `PortableSpec` holds strings and numbers, not `Date` objects. `gg()` and the components change each
`Date` into an ISO string. In JSON, the options have the same names:

```json fragment
{ "scales": { "x": { "type": "time", "parse": "dmy", "dateBreaks": "1 month" } } }
```
