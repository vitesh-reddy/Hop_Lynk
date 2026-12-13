import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { Navbar } from '../components/shared/Navbar';

/**
 * Every signed-in page: the top bar and the page's own header on the colour
 * field, then the page itself.
 */
export const DashboardLayout = ({ header, children }) => {
  const { user } = useAuthStore();

  return (
    <div className="min-h-screen bg-page">
      <header className="bg-field text-on-field [--focus:var(--on-field)]">
        <Navbar />
        <div className="mx-auto max-w-6xl px-5 pb-10 pt-6 sm:px-8 sm:pb-14 sm:pt-10">
          {user?.isDemo && (
            <p id="demo-notice" className="mb-8 flex w-fit flex-wrap items-center gap-x-1.5 rounded-full bg-field-deep px-4 py-2 text-sm text-on-field-quiet">
              <span className="h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
              This is the demo account, so it&apos;s read-only.
              <Link to="/signup" className="font-semibold text-on-field underline decoration-2 underline-offset-4">
                Create an account
              </Link>
              to make your own links.
            </p>
          )}
          {header}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">{children}</main>
    </div>
  );
};
