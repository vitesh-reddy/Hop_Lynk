/**
 * A figure whose characters drop into place one after another on load.
 * Screen readers and tests read the whole value from the hidden copy.
 */
export const SettlingNumber = ({ value, delay = 0, className = '' }) => {
  const text = String(value);
  return (
    <span className={`inline-flex ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex">
        {[...text].map((char, i) => (
          <span key={i} className="inline-block motion-safe:animate-settle" style={{ animationDelay: `${delay + i * 45}ms` }}>
            {char === ' ' ? '\u00a0' : char}
          </span>
        ))}
      </span>
    </span>
  );
};
