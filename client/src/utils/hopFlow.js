/**
 * Keeps the `max` largest items and folds the rest into one "Other" item.
 * Clicks counted in `total` but missing from the list, such as a source past
 * the API's top 10, are folded into "Other" too.
 * @param {{ name: string, value: number }[]} items
 * @param {number} max
 * @param {number} [total]
 * @returns {{ name: string, value: number, isOther?: boolean }[]}
 */
export const capItems = (items = [], max, total = 0) => {
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const kept = sorted.slice(0, max);
  const listed = sorted.reduce((sum, item) => sum + item.value, 0);
  const keptSum = kept.reduce((sum, item) => sum + item.value, 0);
  const other = Math.max(total, listed) - keptSum;
  return other > 0 ? [...kept, { name: 'Other', value: other, isOther: true }] : kept;
};

/**
 * One filled ribbon between two vertical edges, with its sides as cubic curves.
 * `a` and `b` are { x, y0, y1 }.
 */
const ribbonPath = (a, b, point) => {
  const xm = (a.x + b.x) / 2;
  return [
    `M${point(a.x, a.y0)}`,
    `C${point(xm, a.y0)} ${point(xm, b.y0)} ${point(b.x, b.y0)}`,
    `L${point(b.x, b.y1)}`,
    `C${point(xm, b.y1)} ${point(xm, a.y1)} ${point(a.x, a.y1)}`,
    'Z',
  ].join(' ');
};

/**
 * Stacks one side's ribbons into the node, and spreads their outer ends so each
 * label gets at least `minSlot` of room.
 */
const layoutSide = (items, { nodeY0, nodeSpan, height, minSlot, maxGap }) => {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total === 0) return { total, ribbons: [] };

  const thickness = items.map((item) => (item.value / total) * nodeSpan);
  const slots = thickness.map((t) => Math.max(t, minSlot));
  const slotSum = slots.reduce((sum, s) => sum + s, 0);
  const gap = items.length > 1 ? Math.max(0, Math.min(maxGap, (height - slotSum) / (items.length - 1))) : 0;
  const stack = slotSum + gap * (items.length - 1);

  let nodeY = nodeY0;
  let slotY = (height - stack) / 2;
  const ribbons = items.map((item, index) => {
    const t = thickness[index];
    const outer = slotY + slots[index] / 2;
    const ribbon = {
      ...item,
      index,
      thickness: t,
      outerY: outer,
      outer: { y0: outer - t / 2, y1: outer + t / 2 },
      inner: { y0: nodeY, y1: nodeY + t },
    };
    nodeY += t;
    slotY += slots[index] + gap;
    return ribbon;
  });
  return { total, ribbons };
};

/**
 * Lays out a hop flow: sources on the left narrow into the short link's node,
 * and widen out to the destinations on the right. Ribbon widths follow the
 * click counts, each side scaled to the node's span.
 *
 * Coordinates run along the flow (x) and across it (y). With `vertical`, the
 * paths come out with the two swapped, so the flow runs top to bottom.
 *
 * @param {object} options
 * @param {{ name: string, value: number }[]} options.sources
 * @param {{ name: string, value: number }[]} options.destinations
 * @param {number} options.length    Size along the flow
 * @param {number} options.breadth   Size across the flow
 * @param {number} options.inset     Room kept for labels at each end
 * @param {number} options.nodeLength
 * @param {number} options.nodeSpan  The node's size across the flow
 * @param {number} [options.minSlot] Smallest room across the flow for one label
 * @param {number} [options.maxGap]  Largest gap between two labels
 * @param {boolean} [options.vertical]
 */
export const layoutHopFlow = ({
  sources,
  destinations,
  length,
  breadth,
  inset,
  nodeLength,
  nodeSpan,
  minSlot = 36,
  maxGap = 32,
  vertical = false,
}) => {
  const point = vertical ? (x, y) => `${round(y)},${round(x)}` : (x, y) => `${round(x)},${round(y)}`;
  const node = {
    x0: (length - nodeLength) / 2,
    x1: (length + nodeLength) / 2,
    y0: (breadth - nodeSpan) / 2,
    y1: (breadth + nodeSpan) / 2,
  };
  const sideOptions = { nodeY0: node.y0, nodeSpan, height: breadth, minSlot, maxGap };
  const left = layoutSide(sources, sideOptions);
  const right = layoutSide(destinations, sideOptions);

  const withPaths = (ribbons, outerX, innerX, total) =>
    ribbons.map((r) => ({
      ...r,
      share: r.value / total,
      path:
        outerX < innerX
          ? ribbonPath({ x: outerX, ...r.outer }, { x: innerX, ...r.inner }, point)
          : ribbonPath({ x: innerX, ...r.inner }, { x: outerX, ...r.outer }, point),
    }));

  return {
    node,
    point,
    sourceTotal: left.total,
    destinationTotal: right.total,
    sources: withPaths(left.ribbons, inset, node.x0, left.total),
    destinations: withPaths(right.ribbons, length - inset, node.x1, right.total),
    inset,
    length,
  };
};

/**
 * The path one click takes: along its source's ribbon, through the node, and
 * out along its destination's ribbon.
 */
export const hopPath = (layout, source, destination) => {
  const { node, point, inset, length } = layout;
  const from = (source.inner.y0 + source.inner.y1) / 2;
  const to = (destination.inner.y0 + destination.inner.y1) / 2;
  const xIn = (inset + node.x0) / 2;
  const xOut = (node.x1 + length - inset) / 2;
  return [
    `M${point(inset, source.outerY)}`,
    `C${point(xIn, source.outerY)} ${point(xIn, from)} ${point(node.x0, from)}`,
    `L${point(node.x1, to)}`,
    `C${point(xOut, to)} ${point(xOut, destination.outerY)} ${point(length - inset, destination.outerY)}`,
  ].join(' ');
};

const round = (n) => Math.round(n * 10) / 10;
