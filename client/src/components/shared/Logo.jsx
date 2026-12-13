import { Link } from 'react-router-dom';

/**
 * The mark is one hop: a click leaves the first dot and lands, orange, on the second.
 */
export const Logo = ({ to = '/', id, className = '' }) => (
  <Link to={to} id={id} className={`inline-flex items-center gap-2 rounded-full ${className}`}>
    <svg width="34" height="18" viewBox="0 0 34 18" aria-hidden="true">
      <circle cx="5" cy="13" r="3.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M8.5 11.5C12 2 22 2 25.5 11.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="0.5 4.5" />
      <circle cx="29" cy="13" r="4" className="fill-signal" />
    </svg>
    <span className="whitespace-nowrap text-xl font-extrabold tracking-tight font-stretch-condensed">Hop Lynk</span>
  </Link>
);
