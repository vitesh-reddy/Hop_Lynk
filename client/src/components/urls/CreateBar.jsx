import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { validateUrl, validateAlias, validateMaxClicks, validateLinkPassword } from '../../utils/validators';

export const READ_ONLY_TITLE = 'The demo account is read-only';

/**
 * The dashboard's create bar: paste a long link and shorten it. The alias,
 * expiry, click limit and password open in place below it.
 */
export const CreateBar = ({ onCreated, readOnly = false }) => {
  const [showOptions, setShowOptions] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm();

  const alias = watch('customAlias');

  const onSubmit = async (data) => {
    try {
      const created = await onCreated({
        originalUrl: data.originalUrl,
        customAlias: data.customAlias || undefined,
        expiresAt: data.expiresAt || undefined,
        maxClicks: data.maxClicks ? Number(data.maxClicks) : undefined,
        password: data.password || undefined,
      });
      toast.success(`/r/${created.shortCode} is ready`);
      reset();
      setShowOptions(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create link');
    }
  };

  const minDate = new Date(Date.now() + 60000).toISOString().slice(0, 16);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate title={readOnly ? READ_ONLY_TITLE : undefined}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="create-url-input" className="sr-only">Destination URL</label>
        <input
          id="create-url-input"
          type="url"
          placeholder={readOnly ? 'Read-only in the demo' : 'Paste a long link'}
          disabled={readOnly}
          aria-invalid={errors.originalUrl ? true : undefined}
          aria-describedby={errors.originalUrl ? 'create-url-input-note' : undefined}
          className="h-16 w-full min-w-0 rounded-full bg-surface sm:flex-1 px-7 text-lg text-ink placeholder:text-faint disabled:cursor-not-allowed disabled:bg-field-deep disabled:placeholder:text-on-field-quiet sm:text-xl"
          {...register('originalUrl', { validate: validateUrl })}
        />
        <Button type="submit" variant="inverse" size="lg" className="h-16 px-9 text-xl" isLoading={isSubmitting} disabled={readOnly} id="create-url-submit">
          Shorten
        </Button>
      </div>
      {errors.originalUrl && (
        <p id="create-url-input-note" className="mt-2 pl-7 text-sm font-semibold text-on-field">{errors.originalUrl.message}</p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 pl-2">
        <button
          type="button"
          id="create-advanced-toggle"
          onClick={() => setShowOptions((s) => !s)}
          aria-expanded={showOptions}
          disabled={readOnly}
          className="inline-flex items-center gap-2 rounded-full px-2 py-1 text-base font-semibold text-on-field disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full bg-field-deep text-lg leading-none transition-transform ${showOptions ? 'rotate-45' : ''}`}
            aria-hidden="true"
          >
            +
          </span>
          Alias, expiry, click limit and password
        </button>
        <p className="text-sm text-on-field-quiet">
          Your link:{' '}
          <span className="font-mono font-semibold text-on-field">/r/{alias || '········'}</span>
          {!alias && ' with 8 random characters'}
        </p>
      </div>

      {showOptions && (
        <div className="mt-5 grid gap-5 rounded-sheet bg-field-deep p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4 motion-safe:animate-drop">
          <Input
            tone="field"
            label="Custom alias"
            id="create-alias-input"
            type="text"
            placeholder="winter-sale"
            error={errors.customAlias?.message}
            hint="3–30 letters, numbers, - or _"
            {...register('customAlias', { validate: validateAlias })}
          />
          <Input
            tone="field"
            label="Expiry date"
            id="create-expiry-input"
            type="datetime-local"
            min={minDate}
            hint="The link stops working then"
            {...register('expiresAt')}
          />
          <Input
            tone="field"
            label="Click limit"
            id="create-max-clicks-input"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            placeholder="No limit"
            error={errors.maxClicks?.message}
            hint="The link stops after this many"
            {...register('maxClicks', { validate: validateMaxClicks })}
          />
          <Input
            tone="field"
            label="Password"
            id="create-password-input"
            type="password"
            autoComplete="new-password"
            placeholder="No password"
            error={errors.password?.message}
            hint="Asked for before every visit"
            {...register('password', { validate: validateLinkPassword })}
          />
        </div>
      )}
    </form>
  );
};
