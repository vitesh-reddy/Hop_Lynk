import { hopPath } from '../../utils/hopFlow';

const HOP_SECONDS = 2.6;
const STAGGER_SECONDS = 0.9;

/**
 * Orange pills that travel one after another along each hop's path, through
 * the node, then wait for the rest before going again. Hidden when the visitor
 * asks for reduced motion.
 * @param {{ layout: object, hops: { source: object, destination: object }[], ringClass?: string }} props
 */
export const HopPills = ({ layout, hops, ringClass = 'stroke-surface' }) => {
  const period = hops.length * STAGGER_SECONDS + HOP_SECONDS;
  return (
    <g className="motion-reduce:hidden" aria-hidden="true">
      {hops.map(({ source, destination }, i) => {
        const start = (i * STAGGER_SECONDS) / period;
        const end = (i * STAGGER_SECONDS + HOP_SECONDS) / period;
        const fade = 0.25 / period;
        return (
          <rect key={i} x="-9" y="-4" width="18" height="8" rx="4" opacity="0" className={`fill-signal ${ringClass}`} strokeWidth="2">
            <animateMotion
              dur={`${period}s`}
              repeatCount="indefinite"
              path={hopPath(layout, source, destination)}
              rotate="auto"
              calcMode="linear"
              keyPoints="0;0;1;1"
              keyTimes={`0;${start};${end};1`}
            />
            <animate
              attributeName="opacity"
              dur={`${period}s`}
              repeatCount="indefinite"
              values="0;0;1;1;0;0"
              keyTimes={`0;${start};${start + fade};${end - fade};${end};1`}
            />
          </rect>
        );
      })}
    </g>
  );
};
