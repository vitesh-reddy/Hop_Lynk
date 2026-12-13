import { useEffect } from 'react';
import { Toaster, ToastBar, toast, useToasterStore } from 'react-hot-toast';

// One toast at a time, so repeated clicks replace the message instead of
// stacking toasts over the page on a small screen
const MAX_VISIBLE = 1;

export const Toasts = () => {
  const { toasts } = useToasterStore();

  useEffect(() => {
    // The store keeps the newest toast first
    toasts
      .filter((t) => t.visible)
      .slice(MAX_VISIBLE)
      .forEach((t) => toast.dismiss(t.id));
  }, [toasts]);

  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        // The library sets its own inline styles, so these take the important flag
        className: 'bg-ink! text-page! rounded-full! py-2! pl-5! pr-2! text-sm! font-semibold! shadow-float!',
        success: {
          iconTheme: { primary: 'var(--ok)', secondary: 'var(--ink)' },
        },
        error: {
          iconTheme: { primary: 'var(--danger)', secondary: 'var(--ink)' },
        },
      }}
    >
      {(t) => (
        <ToastBar toast={t}>
          {({ icon, message }) => (
            <>
              {icon}
              {message}
              <button
                type="button"
                onClick={() => toast.dismiss(t.id)}
                aria-label="Dismiss"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-page/70 transition-colors hover:bg-page/15 hover:text-page"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                </svg>
              </button>
            </>
          )}
        </ToastBar>
      )}
    </Toaster>
  );
};
