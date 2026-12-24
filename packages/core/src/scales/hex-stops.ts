/** Unpack `rrggbbrrggbb…` into `#rrggbb` stops. Packed color tables compress better than arrays. */
export function hexStops(packed: string): readonly string[] {
  return packed.match(/.{6}/g)!.map((hex) => `#${hex}`);
}
