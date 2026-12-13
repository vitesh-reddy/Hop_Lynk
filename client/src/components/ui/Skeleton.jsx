export const Skeleton = ({ className = '', count = 1 }) => {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`rounded-control bg-line motion-safe:animate-pulse ${className}`} />
      ))}
    </>
  );
};

// Matches a link row's height, so the list doesn't jump when the links arrive
export const SkeletonRows = ({ rows = 5 }) => (
  <div aria-hidden="true">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-6 px-6 py-6">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-5 flex-1" />
        <Skeleton className="h-7 w-28 max-md:hidden" />
        <Skeleton className="h-7 w-16" />
      </div>
    ))}
  </div>
);
