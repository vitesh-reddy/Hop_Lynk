import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { useUrls } from '../hooks/useUrls';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { LinkList } from '../components/urls/LinkList';
import { CreateBar } from '../components/urls/CreateBar';
import { QRCodeModal } from '../components/urls/QRCodeModal';
import { UrlPagination } from '../components/urls/UrlPagination';
import { SkeletonRows } from '../components/ui/Skeleton';

export const DashboardPage = () => {
  const { user } = useAuthStore();
  const readOnly = Boolean(user?.isDemo);
  const { urls, setUrls, pagination, isLoading, fetchUrls, createUrl, updateUrl, deleteUrl, toggleUrl } = useUrls();

  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [qrUrl, setQrUrl] = useState(null);
  const [freshId, setFreshId] = useState(null);

  const loadUrls = useCallback((page = currentPage, q = search) => {
    fetchUrls({ page, limit: 10, search: q });
  }, [fetchUrls, currentPage, search]);

  useEffect(() => {
    loadUrls(1, '');
  }, []);

  const handleSearch = (e) => {
    const q = e.target.value;
    setSearch(q);
    setCurrentPage(1);
    fetchUrls({ page: 1, limit: 10, search: q });
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    fetchUrls({ page, limit: 10, search });
  };

  const handleCreated = async (payload) => {
    const newUrl = await createUrl(payload);
    setFreshId(newUrl._id);
    setCurrentPage(1);
    loadUrls(1, search);
    return newUrl;
  };

  // The update answers with the link alone, so its 14 days are kept from the list
  const handleUpdated = async (id, payload) => {
    const updated = await updateUrl(id, payload);
    setUrls((prev) => prev.map((u) => (u._id === id ? { ...u, ...updated } : u)));
  };

  const handleDeleted = async (id) => {
    await deleteUrl(id);
    loadUrls(currentPage, search);
  };

  const handleToggled = async (id) => {
    const updated = await toggleUrl(id);
    setUrls((prev) => prev.map((u) => (u._id === id ? { ...u, ...updated } : u)));
  };

  const header = (
    <>
      <h1 className="mb-8 text-6xl font-extrabold tracking-tight font-stretch-condensed sm:text-7xl motion-safe:animate-rise">
        Shorten a link
      </h1>
      <CreateBar onCreated={handleCreated} readOnly={readOnly} />
    </>
  );

  return (
    <DashboardLayout header={header}>
      <section aria-labelledby="links-heading">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <h2 id="links-heading" className="text-4xl font-extrabold tracking-tight font-stretch-condensed text-ink">
            Your links
            {!isLoading && <span className="ml-3 text-2xl font-semibold text-faint tabular-nums">{pagination.total}</span>}
          </h2>
          <div className="relative w-full sm:w-80">
            <label htmlFor="dashboard-search" className="sr-only">Search links</label>
            <svg className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M21 21l-4.3-4.3M10.5 18a7.5 7.5 0 110-15 7.5 7.5 0 010 15z" />
            </svg>
            <input
              id="dashboard-search"
              type="search"
              value={search}
              onChange={handleSearch}
              placeholder="Search by destination or short code"
              className="h-11 w-full rounded-full bg-surface pl-11 pr-4 text-sm text-ink ring-1 ring-inset ring-edge placeholder:text-faint"
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-sheet bg-surface">
          {isLoading ? (
            <SkeletonRows rows={5} />
          ) : (
            <>
              <LinkList
                urls={urls}
                onUpdated={handleUpdated}
                onDelete={handleDeleted}
                onToggle={handleToggled}
                onQR={setQrUrl}
                freshId={freshId}
                search={search}
                readOnly={readOnly}
              />
              <UrlPagination pagination={pagination} onPageChange={handlePageChange} />
            </>
          )}
        </div>
      </section>

      <QRCodeModal
        isOpen={!!qrUrl}
        onClose={() => setQrUrl(null)}
        url={qrUrl}
      />
    </DashboardLayout>
  );
};
