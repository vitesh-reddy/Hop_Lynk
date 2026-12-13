const dots = {
  active: 'bg-ok',
  inactive: 'bg-faint',
  expired: 'bg-warn',
};

export const Badge = ({ children, variant = 'active', className = '' }) => {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-quiet ${className}`}>
      <span className={`h-2 w-2 rounded-full ${dots[variant]}`} aria-hidden="true" />
      {children}
    </span>
  );
};

export const LinkStatus = ({ url, className }) => {
  if (!url.isActive) return <Badge variant="inactive" className={className}>Off</Badge>;
  if (url.expiresAt && new Date() > new Date(url.expiresAt)) return <Badge variant="expired" className={className}>Expired</Badge>;
  if (url.maxClicks && url.totalClicks >= url.maxClicks) return <Badge variant="expired" className={className}>Limit reached</Badge>;
  return <Badge variant="active" className={className}>Live</Badge>;
};
