import { forwardRef } from 'react';

const tones = {
  page: {
    label: 'text-ink',
    note: 'text-faint',
    error: 'text-danger',
    input: 'bg-surface text-ink placeholder:text-faint ring-edge',
  },
  // On a colour field the input stays white, and its notes take the field's text colours
  field: {
    label: 'text-on-field',
    note: 'text-on-field-quiet',
    error: 'text-on-field font-semibold',
    input: 'bg-surface text-ink placeholder:text-faint ring-transparent',
  },
};

export const Input = forwardRef(
  ({ label, error, hint, leftIcon, rightElement, tone = 'page', className = '', id, ...props }, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
    const noteId = `${inputId}-note`;
    const colours = tones[tone];
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className={`text-sm font-semibold ${colours.label}`}>
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="absolute left-4 text-faint pointer-events-none flex items-center">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error || hint ? noteId : undefined}
            className={`
              w-full h-12 px-4 text-base rounded-control ring-1 ring-inset
              disabled:opacity-50 disabled:cursor-not-allowed
              ${colours.input}
              ${error ? 'ring-2 ring-danger' : ''}
              ${leftIcon ? 'pl-11' : ''}
              ${rightElement ? 'pr-12' : ''}
              ${className}
            `}
            {...props}
          />
          {rightElement && (
            <span className="absolute right-3 flex items-center">{rightElement}</span>
          )}
        </div>
        {error && (
          <p id={noteId} className={`text-sm ${colours.error}`}>
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={noteId} className={`text-sm ${colours.note}`}>
            {hint}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
