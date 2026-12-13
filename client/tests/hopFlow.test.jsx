import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { capItems, hopPath, layoutHopFlow } from '../src/utils/hopFlow.js';
import { HopFlow, sourceSwatch } from '../src/components/analytics/HopFlow.jsx';
import { HeroHops } from '../src/components/analytics/HeroHops.jsx';
import { stubBox } from './helpers.jsx';

const sources = [
  { name: 'Direct', value: 260 },
  { name: 'Instagram', value: 162 },
  { name: 'X', value: 120 },
];
const countries = [
  { name: 'US', value: 300 },
  { name: 'IN', value: 242 },
];
const devices = [
  { name: 'Mobile', value: 400 },
  { name: 'Desktop', value: 142 },
];

// The first number pair of an SVG path command, such as "M120,40"
const firstPoint = (path) => path.match(/^M([\d.-]+),([\d.-]+)/).slice(1).map(Number);

describe('capItems', () => {
  it('keeps every item when there are no more than the cap', () => {
    expect(capItems(sources, 6)).toEqual([...sources]);
  });

  it('folds everything past the cap into Other, largest first', () => {
    const items = capItems([{ name: 'a', value: 1 }, { name: 'b', value: 5 }, { name: 'c', value: 3 }], 2);
    expect(items).toEqual([{ name: 'b', value: 5 }, { name: 'c', value: 3 }, { name: 'Other', value: 1, isOther: true }]);
  });

  it('counts clicks the list leaves out as Other too', () => {
    expect(capItems(sources, 6, 600).at(-1)).toEqual({ name: 'Other', value: 58, isOther: true });
  });

  it('gives nothing for a missing list', () => {
    expect(capItems(undefined, 6)).toEqual([]);
  });
});

describe('layoutHopFlow', () => {
  const layout = (overrides = {}) =>
    layoutHopFlow({ sources, destinations: countries, length: 1000, breadth: 400, inset: 200, nodeLength: 20, nodeSpan: 240, ...overrides });

  it('makes ribbon widths proportional to clicks and stacks them through the node', () => {
    const { node, sources: left } = layout();
    expect(node).toEqual({ x0: 490, x1: 510, y0: 80, y1: 320 });
    expect(left.map((r) => Math.round(r.thickness))).toEqual([115, 72, 53]);
    expect(left[0].inner.y0).toBe(80);
    expect(left[1].inner.y0).toBeCloseTo(left[0].inner.y1);
    expect(left.at(-1).inner.y1).toBeCloseTo(320);
    expect(left[0].share).toBeCloseTo(260 / 542);
  });

  it('gives each label at least its slot, keeps gaps under the limit and centres the stack', () => {
    const { sources: left } = layout({ minSlot: 100, maxGap: 10 });
    // Slots of 115, 100 and 100 with two 10px gaps fill 335 of 400, so the stack starts at 32.5
    expect(left[0].outerY).toBeCloseTo(32.5 + 115 / 2, 0);
    expect(left[1].outerY - left[0].outerY).toBeCloseTo(115 / 2 + 10 + 50, 0);
    expect(left[2].outer.y1 - left[2].outer.y0).toBeCloseTo(left[2].thickness);
  });

  it('centres a single item and draws nothing for a side without clicks', () => {
    const { sources: left, destinations: right } = layout({ sources: [{ name: 'Direct', value: 9 }], destinations: [] });
    expect(left[0].outerY).toBe(200);
    expect(right).toEqual([]);
  });

  it('runs sources from the left edge and destinations out to the right edge', () => {
    const { sources: left, destinations: right } = layout();
    expect(firstPoint(left[0].path)[0]).toBe(200);
    expect(firstPoint(right[0].path)[0]).toBe(510);
    expect(right[0].path).toContain('800,');
  });

  it('swaps the axes when vertical, so the flow runs top to bottom', () => {
    const flat = layout();
    const upright = layout({ vertical: true });
    const [x, y] = firstPoint(flat.sources[0].path);
    expect(firstPoint(upright.sources[0].path)).toEqual([y, x]);
  });

  it('traces a hop from its source, through the node, to its destination', () => {
    const flow = layout();
    const path = hopPath(flow, flow.sources[1], flow.destinations[0]);
    expect(firstPoint(path)).toEqual([200, Math.round(flow.sources[1].outerY * 10) / 10]);
    expect(path).toContain(`L510,${Math.round(((flow.destinations[0].inner.y0 + flow.destinations[0].inner.y1) / 2) * 10) / 10}`);
    expect(path.trim().endsWith(`800,${Math.round(flow.destinations[0].outerY * 10) / 10}`)).toBe(true);
  });
});

describe('HopFlow', () => {
  const renderFlow = (props = {}) => render(<HopFlow sources={sources} countries={countries} devices={devices} total={542} {...props} />);
  const label = (name) => screen.getByRole('button', { name: new RegExp(`^${name}:`) });
  const readout = () => document.querySelector('figcaption').textContent;

  it('names each source and country with its share, and countries by name', () => {
    renderFlow();
    const from = within(screen.getByRole('list', { name: 'Where clicks came from' }));
    expect(from.getByRole('button', { name: 'Direct: 260 clicks, 48%' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'United States: 300 clicks, 55%' })).toBeTruthy();
    expect(readout()).toBe('Point at a name, or tab to it, for its exact count.');
  });

  it('picks out a ribbon on hover or focus and gives its exact count', () => {
    const { container } = renderFlow();
    fireEvent.mouseEnter(label('Instagram'));
    expect(readout()).toBe('Instagram: 162 clicks, 30% of 542');
    expect(label('Direct').className).toContain('opacity-40');
    expect(container.querySelectorAll('path.opacity-15')).toHaveLength(4);

    fireEvent.mouseLeave(label('Instagram'));
    expect(label('Direct').className).not.toContain('opacity-40');

    fireEvent.focus(label('India'));
    expect(readout()).toBe('India: 242 clicks, 45% of 542');
    fireEvent.blur(label('India'));
    expect(readout()).toBe('Point at a name, or tab to it, for its exact count.');
  });

  it('picks out a ribbon when the pointer is over the ribbon itself', () => {
    const { container } = renderFlow();
    const [direct, , , us] = container.querySelectorAll('path');
    fireEvent.mouseEnter(direct);
    expect(readout()).toBe('Direct: 260 clicks, 48% of 542');
    fireEvent.mouseLeave(direct);
    fireEvent.mouseEnter(us);
    expect(readout()).toBe('United States: 300 clicks, 55% of 542');
    fireEvent.mouseLeave(us);
    expect(readout()).toBe('Point at a name, or tab to it, for its exact count.');
  });

  it('keeps a clicked name picked until it is clicked again', () => {
    renderFlow();
    fireEvent.click(label('X'));
    expect(label('X').getAttribute('aria-pressed')).toBe('true');
    expect(readout()).toBe('X: 120 clicks, 22% of 542');

    fireEvent.click(label('X'));
    expect(label('X').getAttribute('aria-pressed')).toBe('false');
    expect(readout()).toBe('Point at a name, or tab to it, for its exact count.');
  });

  it('switches the right side to devices, and drops a picked country', () => {
    const { container } = renderFlow({ recent: [{ source: 'X', country: 'US', device: 'Desktop' }] });
    fireEvent.click(label('India'));
    fireEvent.click(screen.getByRole('button', { name: 'Devices' }));

    expect(screen.getByRole('button', { name: 'Devices' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('list', { name: 'Where clicks were opened, by devices' })).toBeTruthy();
    expect(label('Mobile')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^India:/ })).toBeNull();
    expect(readout()).toBe('Orange pills replay the 1 latest clicks. Point at a name for its exact count.');
    expect(container.querySelectorAll('animateMotion')).toHaveLength(1);
  });

  it('folds sources past the six biggest into Other, and colours Other grey on both sides', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ name: `Site ${i + 1}`, value: 80 - i }));
    const { container } = renderFlow({ sources: many, total: 620 });
    const from = within(screen.getByRole('list', { name: 'Where clicks came from' }));
    expect(from.getByRole('button', { name: 'Other: 155 clicks, 25%' })).toBeTruthy();
    expect(container.querySelectorAll('path.fill-cat-other')).toHaveLength(2);
    expect(container.querySelectorAll('path.fill-cat-6')).toHaveLength(1);
  });

  it('replays the latest clicks as pills, sending unknown names to Other and a missing source to Direct', () => {
    const recent = [
      { source: 'Instagram', country: 'US', device: 'Mobile' },
      { country: 'IN', device: 'Desktop' },
      { source: 'Somewhere new', country: 'US', device: 'Mobile' },
      { source: 'Direct', country: 'FR', device: 'Mobile' },
    ];
    const { container } = renderFlow({ sources, countries, total: 600, recent });
    // Other exists on both sides here, since 600 is more than either list adds up to
    expect(container.querySelectorAll('animateMotion')).toHaveLength(4);
    expect(readout()).toBe('Orange pills replay the 4 latest clicks. Point at a name for its exact count.');
  });

  it('skips a click whose name has no ribbon and no Other to fall into', () => {
    const { container } = renderFlow({ recent: [{ source: 'Nowhere', country: 'US', device: 'Mobile' }] });
    expect(container.querySelectorAll('animateMotion')).toHaveLength(0);
  });

  it('says the flow fills in after the first click when there is nothing to draw', () => {
    renderFlow({ sources: [], countries: [], devices: [], total: 0 });
    expect(screen.getByText('The flow fills in after the first click.')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Where clicks came from' })).toBeNull();
  });

  it('lays itself out at the measured width, with a height set by the number of names', () => {
    const restore = stubBox(500, 300);
    const { container } = renderFlow();
    restore();
    expect(container.querySelector('svg').getAttribute('viewBox')).toBe('0 0 500 250');
  });
});

describe('sourceSwatch', () => {
  it('gives a source its ribbon colour, and a folded or unknown one the Other grey', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ name: `Site ${i + 1}`, value: 80 - i }));
    const swatch = sourceSwatch(many, 620);
    expect(swatch('Site 1')).toBe('bg-cat-1');
    expect(swatch('Site 6')).toBe('bg-cat-6');
    expect(swatch('Site 8')).toBe('bg-cat-other');
    expect(swatch(undefined)).toBe('bg-cat-other');
  });
});

describe('HeroHops', () => {
  let restore = () => {};
  afterEach(() => restore());

  it('is described as an illustration, and draws nothing until it is measured', () => {
    const { container } = render(<HeroHops />);
    expect(screen.getByRole('img', { name: /^Illustration: clicks from Instagram, Newsletter, X, QR poster, Direct hop through \/r\/winter-sale/ })).toBeTruthy();
    expect(container.querySelector('svg')).toBeNull();
  });

  it('draws five ribbons a side with moving pills once measured', () => {
    restore = stubBox(1200, 400);
    const { container } = render(<HeroHops />);
    expect(container.querySelectorAll('path')).toHaveLength(10);
    expect(container.querySelectorAll('animateMotion').length).toBeGreaterThan(0);
    expect(screen.getByText('India').style.right).toBe('0px');
  });

  it('runs top to bottom with four a side, and leaves the pills out when still', () => {
    restore = stubBox(390, 420);
    const { container } = render(<HeroHops vertical still />);
    expect(container.querySelectorAll('path')).toHaveLength(8);
    expect(container.querySelectorAll('animateMotion')).toHaveLength(0);
    expect(screen.queryByText('Direct')).toBeNull();
    expect(screen.getByText('Instagram').className).toContain('top-0');
    expect(screen.getByText('India').className).toContain('bottom-0');
  });
});
