import { formatShare } from '../../utils/formatters';

/**
 * A ranked list of counts: the name, then a bar scaled to the largest row with
 * its count at the tip, and its share on hover. One variable, so every bar
 * shares the brand colour.
 */
export const BarList = ({ title, data, id }) => {
  if (!data || data.length === 0) {
    return (
      <section aria-labelledby={id}>
        <h3 id={id} className="text-xl font-bold text-ink">{title}</h3>
        <p className="mt-3 text-sm text-faint">No clicks yet</p>
      </section>
    );
  }

  const max = Math.max(...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="text-xl font-bold text-ink">{title}</h3>
      <ul className="mt-4 space-y-3">
        {data.map((item, i) => (
          <li key={item.name} title={`${item.name}: ${formatShare(item.value, total)} of clicks`}>
            <span className="block truncate text-sm font-medium text-ink">{item.name}</span>
            <span className="mt-1 flex items-center gap-2">
              <span
                className="h-2.5 min-w-1 origin-left rounded-full bg-brand motion-safe:animate-unfurl"
                style={{ width: `calc((100% - 3.5rem) * ${item.value / max})`, animationDelay: `${i * 60}ms` }}
              />
              <span className="text-sm font-semibold tabular-nums text-ink">{item.value.toLocaleString('en-US')}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
