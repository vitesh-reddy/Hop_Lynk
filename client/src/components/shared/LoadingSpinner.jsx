// Three dots taking turns, like a click hopping along
export const LoadingSpinner = ({ className = '' }) => (
  <div className={`flex items-center justify-center gap-2 ${className}`} role="img" aria-label="Loading">
    {[0, 1, 2].map((i) => (
      <span
        key={i}
        className="h-3 w-3 rounded-full bg-field motion-safe:animate-breathe"
        style={{ animationDelay: `${i * 200}ms` }}
      />
    ))}
  </div>
);
