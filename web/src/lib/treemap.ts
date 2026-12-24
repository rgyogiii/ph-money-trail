/** A box in percent of the width and the height of the map. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The height of the map in the units of the layout. The width is the height times the ratio. */
const HEIGHT = 100;

/** The part of the map that has no box yet, in the units of the layout. */
type Space = Box;

/** The largest side ratio among the boxes of a row that lies along a side of the free space. */
function worstRatio(areas: ReadonlyArray<number>, side: number): number {
  let sum = 0;
  for (const area of areas) sum += area;
  const depth = sum / side;
  let worst = 1;
  for (const area of areas) {
    const length = area / depth;
    worst = Math.max(worst, length / depth, depth / length);
  }
  return worst;
}

/** Places a row along the shorter side of the free space, adds its boxes, and returns the space that is left. */
function placeRow(
  areas: ReadonlyArray<number>,
  space: Space,
  boxes: Array<Box>,
): Space {
  let sum = 0;
  for (const area of areas) sum += area;
  const { left, top, width, height } = space;
  const isColumn = width >= height;
  const depth = sum / (isColumn ? height : width);
  let offset = 0;
  for (const area of areas) {
    const length = area / depth;
    if (isColumn) {
      boxes.push({ left, top: top + offset, width: depth, height: length });
    } else {
      boxes.push({ left: left + offset, top, width: length, height: depth });
    }
    offset += length;
  }
  if (isColumn) {
    return { left: left + depth, top, width: width - depth, height };
  }
  return { left, top: top + depth, width, height: height - depth };
}

/**
 * Lays out values, largest first, as boxes that fill a map. The area of a box is its share of the sum.
 * `ratio` is the width of the map divided by its height. It uses the squarified layout: a row takes the next value
 * only while that keeps its boxes closer to squares, so a name fits into more of them.
 */
export function treemap(
  values: ReadonlyArray<number>,
  ratio: number,
): Array<Box> {
  let sum = 0;
  for (const value of values) sum += value;
  const width = HEIGHT * ratio;
  const boxes: Array<Box> = [];
  let space: Space = { left: 0, top: 0, width, height: HEIGHT };
  let row: Array<number> = [];
  for (const value of values) {
    const area = (value / sum) * width * HEIGHT;
    const side = Math.min(space.width, space.height);
    const next = [...row, area];
    if (row.length > 0 && worstRatio(next, side) > worstRatio(row, side)) {
      space = placeRow(row, space, boxes);
      row = [area];
    } else {
      row = next;
    }
  }
  if (row.length > 0) placeRow(row, space, boxes);
  // The height already runs from 0 to 100. The width needs the scale of percent too.
  return boxes.map((box) => ({
    ...box,
    left: box.left / ratio,
    width: box.width / ratio,
  }));
}
