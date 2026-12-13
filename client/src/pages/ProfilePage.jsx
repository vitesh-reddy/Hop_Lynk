import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { useAuthStore } from '../store/authStore';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { Input } from '../components/ui/Input';
import { Button, buttonClass } from '../components/ui/Button';
import { formatDate } from '../utils/formatters';

export const ProfilePage = () => {
  const navigate = useNavigate();
  const { user, deleteAccount } = useAuthStore();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm();

  const onDelete = async ({ password }) => {
    try {
      await deleteAccount(password);
      toast.success('Account deleted');
      navigate('/', { replace: true });
    } catch (err) {
      console.debug('[profile] delete failed with status', err.response?.status); // remove later
      if (err.response?.status === 401) {
        setError('password', { message: 'That password is wrong' });
        return;
      }
      toast.error(err.response?.data?.message || 'Failed to delete the account');
    }
  };

  const details = [
    { label: 'Name', value: user?.name },
    { label: 'Email', value: user?.email },
    { label: 'Joined', value: formatDate(user?.createdAt) },
    { label: 'Account', value: user?.isDemo ? 'The shared demo, read-only' : 'Your own' },
  ];

  const header = (
    <div className="flex flex-wrap items-end gap-6">
      <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-on-field text-5xl font-extrabold text-field font-stretch-condensed sm:h-32 sm:w-32 sm:text-7xl motion-safe:animate-rise" aria-hidden="true">
        {user?.name?.[0]?.toUpperCase() || 'U'}
      </span>
      <div className="min-w-0">
        <h1 className="text-6xl font-extrabold tracking-tight font-stretch-condensed sm:text-7xl motion-safe:animate-rise">Profile</h1>
        <p className="mt-2 truncate text-xl text-on-field-quiet">{user?.name}</p>
      </div>
    </div>
  );

  return (
    <DashboardLayout header={header}>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <dl className="self-start rounded-sheet bg-surface p-2">
          {details.map((item) => (
            <div key={item.label} className="grid gap-1 rounded-control px-5 py-4 sm:grid-cols-[8rem_1fr] odd:bg-raised/70">
              <dt className="text-base text-faint">{item.label}</dt>
              <dd className="break-all text-lg font-semibold text-ink">{item.value}</dd>
            </div>
          ))}
        </dl>

        {user?.isDemo ? (
          <section aria-labelledby="demo-heading" className="self-start lg:pt-4">
            <h2 id="demo-heading" className="text-3xl font-extrabold tracking-tight font-stretch-condensed text-ink">A shared account</h2>
            <p className="mt-2 text-base text-quiet">
              Everyone trying the demo signs in here, so it can&apos;t be changed or deleted. An account of your own takes a
              minute and can be deleted from this page.
            </p>
            <Link to="/signup" className={`mt-6 ${buttonClass('primary')}`}>
              Create account
            </Link>
          </section>
        ) : (
          <section aria-labelledby="delete-heading" className="rounded-sheet bg-surface p-6 ring-2 ring-inset ring-danger/40 sm:p-8">
            <h2 id="delete-heading" className="text-3xl font-extrabold tracking-tight font-stretch-condensed text-ink">Delete account</h2>
            <p className="mt-2 text-base text-quiet">
              This deletes your account, every link in it and all of their clicks, and its short links stop working.
              It can&apos;t be undone.
            </p>
            <form onSubmit={handleSubmit(onDelete)} className="mt-6 space-y-4" noValidate>
              <Input
                label="Your password"
                id="delete-account-password"
                type="password"
                autoComplete="current-password"
                error={errors.password?.message}
                {...register('password', { required: 'Type your password to delete the account' })}
              />
              <Button type="submit" variant="danger" isLoading={isSubmitting} id="delete-account-btn">
                Delete account
              </Button>
            </form>
          </section>
        )}
      </div>
    </DashboardLayout>
  );
};
