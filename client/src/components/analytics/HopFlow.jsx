import { useState } from 'react';
import { useElementSize } from '../../hooks/useElementSize';
import { capItems, layoutHopFlow } from '../../utils/hopFlow';
import { countryName, formatShare } from '../../utils/formatters';
import { HopPills } from './HopPills';

const MAX_ITEMS = 6;
// Literal class names, so Tailwind finds them; sources take the categorical colours in order
const SOURCE_FILLS = ['fill-cat-1', 'fill-cat-2', 'fill-cat-3', 'fill-cat-4', 'fill-cat-5', 'fill-cat-6'];
const SOURCE_SWATCHES = ['bg-cat-1', 'bg-cat-2', 'bg-cat-3', 'bg-cat-4', 'bg-cat-5', 'bg-cat-6'];
// Until the box is measured, as in a test, the flow is laid out at this length
const FALLBACK_LENGTH = 960;

const views = {
  countries: { label: 'Countries', toItems: (countries) => countries.map((c) => ({ ...c, name: countryName(c.name) })), ofClick: (click) => countryName(click.country) },
  devices: { label: 'Devices', toItems: (_, devices) => devices, ofClick: (click) => click.device },
};

const fillOf = (ribbon, side) => {
  if (ribbon.isOther) return 'fill-cat-other';
  return side === 'sources' ? SOURCE_FILLS[ribbon.index] : 'fill-brand';
};

/**
 * The swatch class each source gets in the flow, for marking it elsewhere on
 * the page; a source folded into Other gets Other's.
 */
export const sourceSwatch = (sources, total) => {
  const kept = capItems(sources, MAX_ITEMS, total);
  return (name) => {
    const index = kept.findIndex((s) => s.name === name && !s.isOther);
    return index === -1 ? 'bg-cat-other' : SOURCE_SWATCHES[index];
  };
};

// The ribbon a click belongs to, or Other when its name was folded away
const ribbonFor = (ribbons, name) => ribbons.find((r) => r.name === name) || ribbons.find((r) => r.isOther);

/**
 * The hop flow: where a link's clicks came from on the left, the link in the
 * middle, and where they were opened on the right. Ribbon widths are click
 * counts. Pointing at, or tabbing to, a label picks out its ribbon and gives
 * its exact count and share; a click keeps it picked.
 */
export const HopFlow = ({ sources = [], countries = [], devices = [], total = 0, recent = [] }) => {
  const [view, setView] = useState('countries');
  const [hovered, setHovered] = useState(null);
  const [pinned, setPinned] = useState(null);
  const [ref, { width }] = useElementSize();

  const left = capItems(sources, MAX_ITEMS, total);
  const right = capItems(views[view].toItems(countries, devices), MAX_ITEMS, total);
  const length = width || FALLBACK_LENGTH;
  const breadth = Math.max(250, Math.max(left.length, right.length) * 50);
  // A phone gives the names more of the width, so they can wrap instead of being cut
  const inset = length < 560 ? length * 0.36 : Math.min(210, Math.max(104, length * 0.22));
  const layout = layoutHopFlow({
    sources: left,
    destinations: right,
    length,
    breadth,
    inset,
    nodeLength: 14,
    nodeSpan: breadth * 0.6,
  });

  const sideTotal = { sources: layout.sourceTotal, destinations: layout.destinationTotal };
  const picked = hovered || pinned;
  const isPicked = (side, ribbon) => picked?.side === side && picked.name === ribbon.name;
  const pickedRibbon = picked && layout[picked.side].find((r) => r.name === picked.name);
  const shown = left.length > 0 && right.length > 0;

  const hops = recent
    .map((click) => ({
      source: ribbonFor(layout.sources, click.source || 'Direct'),
      destination: ribbonFor(layout.destinations, views[view].ofClick(click)),
    }))
    .filter((hop) => hop.source && hop.destination);

  const labelFor = (side, ribbon) => (
    <li key={ribbon.name} className="absolute inset-x-0 -translate-y-1/2" style={{ top: ribbon.outerY }}>
      <button
        type="button"
        aria-pressed={pinned?.side === side && pinned.name === ribbon.name}
        aria-label={`${ribbon.name}: ${ribbon.value.toLocaleString('en-US')} clicks, ${formatShare(ribbon.value, sideTotal[side])}`}
        onMouseEnter={() => setHovered({ side, name: ribbon.name })}
        onMouseLeave={() => setHovered(null)}
        onFocus={() => setHovered({ side, name: ribbon.name })}
        onBlur={() => setHovered(null)}
        onClick={() => setPinned((prev) => (prev?.side === side && prev.name === ribbon.name ? null : { side, name: ribbon.name }))}
        className={`flex w-full max-w-full flex-col rounded-control px-1 py-1 transition-opacity sm:px-2 ${
          side === 'sources' ? 'items-end text-right' : 'items-start text-left'
        } ${picked && !isPicked(side, ribbon) ? 'opacity-40' : ''}`}
      >
        <span className="flex max-w-full items-center gap-1.5">
          {side === 'sources' && (
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${ribbon.isOther ? 'bg-cat-other' : SOURCE_SWATCHES[ribbon.index]}`} aria-hidden="true" />
          )}
          <span className="text-sm font-semibold leading-tight text-ink [overflow-wrap:anywhere] sm:text-base">{ribbon.name}</span>
        </span>
        <span className="text-sm tabular-nums text-faint">{formatShare(ribbon.value, sideTotal[side])}</span>
      </button>
    </li>
  );

  return (
    <figure>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <span className="text-sm font-semibold text-faint">Came from</span>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-faint">Opened in</span>
          <div className="inline-flex rounded-full bg-raised p-1" role="group" aria-label="Show where clicks were opened by">
            {Object.entries(views).map(([key, { label }]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => {
                  setView(key);
                  setPinned(null);
                }}
                className={`h-8 rounded-full px-3.5 text-sm font-semibold transition-colors ${
                  view === key ? 'bg-ink text-page' : 'text-quiet hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div ref={ref} className="relative mt-6" style={{ height: breadth }}>
        {shown ? (
          <>
            <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 ${length} ${breadth}`} aria-hidden="true">
              <g>
                {layout.sources.map((r) => (
                  <path
                    key={r.name}
                    d={r.path}
                    className={`${fillOf(r, 'sources')} stroke-surface origin-right transform-fill transition-opacity duration-300 motion-safe:animate-unfurl ${
                      picked && !isPicked('sources', r) ? 'opacity-15' : 'opacity-90'
                    }`}
                    strokeWidth="2"
                    style={{ animationDelay: `${r.index * 70}ms` }}
                    onMouseEnter={() => setHovered({ side: 'sources', name: r.name })}
                    onMouseLeave={() => setHovered(null)}
                  />
                ))}
              </g>
              <g key={view}>
                {layout.destinations.map((r) => (
                  <path
                    key={r.name}
                    d={r.path}
                    className={`${fillOf(r, 'destinations')} stroke-surface origin-left transform-fill transition-opacity duration-300 motion-safe:animate-unfurl ${
                      picked && !isPicked('destinations', r) ? 'opacity-15' : r.isOther ? 'opacity-90' : 'opacity-60'
                    }`}
                    strokeWidth="2"
                    style={{ animationDelay: `${450 + r.index * 70}ms` }}
                    onMouseEnter={() => setHovered({ side: 'destinations', name: r.name })}
                    onMouseLeave={() => setHovered(null)}
                  />
                ))}
              </g>
              <rect
                x={layout.node.x0}
                y={layout.node.y0 - 6}
                width={layout.node.x1 - layout.node.x0}
                height={layout.node.y1 - layout.node.y0 + 12}
                rx="7"
                className="fill-ink"
              />
              {hops.length > 0 && <HopPills key={`pills-${view}`} layout={layout} hops={hops} />}
            </svg>

            <ul aria-label="Where clicks came from" className="absolute left-0 top-0 h-full" style={{ width: inset - 8 }}>
              {layout.sources.map((r) => labelFor('sources', r))}
            </ul>
            <ul aria-label={`Where clicks were opened, by ${views[view].label.toLowerCase()}`} className="absolute right-0 top-0 h-full" style={{ width: inset - 8 }}>
              {layout.destinations.map((r) => labelFor('destinations', r))}
            </ul>
          </>
        ) : (
          <p className="flex h-full items-center justify-center text-base text-faint">The flow fills in after the first click.</p>
        )}
      </div>

      <figcaption className="mt-5 min-h-6 text-base text-quiet" aria-live="polite">
        {pickedRibbon
          ? `${pickedRibbon.name}: ${pickedRibbon.value.toLocaleString('en-US')} clicks, ${formatShare(pickedRibbon.value, sideTotal[picked.side])} of ${sideTotal[picked.side].toLocaleString('en-US')}`
          : hops.length > 0
            ? `Orange pills replay the ${hops.length} latest clicks. Point at a name for its exact count.`
            : 'Point at a name, or tab to it, for its exact count.'}
      </figcaption>
    </figure>
  );
};
