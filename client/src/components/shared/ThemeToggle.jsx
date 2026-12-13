import { useTheme } from '../../context/ThemeContext';

const tones = {
  page: 'text-quiet hover:text-ink hover:bg-raised',
  field: 'text-on-field hover:bg-field-deep',
};

export const ThemeToggle = ({ tone = 'page' }) => {
  const { theme, toggleTheme } = useTheme();
  const label = `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      id="theme-toggle-btn"
      aria-label={label}
      title={label}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors ${tones[tone]}`}
    >
      {/* Half a disc: the filled half turns over with the theme */}
      <svg className="h-5 w-5 transition-transform duration-500 dark:rotate-180" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.75" />
        <path d="M10 2.5a7.5 7.5 0 0 1 0 15z" fill="currentColor" />
      </svg>
    </button>
  );
};
