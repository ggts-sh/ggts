/** Shared synthetic micro-datasets for dogfooded 30x30px Reference pictograms. */
export const PTS = [
  { x: 1, y: 1.4 },
  { x: 2, y: 3.2 },
  { x: 3, y: 2.3 },
  { x: 4, y: 4.1 },
  { x: 5, y: 3.6 },
];

export const BARS = [
  { x: "a", y: 2.1 },
  { x: "b", y: 4.4 },
  { x: "c", y: 3.0 },
  { x: "d", y: 3.7 },
];

export const DIST = [
  1.1, 1.3, 1.8, 2.0, 2.2, 2.2, 2.4, 2.6, 2.7, 2.8, 2.9, 3.0, 3.1, 3.3, 3.6, 3.9, 4.2, 4.6,
].map((x) => ({ x }));

export const BOX_DATA = [
  { g: "a", y: 1 },
  { g: "a", y: 2 },
  { g: "a", y: 2.4 },
  { g: "a", y: 3.1 },
  { g: "a", y: 4.2 },
  { g: "b", y: 2 },
  { g: "b", y: 3 },
  { g: "b", y: 3.3 },
  { g: "b", y: 4.4 },
  { g: "b", y: 5.0 },
];

export const GRID_3X3 = [0, 1, 2].flatMap((x) =>
  [0, 1, 2].map((y) => ({ x, y, v: (x + 1) * (y + 1) + (x === 1 && y === 1 ? 4 : 0) })),
);

export const CLOUD_2D = [
  { x: 1.1, y: 1.2 },
  { x: 1.4, y: 1.6 },
  { x: 1.8, y: 1.9 },
  { x: 2.0, y: 2.1 },
  { x: 2.1, y: 2.3 },
  { x: 2.3, y: 2.2 },
  { x: 2.5, y: 2.6 },
  { x: 2.7, y: 2.4 },
  { x: 2.9, y: 2.9 },
  { x: 3.1, y: 3.2 },
  { x: 3.4, y: 3.5 },
  { x: 3.7, y: 3.1 },
  { x: 2.2, y: 3.0 },
  { x: 3.0, y: 2.0 },
];

export const POLY = [
  { x: 0.5, y: 1, g: "a" },
  { x: 3.2, y: 0.6, g: "a" },
  { x: 4.0, y: 2.8, g: "a" },
  { x: 2.1, y: 4.2, g: "a" },
  { x: 0.8, y: 3.0, g: "a" },
];

export const SF_DATA = [
  {
    id: "r1",
    label: "R",
    geometry: JSON.stringify({
      type: "Polygon",
      coordinates: [
        [
          [0, 0.5],
          [2.4, 0.2],
          [3, 2.2],
          [1.6, 3.4],
          [0.2, 2.4],
          [0, 0.5],
        ],
      ],
    }),
  },
];

export const RANGES = [
  { x: "a", y: 2.4, ymin: 1.3, ymax: 3.5 },
  { x: "b", y: 3.6, ymin: 2.5, ymax: 4.8 },
  { x: "c", y: 2.0, ymin: 1.0, ymax: 3.1 },
];

export const RIBBON = [
  { x: 1, ymin: 1.0, ymax: 2.2, y: 1.6 },
  { x: 2, ymin: 1.8, ymax: 3.5, y: 2.7 },
  { x: 3, ymin: 1.4, ymax: 2.9, y: 2.1 },
  { x: 4, ymin: 2.4, ymax: 4.4, y: 3.4 },
];

export const PATH_DATA = [
  { x: 1, y: 1 },
  { x: 3.5, y: 1.4 },
  { x: 1.5, y: 3.2 },
  { x: 4, y: 3.8 },
  { x: 2.5, y: 4.8 },
];

export const COUNT_CATS = [
  { x: "a" },
  { x: "a" },
  { x: "b" },
  { x: "b" },
  { x: "b" },
  { x: "b" },
  { x: "c" },
  { x: "c" },
  { x: "c" },
];

export const OVERPLOT_PTS = [
  { x: 1, y: 1 },
  { x: 1, y: 1 },
  { x: 2, y: 2 },
  { x: 2, y: 2 },
  { x: 2, y: 2 },
  { x: 2, y: 2 },
  { x: 3, y: 1.5 },
];
