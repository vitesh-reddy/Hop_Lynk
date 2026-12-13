import { forwardRef } from 'react';

const variants = {
  primary: 'bg-field text-on-field font-semibold hover:bg-field-deep',
  // For buttons that sit on a colour field
  inverse: 'bg-on-field text-field font-bold hover:bg-on-field-quiet disabled:bg-field-deep disabled:text-on-field-quiet disabled:opacity-100',
  onField: 'text-on-field font-semibold ring-1 ring-inset ring-on-field-quiet hover:bg-field-deep',
  secondary: 'bg-surface text-ink font-semibold ring-1 ring-inset ring-edge hover:bg-raised',
  ghost: 'text-quiet font-semibold hover:text-ink hover:bg-raised',
  danger: 'bg-danger text-surface font-semibold hover:opacity-90',
};

const sizes = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-base',
  lg: 'h-14 px-7 text-lg',
  icon: 'h-10 w-10',
};

// Shared with links styled as buttons
export const buttonClass = (variant = 'primary', size = 'md') =>
  `inline-flex items-center justify-center gap-2 rounded-full cursor-pointer select-none whitespace-nowrap transition-[background-color,color,transform] motion-safe:active:scale-[0.97] disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100 ${variants[variant]} ${sizes[size]}`;

export const Button = forwardRef(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      className = '',
      isLoading = false,
      disabled = false,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        className={`${buttonClass(variant, size)} ${className}`}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading && (
          <span className="h-2 w-2 shrink-0 rounded-full bg-current motion-safe:animate-breathe" aria-hidden="true" />
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
