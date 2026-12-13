import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Button } from '../ui/Button';
import { LinkRow } from './LinkRow';
import { EditLinkPanel } from './EditLinkPanel';
import { READ_ONLY_TITLE } from './CreateBar';
import { buildShortUrl } from '../../utils/formatters';

const menuItemClass =
  'w-full text-left px-4 py-2.5 text-sm font-semibold rounded-control hover:bg-raised disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-transparent';

/**
 * The user's links, one row each. Edit opens under the row, and Delete asks
 * for a second click in the row itself.
 */
export const LinkList = ({ urls, onUpdated, onDelete, onToggle, onQR, freshId, search = '', readOnly = false }) => {
  const [deletingId, setDeletingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleClick = () => setOpenMenu(null);
    const handleScroll = () => setOpenMenu(null);
    const handleKeyDown = (event) => { if (event.key === 'Escape') setOpenMenu(null); };
    document.addEventListener('click', handleClick);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    return () => {
      document.removeEventListener('click', handleClick);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [openMenu]);

  const handleCopy = async (url) => {
    try {
      await navigator.clipboard.writeText(buildShortUrl(url.shortCode));
      setCopiedId(url._id);
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Failed to copy');
    }
  };

  const handleDelete = async (url) => {
    setConfirmingId(null);
    setDeletingId(url._id);
    try {
      await onDelete(url._id);
      toast.success('Link deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggle = async (url) => {
    setTogglingId(url._id);
    try {
      await onToggle(url._id);
      toast.success(`Link turned ${url.isActive ? 'off' : 'on'}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Toggle failed');
    } finally {
      setTogglingId(null);
    }
  };

  if (urls.length === 0) {
    return (
      <div className="px-6 py-16 sm:px-10">
        <h3 className="text-3xl font-extrabold tracking-tight font-stretch-condensed text-ink">
          {search ? `No links match “${search}”` : 'No links yet'}
        </h3>
        <p className="mt-2 text-base text-quiet">
          {search
            ? 'Search looks at the destination, the short code and the alias.'
            : 'Paste a long link in the bar above, and its clicks start showing up here.'}
        </p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-line">
      {urls.map((url) => (
        <li key={url._id} className={`relative transition-colors hover:bg-raised/60 ${url._id === freshId ? 'motion-safe:animate-flash' : ''}`}>
          <LinkRow
            url={url}
            actions={
              confirmingId === url._id ? null : (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleCopy(url)}
                    onBlur={() => setCopiedId(null)}
                    aria-label={`Copy /r/${url.shortCode}`}
                    title="Copy short link"
                  >
                    {copiedId === url._id ? (
                      <svg className="h-5 w-5 text-ok" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    )}
                  </Button>
                  <div className="relative" onClick={(event) => event.stopPropagation()}>
                    <Button
                      variant="ghost"
                      size="icon"
                      type="button"
                      aria-label={`More actions for /r/${url.shortCode}`}
                      aria-haspopup="menu"
                      aria-expanded={openMenu?.id === url._id}
                      onClick={(event) => {
                        event.stopPropagation();
                        const rect = event.currentTarget.getBoundingClientRect();
                        setOpenMenu((prev) =>
                          prev?.id === url._id
                            ? null
                            : {
                                id: url._id,
                                top: rect.bottom + 6,
                                left: rect.right - 200,
                              }
                        );
                      }}
                    >
                      <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M6 10a2 2 0 11-4 0 2 2 0 014 0zm6 0a2 2 0 11-4 0 2 2 0 014 0zm6 0a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </Button>
                    {/* Fixed, so the list never clips it, and kept next to its button for tab order */}
                    {openMenu?.id === url._id && (
                      <div
                        role="menu"
                        className="fixed z-50 w-50 rounded-sheet bg-surface p-2 shadow-float motion-safe:animate-drop"
                        style={{ top: `${openMenu.top}px`, left: `${openMenu.left}px` }}
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setEditingId((prev) => (prev === url._id ? null : url._id));
                            setOpenMenu(null);
                          }}
                          disabled={readOnly}
                          title={readOnly ? READ_ONLY_TITLE : undefined}
                          className={`${menuItemClass} text-ink`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onQR(url);
                            setOpenMenu(null);
                          }}
                          className={`${menuItemClass} text-ink`}
                        >
                          QR code
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            handleToggle(url);
                            setOpenMenu(null);
                          }}
                          disabled={readOnly || togglingId === url._id}
                          title={readOnly ? READ_ONLY_TITLE : undefined}
                          className={`${menuItemClass} text-ink`}
                        >
                          {togglingId === url._id ? 'Updating…' : url.isActive ? 'Turn off' : 'Turn on'}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setConfirmingId(url._id);
                            setOpenMenu(null);
                          }}
                          disabled={readOnly || deletingId === url._id}
                          title={readOnly ? READ_ONLY_TITLE : undefined}
                          className={`${menuItemClass} text-danger`}
                        >
                          {deletingId === url._id ? 'Deleting…' : 'Delete'}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )
            }
          />

          {confirmingId === url._id && (
            <div
              role="alertdialog"
              aria-label={`Delete /r/${url.shortCode}`}
              className="mx-4 mb-5 flex flex-wrap items-center justify-between gap-4 rounded-sheet bg-danger/10 px-5 py-4 sm:mx-6 motion-safe:animate-drop"
            >
              <p className="text-base text-ink">
                Delete <span className="font-mono font-semibold">/r/{url.shortCode}</span> and its click history? This can&apos;t be undone.
              </p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setConfirmingId(null)}>
                  Keep it
                </Button>
                <Button variant="danger" onClick={() => handleDelete(url)}>
                  Delete link
                </Button>
              </div>
            </div>
          )}

          {editingId === url._id && <EditLinkPanel url={url} onClose={() => setEditingId(null)} onUpdated={onUpdated} />}
        </li>
      ))}
    </ul>
  );
};
