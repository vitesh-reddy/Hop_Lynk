import { useElementSize } from '../../hooks/useElementSize';
import { layoutHopFlow } from '../../utils/hopFlow';
import { HopPills } from './HopPills';

// Made-up shares for the illustration; the landing page labels it as one
const SOURCES = [
  { name: 'Instagram', value: 34 },
  { name: 'Newsletter', value: 22 },
  { name: 'X', value: 18 },
  { name: 'QR poster', value: 14 },
  { name: 'Direct', value: 12 },
];
const DESTINATIONS = [
  { name: 'India', value: 30 },
  { name: 'United States', value: 26 },
  { name: 'Germany', value: 18 },
  { name: 'Brazil', value: 14 },
  { name: 'Japan', value: 12 },
];
// Which source each pill leaves from and which destination it lands in
const HOPS = [[0, 1], [2, 0], [1, 3], [0, 0], [3, 2], [4, 1], [1, 0], [0, 4], [2, 2], [3, 1]];
const RIBBON_OPACITY = ['opacity-45', 'opacity-35', 'opacity-30', 'opacity-25', 'opacity-20'];

/**
 * The landing page's hop flow: an illustration of clicks hopping from where
 * they were shared, through one short link set large, to where they're opened.
 * `vertical` runs it top to bottom, with four on each side, and `still`
 * leaves out the moving pills.
 */
export const HeroHops = ({ code = 'winter-sale', vertical = false, still = false }) => {
  const [boxRef, box] = useElementSize();
  const [slabRef, slab] = useElementSize();
  const count = vertical ? 4 : 5;
  const sources = SOURCES.slice(0, count);
  const destinations = DESTINATIONS.slice(0, count);

  const measured = box.width > 0 && slab.width > 0;
  const layout = measured
    ? layoutHopFlow({
        sources,
        destinations,
        length: vertical ? box.height : box.width,
        breadth: vertical ? box.width : box.height,
        inset: vertical ? 40 : Math.min(170, box.width * 0.13),
        nodeLength: vertical ? slab.height : slab.width,
        nodeSpan: vertical ? slab.width * 0.6 : slab.height,
        minSlot: vertical ? 64 : 40,
        maxGap: vertical ? 24 : 30,
        vertical,
      })
    : null;
  const hops = layout
    ? HOPS.filter(([s, d]) => s < count && d < count).map(([s, d]) => ({ source: layout.sources[s], destination: layout.destinations[d] }))
    : [];

  const label = (ribbon, side) => {
    if (vertical) {
      return (
        <span
          key={ribbon.name}
          className={`absolute w-20 -translate-x-1/2 text-center text-sm font-semibold leading-tight text-on-field ${side === 'sources' ? 'top-0' : 'bottom-0'}`}
          style={{ left: ribbon.outerY }}
        >
          {ribbon.name}
        </span>
      );
    }
    // Each name sits against the end of its own ribbon
    return (
      <span
        key={ribbon.name}
        className={`absolute -translate-y-1/2 whitespace-nowrap text-base font-semibold text-on-field lg:text-lg ${side === 'sources' ? 'text-right' : 'text-left'}`}
        style={{ top: ribbon.outerY, width: layout.inset - 16, [side === 'sources' ? 'left' : 'right']: 0 }}
      >
        {ribbon.name}
      </span>
    );
  };

  return (
    <div
      ref={boxRef}
      className={`relative ${vertical ? 'h-[26rem]' : 'h-[23rem] lg:h-[26rem]'}`}
      role="img"
      aria-label={`Illustration: clicks from ${sources.map((s) => s.name).join(', ')} hop through /r/${code} to ${destinations.map((d) => d.name).join(', ')}`}
    >
      {layout && (
        <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 ${box.width} ${box.height}`} aria-hidden="true">
          {[...layout.sources, ...layout.destinations].map((r, i) => (
            <path
              key={`${r.name}-${i}`}
              d={r.path}
              className={`fill-on-field stroke-field ${RIBBON_OPACITY[r.index]} transform-fill ${
                vertical ? 'motion-safe:animate-grow' : 'motion-safe:animate-unfurl'
              } ${i < count ? (vertical ? 'origin-bottom' : 'origin-right') : vertical ? 'origin-top' : 'origin-left'}`}
              strokeWidth="2"
              style={{ animationDelay: `${(i < count ? 300 : 900) + r.index * 80}ms` }}
            />
          ))}
          {!still && <HopPills layout={layout} hops={hops} ringClass="stroke-field" />}
        </svg>
      )}

      {layout && (
        <div aria-hidden="true">
          {layout.sources.map((r) => label(r, 'sources'))}
          {layout.destinations.map((r) => label(r, 'destinations'))}
        </div>
      )}

      {/* The short link, set as the knot every click passes through */}
      <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
        <span
          ref={slabRef}
          className={`relative inline-flex items-baseline rounded-sheet bg-on-field font-mono text-field shadow-float motion-safe:animate-rise-soon ${
            vertical ? 'px-5 py-4 text-[clamp(1.5rem,8.5vw,2.5rem)]' : 'px-7 py-6 text-[clamp(2.25rem,4.6vw,4.75rem)]'
          } font-stretch-condensed leading-none tracking-tight`}
        >
          <span className="font-light">/r/</span>
          <span className="font-bold">{code}</span>
        </span>
      </div>
    </div>
  );
};
