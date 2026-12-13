import { Link } from 'react-router-dom';
import { FieldLayout } from '../layouts/FieldLayout';
import { buttonClass } from '../components/ui/Button';

export const LinkExpiredPage = () => {
  return (
    <FieldLayout code="/r/ended">
      <h1 className="text-5xl font-extrabold tracking-tight font-stretch-condensed sm:text-6xl">
        This link has ended
      </h1>
      <p className="mt-5 text-lg text-on-field-quiet">
        Its owner turned it off, it passed its expiry date, or it reached its click limit.
        Ask the person who shared it for a new one.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/" className={buttonClass('inverse', 'lg')}>
          Go to Hop Lynk
        </Link>
        <Link to="/dashboard" className={buttonClass('onField', 'lg')}>
          Open dashboard
        </Link>
      </div>
    </FieldLayout>
  );
};
