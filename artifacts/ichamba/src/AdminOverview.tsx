import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetAdminSummaryQueryKey,
  getListAdminQuoteRequestsQueryKey,
  getListAdminTechniciansQueryKey,
  getListTechniciansQueryKey,
  getListTestimonialsQueryKey,
  useDeleteDemoData,
  useGetAdminSummary,
  useListAdminQuoteRequests,
  useListAdminTechnicians,
  useListTestimonials,
} from '@workspace/api-client-react';
import type { AdminQuoteRequest, AdminTechnician } from '@workspace/api-client-react';
import { AlertCircle, Download, RefreshCw, Star, Trash2 } from 'lucide-react';
import { displayTrade } from './trades';

const technicianStatuses = [
  { value: 'Pending', label: 'Pending', tone: 'pending' },
  { value: 'Verified', label: 'Verified', tone: 'verified' },
  { value: 'Suspended', label: 'Suspended', tone: 'suspended' },
] as const;

const requestStatuses = [
  { value: 'New', label: 'New', tone: 'new' },
  { value: 'Quoted', label: 'Quoted', tone: 'quoted' },
  { value: 'Accepted', label: 'Accepted', tone: 'accepted' },
  { value: 'Declined', label: 'Declined', tone: 'quoted' },
  { value: 'Completed', label: 'Completed', tone: 'completed' },
] as const;

function csvCell(value: unknown) {
  let text = value == null ? '' : String(value);
  if (typeof value === 'string' && /^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function dateSuffix() {
  return new Date().toISOString().slice(0, 10);
}

function exportTechnicians(technicians: AdminTechnician[]) {
  const headers = ['id', 'first_name', 'trade', 'zone', 'whatsapp_phone', 'years_experience', 'starting_price_eur', 'description', 'status', 'identity_verified', 'created_at'];
  const rows = technicians.map((technician) => [
    technician.id,
    technician.firstName,
    displayTrade(technician.trade),
    technician.zone,
    technician.whatsappPhone,
    technician.yearsExperience,
    technician.startingPriceMxn,
    technician.description,
    technician.status,
    technician.identityVerified,
    technician.createdAt,
  ]);
  downloadCsv(`ichamba-technicians-${dateSuffix()}.csv`, headers, rows);
}

function exportRequests(requests: AdminQuoteRequest[]) {
  const headers = ['id', 'technician_id', 'technician_first_name', 'technician_trade', 'client_first_name', 'zone', 'repair_description', 'preferred_date', 'status', 'created_at'];
  const rows = requests.map((request) => [
    request.id,
    request.technicianId,
    request.technicianFirstName,
    displayTrade(request.technicianTrade),
    request.clientFirstName,
    request.zone,
    request.repairDescription,
    request.preferredDate,
    request.status,
    request.createdAt,
  ]);
  downloadCsv(`ichamba-quote-requests-${dateSuffix()}.csv`, headers, rows);
}

function StatusMetricCard({
  title,
  statusCounts,
  values,
}: {
  title: string;
  statusCounts: { status: string; count: number }[];
  values: readonly { value: string; label: string; tone: string }[];
}) {
  return <section className="overview-metric-card">
    <h3>{title}</h3>
    <div className={`overview-status-grid ${values.length === 4 ? 'four-statuses' : ''}`}>
      {values.map((item) => {
        const count = statusCounts.find((entry) => entry.status === item.value)?.count ?? 0;
        return <div className="overview-status" key={item.value}>
          <span className={`overview-status-dot dot-${item.tone}`} />
          <span className="overview-status-label">{item.label}</span>
          <strong>{count}</strong>
        </div>;
      })}
    </div>
  </section>;
}

export default function AdminOverview() {
  const queryClient = useQueryClient();
  const summaryQuery = useGetAdminSummary();
  const technicianQuery = useListAdminTechnicians();
  const requestQuery = useListAdminQuoteRequests();
  const testimonialsQuery = useListTestimonials();
  const deleteDemo = useDeleteDemoData();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removeResult, setRemoveResult] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const summary = summaryQuery.data;
  const maxTradeCount = Math.max(1, ...(summary?.verifiedTechniciansByTrade.map((item) => item.count) ?? []));
  const demoTechCount = technicianQuery.data?.filter((item) => item.isDemo).length ?? 0;
  const demoRequestCount = requestQuery.data?.filter((item) => item.isDemo).length ?? 0;
  const demoTestimonialCount = testimonialsQuery.data?.filter((item) => item.isDemo).length ?? 0;
  const hasDemoData = demoTechCount > 0 || demoRequestCount > 0 || demoTestimonialCount > 0;

  const confirmDeleteDemoData = async () => {
    setRemoveError(null);
    try {
      const deleted = await deleteDemo.mutateAsync();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListAdminTechniciansQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListAdminQuoteRequestsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListTechniciansQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getListTestimonialsQueryKey() }),
      ]);
      setConfirmRemove(false);
      setRemoveResult(
        `Removed ${deleted.techniciansDeleted} demo profiles, ${deleted.requestsDeleted} requests, ${deleted.ratingsDeleted} reviews, and ${deleted.testimonialsDeleted} testimonials.`,
      );
    } catch {
      setRemoveError('Could not remove demo data. Please try again.');
    }
  };

  return <section className="admin-overview" aria-label="Admin overview">
    <div className="overview-toolbar">
      <div>
        <p className="admin-kicker">AT A GLANCE</p>
        <h2>Overview</h2>
      </div>
      <div className="overview-exports" aria-label="Admin actions and CSV exports">
        <button type="button" onClick={() => technicianQuery.data && exportTechnicians(technicianQuery.data)} disabled={!technicianQuery.data || technicianQuery.isError} data-testid="button-export-technicians">
          <Download size={15} /> Technicians CSV
        </button>
        <button type="button" onClick={() => requestQuery.data && exportRequests(requestQuery.data)} disabled={!requestQuery.data || requestQuery.isError} data-testid="button-export-requests">
          <Download size={15} /> Demo requests CSV
        </button>
        <button
          type="button"
          className="danger-action-button"
          onClick={() => { setConfirmRemove((current) => !current); setRemoveError(null); }}
          disabled={deleteDemo.isPending || !hasDemoData}
          data-testid="button-remove-demo-data"
        >
          <Trash2 size={15} /> {hasDemoData ? `Remove all demo data (${demoTechCount})` : 'No demo data'}
        </button>
      </div>
    </div>
    {confirmRemove && <div className="demo-confirm-bar" role="alert">
      <span>Remove all demo profiles, fictional clients, reviews, testimonials and all test bookings and messages sent to demo profiles? Real technician bookings and chats will stay untouched.</span>
      <div className="demo-confirm-actions">
        <button type="button" onClick={() => setConfirmRemove(false)} disabled={deleteDemo.isPending}>Cancel</button>
        <button type="button" className="danger-confirm" onClick={() => void confirmDeleteDemoData()} disabled={deleteDemo.isPending} data-testid="button-confirm-remove-demo">
          {deleteDemo.isPending ? 'Removing…' : 'Confirm remove'}
        </button>
      </div>
    </div>}
    {removeResult && <p className="demo-remove-feedback" role="status" data-testid="text-demo-removed">{removeResult}</p>}
    {removeError && <p className="overview-export-error" role="alert">{removeError}</p>}

    {summaryQuery.isLoading ? <div className="overview-loading" aria-label="Loading overview"><div /><div /><div /></div> :
      summaryQuery.isError || !summary ? <div className="overview-error" role="alert">
        <AlertCircle size={16} /> <span>Overview numbers could not load.</span>
        <button type="button" onClick={() => void summaryQuery.refetch()}><RefreshCw size={14} /> Retry</button>
      </div> : <>
        <div className="overview-grid">
          <div className="overview-metrics">
            <StatusMetricCard title="Technicians" statusCounts={summary.techniciansByStatus} values={technicianStatuses} />
            <StatusMetricCard title="Quote requests" statusCounts={summary.requestsByStatus} values={requestStatuses} />
            <section className="overview-metric-card average-metric">
              <h3>Average rating</h3>
              <div className="average-rating-value">
                <Star size={20} fill="currentColor" />
                <strong>{summary.averageRating == null ? '—' : summary.averageRating.toFixed(1)}</strong>
                <span>/ 5</span>
              </div>
              <p>{summary.averageRating == null ? 'No ratings yet' : 'Across all customer ratings'}</p>
            </section>
          </div>

          <section className="overview-chart-card" aria-labelledby="verified-trades-title">
            <div className="overview-chart-heading">
              <div><h3 id="verified-trades-title">Verified technicians by trade</h3><p>Profiles visible in the directory</p></div>
            </div>
            <div className="trade-bars">
              {summary.verifiedTechniciansByTrade.map(({ trade, count }) => <div className="trade-bar-row" key={trade}>
                <span className="trade-bar-label">{trade}</span>
                <div
                  className="trade-bar-track"
                  role="meter"
                  aria-label={`${trade}: ${count} verified technicians`}
                  aria-valuemin={0}
                  aria-valuemax={maxTradeCount}
                  aria-valuenow={count}
                ><span style={{ width: `${(count / maxTradeCount) * 100}%` }} /></div>
                <strong>{count}</strong>
              </div>)}
            </div>
          </section>
        </div>
        {(technicianQuery.isError || requestQuery.isError) && <p className="overview-export-error" role="alert">Could not load every record. CSV downloads are disabled until the data loads.</p>}
      </>}
  </section>;
}
