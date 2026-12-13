import { Link } from 'react-router-dom';
import { FieldLayout } from '../layouts/FieldLayout';
import { buttonClass } from '../components/ui/Button';

export const LinkNotFoundPage = () => {
  return (
    <FieldLayout code="/r/?">
      <h1 className="text-5xl font-extrabold tracking-tight font-stretch-condensed sm:text-6xl">
        No link uses this short code
      </h1>
      <p className="mt-5 text-lg text-on-field-quiet">
        The code may be mistyped, or its owner deleted the link. Check the message you got it from,
        or ask the sender for a new one.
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
