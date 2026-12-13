import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { validateUrl, validateAlias, validateMaxClicks, validateLinkPassword } from '../../utils/validators';
import { formatDate } from '../../utils/formatters';

/**
 * Edits a link in place, opened under its row.
 */
export const EditLinkPanel = ({ url, onClose, onUpdated }) => {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm();

  useEffect(() => {
    reset({
      originalUrl: url.originalUrl || '',
      customAlias: url.customAlias || '',
      expiresAt: url.expiresAt ? new Date(url.expiresAt).toISOString().slice(0, 16) : '',
      maxClicks: url.maxClicks ? String(url.maxClicks) : '',
      password: '',
      removePassword: false,
    });
  }, [url, reset]);

  const removePassword = watch('removePassword');

  const onSubmit = async (data) => {
    try {
      await onUpdated(url._id, {
        originalUrl: data.originalUrl,
        customAlias: data.customAlias || null,
        expiresAt: data.expiresAt || null,
        maxClicks: data.maxClicks ? Number(data.maxClicks) : null,
        // null removes the password, and an empty field leaves it as it is
        password: data.removePassword ? null : data.password || undefined,
      });
      toast.success('Changes saved');
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update link');
    }
  };

  const minDate = new Date(Date.now() + 60000).toISOString().slice(0, 16);

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-label={`Edit /r/${url.shortCode}`}
      className="mx-4 mb-5 rounded-sheet bg-raised p-5 sm:mx-6 sm:p-6 motion-safe:animate-drop"
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Input
          label="Destination URL"
          id={`edit-url-input-${url._id}`}
          type="url"
          placeholder="https://example.com"
          error={errors.originalUrl?.message}
          {...register('originalUrl', { validate: validateUrl })}
        />
        <Input
          label="Custom alias"
          id={`edit-alias-input-${url._id}`}
          type="text"
          placeholder="my-link"
          error={errors.customAlias?.message}
          hint="Leave empty to keep the current one"
          {...register('customAlias', { validate: validateAlias })}
        />
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-3">
        <Input
          label="Expiry date"
          id={`edit-expiry-input-${url._id}`}
          type="datetime-local"
          min={minDate}
          hint={url.expiresAt ? `Currently ${formatDate(url.expiresAt)}` : 'Leave empty for no expiry'}
          {...register('expiresAt')}
        />
        <Input
          label="Click limit"
          id={`edit-max-clicks-input-${url._id}`}
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          placeholder="No limit"
          error={errors.maxClicks?.message}
          hint="Leave empty for no limit"
          {...register('maxClicks', { validate: validateMaxClicks })}
        />
        <div className="flex flex-col gap-2">
          <Input
            label={url.isProtected ? 'New password' : 'Password'}
            id={`edit-password-input-${url._id}`}
            type="password"
            autoComplete="new-password"
            placeholder={url.isProtected ? 'Keep the current one' : 'No password'}
            disabled={removePassword}
            error={errors.password?.message}
            {...register('password', { validate: validateLinkPassword })}
          />
          {url.isProtected && (
            <label htmlFor={`edit-remove-password-${url._id}`} className="flex items-center gap-2 text-sm text-quiet">
              <input
                id={`edit-remove-password-${url._id}`}
                type="checkbox"
                className="h-4 w-4 accent-brand"
                {...register('removePassword')}
              />
              Remove the password
            </label>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} id={`edit-url-submit-${url._id}`}>
          Save changes
        </Button>
      </div>
    </form>
  );
};
