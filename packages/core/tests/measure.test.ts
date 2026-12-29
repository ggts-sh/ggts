import { describe, expect, it } from "bun:test";
import { MetricsTableMeasurer } from "../src/layout/measure.ts";
import { FONT_METRICS } from "../src/layout/font-metrics.ts";

describe("MetricsTableMeasurer", () => {
  const m = new MetricsTableMeasurer(FONT_METRICS);

  it("measures the empty string as 0", () => {
    expect(m.measureWidth("", 12)).toBe(0);
  });

  it("scales linearly with font size", () => {
    const w10 = m.measureWidth("Hello, 1234", 10);
    const w20 = m.measureWidth("Hello, 1234", 20);
    expect(w20).toBeCloseTo(w10 * 2, 10);
    expect(m.measureHeight(20)).toBeCloseTo(m.measureHeight(10) * 2, 10);
  });

  it("is additive per character (kerning ignored by design)", () => {
    const whole = m.measureWidth("Type", 12);
    const parts =
      m.measureWidth("T", 12) +
      m.measureWidth("y", 12) +
      m.measureWidth("p", 12) +
      m.measureWidth("e", 12);
    expect(whole).toBeCloseTo(parts, 10);
  });

  it("falls back to defaultAdvance for unknown characters", () => {
    // Greek sigma is outside the table.
    const w = m.measureWidth("σ", 100);
    expect(w).toBeCloseTo(FONT_METRICS.defaultAdvance, 10);
    // Astral code points count once, not per surrogate half.
    expect(m.measureWidth("𝕏", 100)).toBeCloseTo(FONT_METRICS.defaultAdvance, 10);
  });

  it("digit widths are uniform (Helvetica tabular digits)", () => {
    const w0 = m.measureWidth("0", 12);
    for (const d of "123456789") {
      expect(m.measureWidth(d, 12)).toBeCloseTo(w0, 10);
    }
  });

  it("height is ascent+descent scaled from refSize", () => {
    const expected = ((FONT_METRICS.ascent + FONT_METRICS.descent) * 11) / FONT_METRICS.refSize;
    expect(m.measureHeight(11)).toBeCloseTo(expected, 10);
  });

  it("assigns 1.0 em advance to Unicode Geometric Shapes (U+25A0-U+25FF)", () => {
    for (let cp = 0x25a0; cp <= 0x25ff; cp++) {
      const ch = String.fromCodePoint(cp);
      expect(FONT_METRICS.advances[ch]).toBe(100);
    }
    for (const symbol of ["●", "■", "▲", "◆", "○", "□", "△", "◇"]) {
      expect(m.measureWidth(symbol, 11.5)).toBeCloseTo(11.5, 10);
    }
  });

  it("unpacks exact 2048-UPEM Helvetica glyph advances for all 299 table entries", () => {
    expect(Object.keys(FONT_METRICS.advances)).toHaveLength(299);
    expect(Object.is(FONT_METRICS.defaultAdvance, 55.615234375)).toBe(true);
    expect(Object.is(FONT_METRICS.advances["\u00AD"], 0)).toBe(true);
    expect(Object.is(FONT_METRICS.advances[" "], 27.783203125)).toBe(true);
    expect(Object.is(FONT_METRICS.advances["0"], 55.615234375)).toBe(true);
    expect(Object.is(FONT_METRICS.advances["M"], 83.30078125)).toBe(true);
    expect(Object.is(FONT_METRICS.advances["W"], 94.384765625)).toBe(true);
    expect(Object.is(FONT_METRICS.advances["@"], 101.513671875)).toBe(true);
    expect(Object.is(FONT_METRICS.advances["\u20AC"], 74.4140625)).toBe(true);
  });

  it("falls back to 1.0 em for unmapped non-ASCII symbols while keeping defaultAdvance for letters", () => {
    for (const symbol of ["★", "→", "✓", "🔴", "℃", "™", "⟶", "₹"]) {
      expect(m.measureWidth(symbol, 100)).toBeCloseTo(100, 10);
    }
    expect(m.measureWidth("σ", 100)).toBeCloseTo(FONT_METRICS.defaultAdvance, 10);
    expect(m.measureWidth("𝕏", 100)).toBeCloseTo(FONT_METRICS.defaultAdvance, 10);
  });

  it("keeps 1.0x width for Helvetica, Arial, and Roboto Condensed stacks", () => {
    const sample = "Andalusia (solid)";
    const baseline = m.measureWidth(sample, 11.5);
    for (const fontFamily of [
      "Helvetica, Arial, sans-serif",
      'Arial, "Helvetica Neue", Helvetica, sans-serif',
      '"Helvetica Neue", sans-serif',
      '"Roboto Condensed", "Arial Narrow", Arial, sans-serif',
      '"Arial Narrow", sans-serif',
    ]) {
      const scaled = new MetricsTableMeasurer(FONT_METRICS, fontFamily);
      expect(scaled.measureWidth(sample, 11.5)).toBeCloseTo(baseline, 10);
    }
  });

  it("applies a conservative width profile for wider non-Helvetica font stacks", () => {
    const baselineAscii = m.measureWidth("Andalusia (solid)", 11.5);
    const mona = new MetricsTableMeasurer(
      FONT_METRICS,
      '"Mona Sans", Helvetica, Arial, sans-serif',
    );
    const inter = new MetricsTableMeasurer(FONT_METRICS, "Inter, sans-serif");
    const dejavu = new MetricsTableMeasurer(FONT_METRICS, '"DejaVu Sans", sans-serif');
    const mono = new MetricsTableMeasurer(FONT_METRICS, '"DejaVu Sans Mono", monospace');

    // Primary family drives the profile even when Helvetica appears later as a fallback.
    expect(mona.measureWidth("Andalusia (solid)", 11.5)).toBeGreaterThanOrEqual(
      baselineAscii * 1.08,
    );
    expect(inter.measureWidth("Andalusia (solid)", 11.5)).toBeGreaterThanOrEqual(
      baselineAscii * 1.08,
    );
    // Must not under-estimate Chromium-measured widths for Mona Sans and DejaVu Sans (#2056).
    expect(mona.measureWidth("Opposite party (●)", 11.5)).toBeGreaterThanOrEqual(99.5);
    expect(dejavu.measureWidth("Opposite party (●)", 11.5)).toBeGreaterThanOrEqual(108.17);
    expect(dejavu.measureWidth("Andalusia (solid)", 11.5)).toBeGreaterThanOrEqual(95.58);
    expect(mono.measureWidth("Andalusia (solid)", 11.5)).toBeGreaterThanOrEqual(
      baselineAscii * 1.2,
    );

    // Additivity and linearity remain exact under the width factor.
    const whole = mona.measureWidth("Type", 12);
    const parts =
      mona.measureWidth("T", 12) +
      mona.measureWidth("y", 12) +
      mona.measureWidth("p", 12) +
      mona.measureWidth("e", 12);
    expect(whole).toBeCloseTo(parts, 10);
    expect(mona.measureWidth("Type", 24)).toBeCloseTo(whole * 2, 10);
  });
});
