import { useState } from 'react';
import { formatDay } from '../../utils/formatters';

const sizes = {
  // A link row's last 14 days
  mini: { strip: 'h-7 gap-[3px]', bar: 'w-1', label: false },
  full: { strip: 'h-32 sm:h-40 gap-[3px] sm:gap-1.5', bar: 'w-full max-w-6', label: true },
};

/**
 * Clicks per day as a pulse: one pill per day, centred on a line, so busy days
 * swell. The last day, still counting, is orange. A row's quiet fortnight
 * shows as a line of grey dots.
 */
export const PulseStrip = ({ days = [], size = 'full' }) => {
  const [hovered, setHovered] = useState(null);
  const { strip, bar, label } = sizes[size];
  const total = days.reduce((sum, d) => sum + d.clicks, 0);
  const max = Math.max(1, ...days.map((d) => d.clicks));
  // The peak is labelled unless it sits too close to today's label
  const peak = days.findIndex((d) => d.clicks === max);
  const labelPeak = peak < days.length - 3;
  const summary = `${total.toLocaleString('en-US')} clicks over ${days.length} days`;

  if (total === 0 && label) {
    return <p className="flex h-32 items-center text-base text-faint">No clicks in these days yet</p>;
  }

  return (
    <figure className="relative">
      <div className={`flex items-center ${strip}`} role="img" aria-label={summary} onMouseLeave={() => setHovered(null)}>
        {days.map((day, i) => {
          const isToday = i === days.length - 1;
          return (
            <span
              key={day.date}
              className="relative flex h-full flex-1 items-center justify-center"
              onMouseEnter={label ? () => setHovered(i) : undefined}
              title={label ? undefined : `${formatDay(day.date)}: ${day.clicks} clicks`}
            >
              <span
                className={`${bar} min-h-1 rounded-full motion-safe:animate-grow ${total === 0 ? 'bg-line' : isToday ? 'bg-signal' : 'bg-brand'} ${
                  hovered !== null && hovered !== i ? 'opacity-35' : ''
                } transition-opacity`}
                style={{ height: `${(day.clicks / max) * 100}%`, animationDelay: `${i * 18}ms` }}
              />
              {label && ((labelPeak && i === peak) || isToday || hovered === i) && (
                <span
                  className={`pointer-events-none absolute bottom-full mb-1 whitespace-nowrap text-xs font-semibold tabular-nums ${
                    hovered === i ? 'z-10 rounded-full bg-ink px-2 py-0.5 text-page' : 'text-quiet'
                  } ${hovered !== null && hovered !== i ? 'invisible' : ''}`}
                >
                  {hovered === i ? `${formatDay(day.date)}: ${day.clicks.toLocaleString('en-US')}` : day.clicks.toLocaleString('en-US')}
                </span>
              )}
            </span>
          );
        })}
      </div>
      {label && (
        <figcaption className="mt-3 flex justify-between text-sm text-faint">
          <span>{formatDay(days[0].date)}</span>
          <span className="sr-only">{summary}</span>
          <span>Today</span>
        </figcaption>
      )}
      {label && (
        <table className="sr-only">
          <caption>Clicks per day</caption>
          <thead>
            <tr><th scope="col">Day</th><th scope="col">Clicks</th></tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.date}><td>{formatDay(day.date)}</td><td>{day.clicks}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
};
