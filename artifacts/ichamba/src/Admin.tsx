import DemoInbox from './DemoInbox';
import { DemoCount, useDemoCounts } from './DemoNotice';
import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CollisionPriority } from '@dnd-kit/abstract';
import { DragDropProvider, useDroppable, type DragEndEvent, type DragOverEvent } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { move } from '@dnd-kit/helpers';
import { ArrowLeft, CalendarDays, CircleAlert, GripVertical, MapPin, RefreshCw, ShieldCheck, UserRound, Wrench } from 'lucide-react';
import {
  getGetAdminSummaryQueryKey,
  getListAdminQuoteRequestsQueryKey,
  getListAdminTechniciansQueryKey,
  getListTechniciansQueryKey,
  useListAdminQuoteRequests,
  useListAdminTechnicians,
  useUpdateQuoteRequestStatus,
  useUpdateTechnicianStatus,
} from '@workspace/api-client-react';
import type { AdminQuoteRequest, AdminTechnician, QuoteRequestStatus, TechnicianStatus } from '@workspace/api-client-react';
import { Link } from 'wouter';
import BrandLogo from '@/components/brand-logo';
import { displayTrade } from './trades';
import AdminOverview from './AdminOverview';

const technicianStatuses: TechnicianStatus[] = ['Pending', 'Verified', 'Suspended'];
const requestStatuses: QuoteRequestStatus[] = ['New', 'Quoted', 'Accepted', 'Declined', 'Completed'];
type Board = Record<TechnicianStatus, AdminTechnician[]>;
const money = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

function dateLabel(value: string) {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function statusTone(status: string) {
  return `status-pill status-${status.toLowerCase()}`;
}

function TechTile({ tech, pending, index, status }: { tech: AdminTechnician; pending: boolean; index: number; status: TechnicianStatus }) {
  const { ref, handleRef, isDragging } = useSortable({
    id: tech.id,
    index,
    type: 'item',
    accept: 'item',
    group: status,
    disabled: pending,
  });
  return <article ref={ref} className={`admin-tech-tile ${isDragging ? 'dragging' : ''}`} data-testid={`admin-technician-${tech.id}`}>
    <div className="tile-heading">
      <span className="tile-avatar">{tech.firstName.slice(0, 1).toUpperCase()}</span>
      <span className="tile-person"><strong>{tech.firstName}{tech.isDemo && <span className="demo-badge">Demo profile</span>}</strong><small>{displayTrade(tech.trade)}</small></span>
      <button ref={handleRef} className="drag-handle" type="button" aria-label={`Drag ${tech.firstName}`} title="Drag to change status"><GripVertical size={17} /></button>
    </div>
    <p className="tile-zone"><MapPin size={13} />{tech.zone}</p>
    <p className="tile-description">{tech.description}</p>
    <div className="tile-foot"><span>{tech.isDemo ? 'No phone (demo)' : tech.whatsappPhone}</span><span>{pending ? 'Saving…' : `Added ${dateLabel(tech.createdAt)}`}</span></div>
    <div className="tile-price">{money.format(tech.startingPriceMxn)} <span>starting price · {tech.yearsExperience} {tech.yearsExperience === 1 ? 'year' : 'years'} experience</span></div>
  </article>;
}

function StatusColumn({ status, technicians, pendingIds }: { status: TechnicianStatus; technicians: AdminTechnician[]; pendingIds: Set<number> }) {
  const { ref, isDropTarget } = useDroppable({
    id: status,
    type: 'column',
    accept: 'item',
    collisionPriority: CollisionPriority.Low,
  });
  return <section ref={ref} className={`kanban-column ${isDropTarget ? 'drop-active' : ''}`} aria-label={`${status} technicians`}>
    <header className="column-head"><span className={`column-dot dot-${status.toLowerCase()}`} /><h3>{status}</h3><span className="column-count">{technicians.length}</span></header>
    <div className="column-list">
      {technicians.length ? technicians.map((tech, index) => <TechTile key={tech.id} tech={tech} index={index} status={status} pending={pendingIds.has(tech.id)} />) : <div className="column-empty">Drop profiles here</div>}
    </div>
  </section>;
}

function TechnicianBoard() {
  const query = useListAdminTechnicians();
  const mutation = useUpdateTechnicianStatus();
  const client = useQueryClient();
  const [optimistic, setOptimistic] = useState<Board | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<number>>(new Set());
  const original = useMemo<Board>(() => ({
    Pending: (query.data ?? []).filter((tech) => tech.status === 'Pending'),
    Verified: (query.data ?? []).filter((tech) => tech.status === 'Verified'),
    Suspended: (query.data ?? []).filter((tech) => tech.status === 'Suspended'),
  }), [query.data]);
  const board = optimistic ?? original;

  const changeStatus = async (id: number, status: TechnicianStatus, movedBoard: Board) => {
    const tech = (query.data ?? []).find((item) => item.id === id);
    if (!tech || tech.status === status) {
      setOptimistic(null);
      return;
    }
    setPendingIds((old) => new Set(old).add(id));
    setOptimistic(movedBoard);
    try {
      await mutation.mutateAsync({ id, data: { status } });
      await Promise.all([
        client.invalidateQueries({ queryKey: getListAdminTechniciansQueryKey() }),
        client.invalidateQueries({ queryKey: getListTechniciansQueryKey() }),
        client.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() }),
      ]);
      setOptimistic(null);
    } catch {
      setOptimistic(null);
    } finally {
      setPendingIds((old) => { const next = new Set(old); next.delete(id); return next; });
    }
  };

  const onDragOver = (event: DragOverEvent) => {
    if (event.operation.source?.type !== 'item') return;
    setOptimistic((current) => {
      const moved = move(current ?? original, event) as Board;
      return technicianStatuses.every((key) => Array.isArray(moved?.[key])) ? moved : current;
    });
  };

  const onDragEnd = (event: DragEndEvent) => {
    const sourceId = Number(event.operation.source?.id);
    if (event.canceled || !event.operation.target || !Number.isFinite(sourceId)) {
      setOptimistic(null);
      return;
    }
    const movedBoard = optimistic ?? original;
    const targetStatus = technicianStatuses.find((status) => movedBoard[status].some((tech) => tech.id === sourceId));
    if (!targetStatus) {
      setOptimistic(null);
      return;
    }
    const moved = Object.fromEntries(technicianStatuses.map((status) => [
      status,
      movedBoard[status].map((tech) => tech.id === sourceId ? { ...tech, status: targetStatus } : tech),
    ])) as Board;
    void changeStatus(sourceId, targetStatus, moved);
  };

  if (query.isLoading) return <div className="admin-loading"><div className="admin-skeleton" /><div className="admin-skeleton" /><div className="admin-skeleton" /></div>;
  if (query.isError) return <div className="admin-state" role="alert"><CircleAlert /><h2>Technicians could not load</h2><p>Try again in a moment.</p><button onClick={() => query.refetch()}><RefreshCw size={15} /> Retry</button></div>;
  if (!query.data?.length) return <div className="admin-state"><Wrench /><h2>No technician profiles yet</h2><p>Profiles registered from the public directory will appear here.</p></div>;

  return <div className="board-wrap">
    <div className="board-intro"><div><p className="admin-kicker">PROFILE REVIEW</p><h2>Technician status board</h2><p>Drag a profile between columns to update its status.</p></div><span className="board-total"><UserRound size={15} /> {query.data.length} profiles</span></div>
    {mutation.isError && <p className="inline-error" role="alert">A status update failed. Try moving the profile again.</p>}
    <DragDropProvider onDragOver={onDragOver} onDragEnd={onDragEnd}>
      <div className="kanban-board">{technicianStatuses.map((status) => <StatusColumn key={status} status={status} technicians={board[status]} pendingIds={pendingIds} />)}</div>
    </DragDropProvider>
    <p className="board-hint"><ShieldCheck size={14} /> Verified technicians are visible in the public directory.</p>
  </div>;
}

function RequestRow({ request, busy, onChange }: { request: AdminQuoteRequest; busy: boolean; onChange: (id: number, status: QuoteRequestStatus) => void }) {
  return <article className="request-row" data-testid={`admin-request-${request.id}`}>
    <div className="request-main">
      <div className="request-avatar">{request.clientFirstName.slice(0, 1).toUpperCase()}</div>
      <div className="request-copy"><div className="request-title-line"><h3>{request.clientFirstName}</h3><span className={statusTone(request.status)}>{request.status}</span>{request.isDemo && <span className="demo-badge">Demo</span>}</div>
        <p className="request-tech">For <strong>{request.technicianFirstName}</strong><span className="request-separator">·</span>{displayTrade(request.technicianTrade)}</p>
        <p className="request-description">{request.repairDescription}</p>
        <div className="request-details"><span><MapPin size={13} />{request.zone}</span><span><CalendarDays size={13} />Preferred {dateLabel(request.preferredDate)}</span><span>Received {dateLabel(request.createdAt)}</span></div>
      </div>
    </div>
    <label className="request-status-control"><span>Request status</span><select value={request.status} disabled={busy} onChange={(event) => onChange(request.id, event.target.value as QuoteRequestStatus)} data-testid={`select-request-status-${request.id}`}>{requestStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
  </article>;
}

function RequestsPanel() {
  const query = useListAdminQuoteRequests();
  const update = useUpdateQuoteRequestStatus();
  const client = useQueryClient();
  const [busyId, setBusyId] = useState<number | null>(null);
  const sorted = useMemo(() => [...(query.data ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [query.data]);
  const setStatus = async (id: number, status: QuoteRequestStatus) => {
    setBusyId(id);
    try {
      await update.mutateAsync({ id, data: { status } });
      await Promise.all([
        client.invalidateQueries({ queryKey: getListAdminQuoteRequestsQueryKey() }),
        client.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() }),
      ]);
    } finally {
      setBusyId(null);
    }
  };
  if (query.isLoading) return <div className="requests-list">{[0, 1, 2].map((item) => <div className="request-skeleton" key={item} />)}</div>;
  if (query.isError) return <div className="admin-state" role="alert"><CircleAlert /><h2>Requests could not load</h2><p>Try again in a moment.</p><button onClick={() => query.refetch()}><RefreshCw size={15} /> Retry</button></div>;
  if (!sorted.length) return <div className="admin-state request-empty"><CalendarDays /><h2>No quote requests yet</h2><p>Only demo bookings are shown here.</p></div>;
  return <div className="requests-wrap"><div className="requests-summary"><div><p className="admin-kicker">CUSTOMER INQUIRIES</p><h2>Quote requests</h2><p>Only demo bookings are shown. Real bookings are private.</p></div><span className="board-total">{sorted.length} total</span></div>
    {update.isError && <p className="inline-error" role="alert">Could not save the request status. Please try again.</p>}
    <div className="requests-list">{sorted.map((request) => <RequestRow key={request.id} request={request} busy={busyId === request.id} onChange={(id, status) => { void setStatus(id, status).catch(() => undefined); }} />)}</div>
  </div>;
}

export default function Admin() {
  const [tab, setTab] = useState<'technicians' | 'requests' | 'demo'>(()=>new URLSearchParams(window.location.search).has('demo')?'demo':'technicians');
  const counts=useDemoCounts();
  const unread=counts?counts.bookings+counts.messages:0;
  const openDemo=()=>{setTab('demo');requestAnimationFrame(()=>document.getElementById('demo-inbox')?.scrollIntoView({behavior:'smooth'}));};
  const requestQuery = useListAdminQuoteRequests();
  const pendingCount = requestQuery.data?.filter((request) => request.status === 'New').length ?? 0;
  return <main className="admin-page">
    <div className="admin-topline"><Link href="/" className="admin-back"><ArrowLeft size={15} /> Directory</Link><button className="booking-button" onClick={openDemo}>Demo inbox <DemoCount count={unread}/></button></div>
    <header className="admin-header"><BrandLogo className="admin-brand-logo" /><div><p className="admin-kicker">NEIGHBORHOOD SERVICE DESK</p><h1>Operations</h1><p>Profiles, requests, and the people behind every repair.</p></div></header>
    <AdminOverview />
    <div className="admin-tabs" role="tablist" aria-label="Operations sections">
      <button type="button" role="tab" aria-selected={tab === 'technicians'} className={tab === 'technicians' ? 'active' : ''} onClick={() => setTab('technicians')} data-testid="tab-technicians"><UserRound size={16} /> Technician board</button>
      <button type="button" role="tab" aria-selected={tab === 'requests'} className={tab === 'requests' ? 'active' : ''} onClick={() => setTab('requests')} data-testid="tab-requests"><CalendarDays size={16} /> Requests{pendingCount > 0 && <span className="tab-count">{pendingCount}</span>}</button>
      <button type="button" role="tab" aria-selected={tab==='demo'} className={tab==='demo'?'active':''} onClick={openDemo}>Demo inbox <DemoCount count={unread}/></button>
    </div>
    <section role="tabpanel" className="admin-panel">{tab==='demo'?<DemoInbox/>:tab === 'technicians'  ? <TechnicianBoard /> : <RequestsPanel />}</section>
    <footer className="admin-footer"><span>iChamba operations</span><span>Care for the work. Care for the neighborhood.</span></footer>
  </main>;
}
