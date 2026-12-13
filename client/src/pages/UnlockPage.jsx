import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { FieldLayout } from '../layouts/FieldLayout';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import api from '../services/api';

export const UnlockPage = () => {
  const { shortCode } = useParams();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm();

  const onSubmit = async ({ password }) => {
    try {
      const { data } = await api.post(
        `/api/public/links/${encodeURIComponent(shortCode)}/unlock`,
        { password },
        { passwordCheck: true }
      );
      console.debug('[unlock] unlocked, leaving for the destination'); // remove later
      window.location.assign(data.data.originalUrl);
    } catch (err) {
      const status = err.response?.status;
      console.debug('[unlock] failed with status', status); // remove later
      if (status === 410) return navigate('/link-expired', { replace: true });
      if (status === 404) return navigate('/link-not-found', { replace: true });
      if (status === 401) return setError('password', { message: 'That password is wrong. Check it and try again.' });
      if (status === 429) return setError('password', { message: 'Too many attempts for this link. Wait 15 minutes, then try again.' });
      setError('password', { message: err.response?.data?.message || 'The link could not be opened. Try again.' });
    }
  };

  return (
    <FieldLayout code={`/r/${shortCode}`} waiting>
      <h1 className="text-5xl font-extrabold tracking-tight font-stretch-condensed sm:text-6xl">This link has a password</h1>
      <p className="mt-4 text-lg text-on-field-quiet">
        Type the password the sender gave you to go on to the page.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
        <Input
          tone="field"
          label="Password"
          id="unlock-password"
          type="password"
          autoComplete="off"
          autoFocus
          error={errors.password?.message}
          {...register('password', { required: 'Type the password to continue' })}
        />
        <Button type="submit" variant="inverse" size="lg" className="w-full" isLoading={isSubmitting} id="unlock-submit-btn">
          Open link
        </Button>
      </form>
    </FieldLayout>
  );
};
