import ProfilePhoto from "./ProfilePhoto";
import { DemoLink, DemoNotice } from './DemoNotice';
import { InboxLink, Messages, MessageButton } from './Messages';
import { BookingActions } from './BookingActions';
import { BookingPrompt, CompleteClientProfile } from './BookingAccount';
import { createPortal } from 'react-dom';
import HowItWorks from "./HowItWorks";
import { createContext, lazy, Suspense, useContext, useEffect, useMemo, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Briefcase, Check, ChevronLeft, ChevronRight, CircleAlert, Euro, HeartHandshake, MapPin, Search, ShieldCheck, Sparkles, Tag, Wrench, X, CalendarDays, Send, Star, Copy, LockKeyhole, Clock3, LogIn, LogOut, MessageCircle, RefreshCw, UserRound } from 'lucide-react';
import {
  getListConversationsQueryKey,
  getHealthCheckQueryKey,
  getGetRatingDetailsQueryKey,
  getGetMyTechnicianProfileQueryKey,
  getListMyQuoteRequestsQueryKey,
  getListTechniciansQueryKey,
  useGetMyTechnicianProfile,
  useListMyJobs,
  useRateMyCompletedRequest,
  useCreateTechnician,
  useCreateQuoteRequest,
  useGetRatingDetails,
  useHealthCheck,
  useListTechnicians,
  useListTestimonials,
  useListMyQuoteRequests,
  useSubmitRating,
  useUpdateMyTechnicianProfile,
} from '@workspace/api-client-react';
import type { Technician, TechnicianInput, Trade, QuoteRequestInput, RatingInput, RatingRecord, MyQuoteRequest, TechnicianJob } from '@workspace/api-client-react';
import { AuthProvider, useAuth } from '@workspace/replit-auth-web';
import LoginPage from './LoginPage';
import BrandLogo from '@/components/brand-logo';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Link, Redirect, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { allServicesCategory, displayTrade, tradeCategories, type TradeFilter } from './trades';
const Admin = lazy(() => import('./Admin'));

const queryClient = new QueryClient();
const TradeFilterContext = createContext<{
  tradeFilter: TradeFilter;
  setTradeFilter: (trade: TradeFilter) => void;
} | null>(null);
const rennesNeighborhoods = [
  'Centre',
  'Thabor',
  'Sainte-Thérèse',
  'Villejean',
  'Beaulieu',
  'Cleunay',
  'Bréquigny',
  'Maurepas',
  'Saint-Martin',
  'Le Blosne',
] as const;
const money = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const dateLabel = (value: string) => {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(date);
};
const privateRatingUrl = (token: string) => {
  const basePath = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
  return `${window.location.origin}${basePath}rate?token=${encodeURIComponent(token)}`;
};

function useTradeFilter() {
  const context = useContext(TradeFilterContext);
  if (!context) throw new Error('Trade navigation must be rendered within its provider.');
  return context;
}

function serverValidationMessage(error: unknown, fallback: string) {
  if (!error || typeof error !== 'object') return fallback;
  const data = (error as { data?: unknown }).data;
  if (data && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string') {
    const message = (data as { error: string }).error.trim();
    if (message) return message;
  }
  return fallback;
}

function Header() {
  const auth = useAuth();
  const [location] = useLocation();
  const { tradeFilter, setTradeFilter } = useTradeFilter();
  const role = auth.user?.role;
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/" className="brand" onClick={() => setTradeFilter('All')} data-testid="link-home">
            <BrandLogo />
          </Link>
          <nav className="nav-actions" aria-label="Main navigation">
            <Link href="/" className="nav-link" onClick={() => setTradeFilter('All')} data-testid="link-directory">Find a technician</Link>
            {auth.isAuthenticated ? <>
              {!role && <Link href="/account" className="nav-link">Finish sign up</Link>}
              {(role === 'client' || role === 'technician') && <Link href="/my-requests" className="nav-link" data-testid="link-my-requests">My requests</Link>}
              {role && <InboxLink />}
              {auth.user?.isAdmin && <DemoLink />}
              {role === 'technician' && <>
                <Link href="/my-profile" className="nav-link" data-testid="link-my-profile">My profile</Link>
                <Link href="/bookings" className="nav-link" data-testid="link-my-jobs">Bookings</Link>
              </>}
              <button type="button" className="nav-link nav-auth-button" onClick={() => auth.logout(location)} data-testid="button-sign-out"><LogOut size={14} /> Sign out</button>
            </> : <>
              <button type="button" className="nav-link nav-auth-button" onClick={() => auth.login(location === '/' ? '/account' : location)} data-testid="button-sign-in"><LogIn size={14} /> Sign in</button>
              <Link href="/registro" className="nav-cta" data-testid="link-register">Offer your services</Link>
            </>}
          </nav>
        </div>
      </header>
    </>
  );
}

function CategoryNav() {
  const [location, setLocation] = useLocation();
  const { tradeFilter, setTradeFilter } = useTradeFilter();
  const selectCategory = (trade: TradeFilter) => {
    setTradeFilter(trade);
    if (location !== '/') setLocation('/');
  };

  return <nav id="technician-directory" className="category-nav" aria-label="Browse by service">
    <div className="category-nav-inner">
      <button
        type="button"
        className={`category-tab ${tradeFilter === 'All' ? 'active' : ''}`}
        onClick={() => selectCategory('All')}
        aria-pressed={tradeFilter === 'All'}
        data-testid="category-all"
      >
        <allServicesCategory.icon size={25} aria-hidden="true" />
        <span>{allServicesCategory.label}</span>
      </button>
      {tradeCategories.map(({ trade, label, icon: Icon }) => (
        <button
          key={trade}
          type="button"
          className={`category-tab ${tradeFilter === trade ? 'active' : ''}`}
          onClick={() => selectCategory(trade)}
          aria-pressed={tradeFilter === trade}
          data-testid={`category-${trade.toLocaleLowerCase('en-US').replaceAll(/[^a-z0-9]+/g, '-')}`}
        >
          <Icon size={25} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  </nav>;
}

function AuthHomeLogo() {
  return <Link href="/" className="auth-home-link" aria-label="iChamba home">
    <BrandLogo className="auth-home-logo" />
  </Link>;
}

function SignInGate({ title, text, returnTo }: { title: string; text: string; returnTo: string }) {
  const auth = useAuth();
  return <main className="auth-page">
    <section className="auth-card" aria-labelledby="auth-gate-title">
      <AuthHomeLogo />
      <div className="auth-icon"><UserRound size={20} /></div>
      <p className="eyebrow">Secure account access</p>
      <h1 id="auth-gate-title">{title}</h1>
      <p>{text}</p>
      <button type="button" className="quote-submit" onClick={() => auth.login(returnTo)} data-testid="button-auth-required"><LogIn size={16} /> Sign in</button>
      <Link className="auth-back-link" href="/">Return to the public directory</Link>
    </section>
  </main>;
}

function tradeClass(trade: string) {
  if (trade === 'Gardening') return 'jardineria';
  if (trade === 'Cleaning') return 'limpieza';
  if (trade === 'Plumbing') return 'plomeria';
  if (trade === 'Painting') return 'pintura';
  if (trade === 'Carpentry') return 'carpinteria';
  if (trade === 'Remodeling') return 'remodelacion';
  if (trade === 'A/C & Climate') return 'clima';
  if (trade === 'Electrical') return 'electricidad';
  if (trade === 'Repairs' || trade === 'General repairs') return 'reparaciones';
  if (trade === 'Masonry') return 'albanileria';
  return '';
}

function statusPillClass(status: string) {
  return `status-pill status-${status.toLowerCase()}`;
}

function ReviewItem({ entry, fallbackTrade }: { entry: RatingRecord; fallbackTrade: string }) {
  const reviewerName = entry.reviewerName?.trim() || 'Customer';
  const initial = reviewerName.slice(0, 1).toLocaleUpperCase('en-US');
  const service = entry.serviceHired?.trim() || displayTrade(fallbackTrade);
  return (
    <blockquote className="recent-comment">
      <div className="review-author">
        <span className="review-avatar" aria-hidden="true">
          {entry.reviewerAvatarUrl ? <img src={entry.reviewerAvatarUrl} alt="" loading="lazy" /> : initial}
        </span>
        <div className="review-author-info">
          <div className="review-author-line">
            <strong className="review-author-name">{reviewerName}</strong>
            {entry.isDemo && <span className="demo-badge">Demo</span>}
          </div>
          <div className="review-meta-line">
            {entry.reviewerZone && <span>{entry.reviewerZone}</span>}
            {entry.reviewerZone && <span aria-hidden="true">·</span>}
            <span className="review-service">{service}</span>
          </div>
        </div>
        <div className="review-score-col">
          <span className="comment-stars" aria-label={`${entry.stars} out of 5 stars`}>
            {Array.from({ length: entry.stars }, (_, starIndex) => <Star key={starIndex} size={10} fill="currentColor" />)}
          </span>
          <span className="comment-date">{dateLabel(entry.createdAt)}</span>
        </div>
      </div>
      <p className="review-comment-text">{entry.comment}</p>
    </blockquote>
  );
}

function TechnicianCard({ technician, index }: { technician: Technician; index: number }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const initials = technician.firstName.trim().slice(0, 1).toLocaleUpperCase('en-US');
  const comments = technician.recentComments.filter((entry) => entry.comment.trim());
  return (
    <article className="tech-card" style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }} data-testid={`card-technician-${technician.id}`}>
      <button type="button" className="portrait-trigger" onClick={() => setProfileOpen(true)} aria-label={`View ${technician.firstName}'s profile`}>
        <div className={`portrait ${tradeClass(technician.trade)} ${technician.portraitUrl ? 'has-photo' : ''}`} aria-hidden="true">
          {technician.portraitUrl && <img className="portrait-photo" src={technician.portraitUrl} alt="" loading="lazy" />}
          <span className="portrait-label">{displayTrade(technician.trade)}</span>
          <span className="portrait-person">{initials}</span>
        </div>
      </button>
      <div className="card-meta">
        <div>
          <h2 className="card-name" data-testid={`text-technician-name-${technician.id}`}>
            <button type="button" className="card-name-button" onClick={() => setProfileOpen(true)}>{technician.firstName}</button>
            {technician.identityVerified && <span className="verified-badge" data-testid={`badge-verified-${technician.id}`}><ShieldCheck size={12} /> Verified</span>}
            {technician.isDemo && <span className="demo-badge" data-testid={`badge-demo-${technician.id}`}>Demo profile</span>}
          </h2>
          <p className="card-zone"><MapPin size={13} aria-hidden="true" /> {technician.zone}</p>
        </div>
        <div className="card-price">From <strong>{money.format(technician.startingPriceMxn)}</strong></div>
      </div>
      <p className="card-trade">{displayTrade(technician.trade)}</p>
      <p className="card-description">{technician.description}</p>
      {technician.serviceTags.length > 0 && <div className="service-tags" aria-label="Services offered">
        {technician.serviceTags.map((tag) => <span key={tag} className="service-tag">{tag}</span>)}
      </div>}
      <div className="card-experience"><Wrench size={14} aria-hidden="true" /> {technician.yearsExperience} {technician.yearsExperience === 1 ? 'year' : 'years'} of experience</div>
      {(technician.availability || technician.responseTime) && <div className="card-schedule">
        {technician.availability && <span><CalendarDays size={13} aria-hidden="true" /> {technician.availability}</span>}
        {technician.responseTime && <span><Clock3 size={13} aria-hidden="true" /> {technician.responseTime}</span>}
      </div>}
      <div className="rating-summary" data-testid={`rating-summary-${technician.id}`}>
        <span className="rating-score"><Star size={15} fill="currentColor" /> {technician.averageRating === null ? 'No ratings yet' : technician.averageRating.toFixed(1)}</span>
        <span className="rating-jobs">{technician.completedJobs} completed {technician.completedJobs === 1 ? 'job' : 'jobs'}</span>
      </div>
      {comments.length > 0 ? <div className="recent-comments" data-testid={`comments-technician-${technician.id}`}>
        {comments.slice(0, 3).map((entry, commentIndex) => (
          <ReviewItem key={`${entry.createdAt}-${commentIndex}`} entry={entry} fallbackTrade={technician.trade} />
        ))}
      </div> : <p className="no-ratings" data-testid={`empty-rating-${technician.id}`}>No customer feedback yet. Be the first to share your experience.</p>}
      <div className="card-actions">
        <button type="button" className="view-profile-button" onClick={() => setProfileOpen(true)} data-testid={`button-view-profile-${technician.id}`}>View profile</button>
        <QuoteRequestButton technician={technician} />
      </div>
      {profileOpen && <TechnicianProfileDialog technician={technician} onClose={() => setProfileOpen(false)} />}
    </article>
  );
}

function TechnicianProfileDialog({ technician, onClose }: { technician: Technician; onClose: () => void }) {
  const initials = technician.firstName.trim().slice(0, 1).toLocaleUpperCase('en-US');
  const comments = technician.recentComments.filter((entry) => entry.comment.trim());
  return <div className="quote-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="quote-dialog profile-dialog" role="dialog" aria-modal="true" aria-labelledby={`profile-title-${technician.id}`} data-testid={`dialog-profile-${technician.id}`}>
      <button className="quote-close" type="button" aria-label="Close technician profile" onClick={onClose}><X size={18} /></button>
      <div className="profile-dialog-head">
        <div className={`profile-dialog-avatar ${tradeClass(technician.trade)} ${technician.portraitUrl ? 'has-photo' : ''}`}>
          {technician.portraitUrl ? <img src={technician.portraitUrl} alt={technician.firstName} /> : <span>{initials}</span>}
        </div>
        <div>
          <p className="eyebrow">{displayTrade(technician.trade)}</p>
          <h2 id={`profile-title-${technician.id}`} className="profile-dialog-name">
            {technician.firstName}
            {technician.identityVerified && <span className="verified-badge"><ShieldCheck size={12} /> Verified</span>}
            {technician.isDemo && <span className="demo-badge">Demo profile</span>}
          </h2>
          <p className="card-zone"><MapPin size={13} aria-hidden="true" /> {technician.zone}</p>
        </div>
      </div>
      <div className="profile-dialog-stats">
        <div><span>Starting price</span><strong>{money.format(technician.startingPriceMxn)}</strong></div>
        <div><span>Experience</span><strong>{technician.yearsExperience} {technician.yearsExperience === 1 ? 'yr' : 'yrs'}</strong></div>
        <div><span>Completed jobs</span><strong>{technician.completedJobs}</strong></div>
        <div><span>Rating</span><strong>{technician.averageRating === null ? 'New' : `${technician.averageRating.toFixed(1)} / 5`}</strong></div>
      </div>
      <p className="profile-dialog-bio">{technician.description}</p>
      {technician.serviceTags.length > 0 && <div className="profile-dialog-section">
        <h3>Services offered</h3>
        <div className="service-tags">{technician.serviceTags.map((tag) => <span key={tag} className="service-tag">{tag}</span>)}</div>
      </div>}
      {(technician.availability || technician.responseTime) && <div className="profile-dialog-section">
        <h3>Availability & response</h3>
        <div className="card-schedule">
          {technician.availability && <span><CalendarDays size={14} aria-hidden="true" /> {technician.availability}</span>}
          {technician.responseTime && <span><Clock3 size={14} aria-hidden="true" /> {technician.responseTime}</span>}
        </div>
      </div>}
      <div className="profile-dialog-section">
        <h3>Recent reviews</h3>
        {comments.length > 0 ? <div className="recent-comments">
          {comments.map((entry, idx) => (
            <ReviewItem key={`${entry.createdAt}-${idx}`} entry={entry} fallbackTrade={technician.trade} />
          ))}
        </div> : <p className="no-ratings">No customer feedback yet.</p>}
      </div>
      <div className="profile-dialog-footer">
        <QuoteRequestButton technician={technician} showMessage />
      </div>
    </section>
  </div>;
}

function QuoteRequestButton({ technician, resume = false, showMessage = false }: { technician: Technician; resume?: boolean; showMessage?: boolean }) {
  const auth = useAuth();
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(resume);
  const close = () => resume ? navigate('/', { replace: true }) : setOpen(false);
  const [success, setSuccess] = useState(false);
  const [ratingToken, setRatingToken] = useState('');
  const [error, setError] = useState('');
  const mutation = useCreateQuoteRequest();
  const queryClient = useQueryClient();
  const ownProfile = useGetMyTechnicianProfile({
    query: { enabled: auth.user?.role === 'technician', staleTime: 30_000 },
  });
  if (auth.isLoading || (auth.user?.role === 'technician' && (ownProfile.isLoading || ownProfile.data?.profile?.id === technician.id))) return null;
  const ready = auth.user?.role === 'client' ? !!auth.user.firstName?.trim() :
    auth.user?.role === 'technician' && !!ownProfile.data?.profile;
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input: QuoteRequestInput = {
      clientFirstName: String(form.get('clientFirstName') ?? '').trim(),
      zone: String(form.get('zone') ?? '').trim(),
      repairDescription: String(form.get('repairDescription') ?? '').trim(),
      preferredTime: String(form.get('preferredTime') || '') || undefined,
      preferredDate: String(form.get('preferredDate') ?? ''),
    };
    if (input.clientFirstName.length < 2) {
      setError('Enter your first name (at least 2 characters).');
      return;
    }
    if (input.zone.length < 3) {
      setError('Enter your area (at least 3 characters).');
      return;
    }
    if (!input.repairDescription) {
      setError('Describe what needs fixing.');
      return;
    }
    if (input.repairDescription.length > 280) {
      setError('Your repair description must be 280 characters or fewer.');
      return;
    }
    if (!input.preferredDate || Number.isNaN(Date.parse(input.preferredDate))) {
      setError('Choose a valid preferred date.');
      return;
    }
    setError('');
    try {
      const created = await mutation.mutateAsync({ id: technician.id, data: input });
      await queryClient.invalidateQueries({ queryKey: getListMyQuoteRequestsQueryKey() });
      void queryClient.invalidateQueries({queryKey:getListConversationsQueryKey()});
      setRatingToken(created.ratingToken);
      setSuccess(true);
    } catch (error) {
      setError(serverValidationMessage(error, 'Your request could not be sent. Please try again.'));
    }
  };
  return <>
      {!resume && <button type="button" className="quote-button" onClick={() => {
        setOpen(true); setSuccess(false); setError('');
      }} data-testid={`button-request-quote-${technician.id}`}>Request a quote <ChevronRight size={15} /></button>}
    {showMessage && ready && <MessageButton technicianId={technician.id} />}
    {open && (!ready ? <BookingPrompt technicianId={technician.id} close={close} /> : createPortal(<div className="quote-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <section className="quote-dialog" role="dialog" aria-modal="true" aria-labelledby={`quote-title-${technician.id}`}>
        <button className="quote-close" type="button" aria-label="Close request form" onClick={close} data-testid={`button-close-quote-${technician.id}`}><X size={18} /></button>
        {success ? <div className="quote-success"><span className="quote-success-icon"><Check size={24} /></span><p className="eyebrow">Request sent</p><h2 id={`quote-title-${technician.id}`}>Thanks. {technician.firstName} has your details.</h2><p>Your request is clear and on its way. You can expect a reply about your repair soon.</p><div className="private-link-note"><LockKeyhole size={16} /><span>This private link is for your feedback after the work is complete. Save it somewhere safe for later.</span></div><div className="rating-link-box" data-testid={`rating-link-${technician.id}`}><a href={privateRatingUrl(ratingToken)} data-testid={`link-private-rating-${technician.id}`}>{privateRatingUrl(ratingToken)}</a><button type="button" aria-label="Copy private rating link" onClick={() => void navigator.clipboard?.writeText(privateRatingUrl(ratingToken))} data-testid={`button-copy-rating-link-${technician.id}`}><Copy size={15} /> Copy</button></div><button type="button" className="quote-submit" onClick={close}>Done</button></div> :
        <><p className="eyebrow">A clear start to the repair</p><h2 id={`quote-title-${technician.id}`}>Request a quote from {technician.firstName}</h2><p className="quote-subtitle">{displayTrade(technician.trade)} · {technician.zone}</p>
          <form className="quote-form" onSubmit={(event) => void submit(event)} noValidate>
            {technician.isDemo && <DemoNotice />}
            <label>Your first name<input name="clientFirstName" required minLength={2} maxLength={80} placeholder="e.g. Alex" autoFocus data-testid={`input-quote-name-${technician.id}`} /></label>
            <label>Your area or neighborhood<input name="zone" required minLength={3} maxLength={120} placeholder="e.g. Thabor" data-testid={`input-quote-zone-${technician.id}`} /></label>
            <label>What needs fixing?<textarea name="repairDescription" required maxLength={280} placeholder="Share a few details so the technician can understand the job." data-testid={`input-quote-description-${technician.id}`} /></label>
            <label>Preferred date<span className="date-input-wrap"><CalendarDays size={16} /><input name="preferredDate" type="date" required data-testid={`input-quote-date-${technician.id}`} /></span></label>
            <label>Preferred time (optional)<input name="preferredTime" type="time" /></label>
            {error && <p className="quote-error" role="alert">{error}</p>}
            {mutation.isError && !error && <p className="quote-error" role="alert">Something went wrong. Please try again.</p>}
            <button type="submit" className="quote-submit" disabled={mutation.isPending} data-testid={`button-submit-quote-${technician.id}`}><Send size={15} />{mutation.isPending ? 'Sending request…' : 'Send request'}</button>
            <p className="quote-privacy">No payment or commitment required.</p>
          </form>
        </>}
      </section>
    </div>, document.body))}
  </>;
}

function PlatformTestimonialsCarousel() {
  const query = useListTestimonials();
  const testimonials = query.data ?? [];
  const [visibleCount, setVisibleCount] = useState(() => {
    if (typeof window === 'undefined') return 3;
    if (window.innerWidth < 640) return 1;
    if (window.innerWidth < 980) return 2;
    return 3;
  });
  const [startIndex, setStartIndex] = useState(0);

  useEffect(() => {
    const update = () => {
      if (window.innerWidth < 640) setVisibleCount(1);
      else if (window.innerWidth < 980) setVisibleCount(2);
      else setVisibleCount(3);
    };
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  if (query.isLoading || testimonials.length === 0) return null;

  const pageCount = Math.max(1, Math.ceil(testimonials.length / visibleCount));
  const currentPage = Math.min(Math.floor(startIndex / visibleCount), pageCount - 1);
  const safeStart = currentPage * visibleCount;
  const visibleItems = Array.from({ length: Math.min(visibleCount, testimonials.length) }, (_, offset) =>
    testimonials[(safeStart + offset) % testimonials.length],
  );

  const prev = () => setStartIndex(((currentPage - 1 + pageCount) % pageCount) * visibleCount);
  const next = () => setStartIndex(((currentPage + 1) % pageCount) * visibleCount);

  return (
    <section className="testimonials-section" aria-labelledby="testimonials-heading" data-testid="section-testimonials">
      <div className="testimonials-head">
        <div>
          <p className="eyebrow">Rennes homeowners</p>
          <h2 id="testimonials-heading">What customers think about us</h2>
        </div>
        {pageCount > 1 && (
          <div className="testimonials-controls" aria-label="Testimonial carousel controls">
            <button type="button" className="carousel-btn" onClick={prev} aria-label="Previous testimonials" data-testid="button-testimonials-prev">
              <ChevronLeft size={17} />
            </button>
            <button type="button" className="carousel-btn" onClick={next} aria-label="Next testimonials" data-testid="button-testimonials-next">
              <ChevronRight size={17} />
            </button>
          </div>
        )}
      </div>
      <div className="testimonials-grid">
        {visibleItems.map((item) => (
          <article className="testimonial-card" key={item.id} data-testid={`card-testimonial-${item.id}`}>
            <div className="testimonial-author">
              <span className="testimonial-avatar" aria-hidden="true">
                {item.avatarUrl ? <img src={item.avatarUrl} alt={item.authorName} loading="lazy" /> : item.authorName.slice(0, 1).toLocaleUpperCase('en-US')}
              </span>
              <div className="testimonial-author-info">
                <div className="testimonial-author-line">
                  <strong>{item.authorName}</strong>
                  {item.isDemo && <span className="demo-badge">Demo</span>}
                </div>
                <span className="testimonial-zone"><MapPin size={12} aria-hidden="true" /> {item.neighborhood}</span>
              </div>
            </div>
            <div className="testimonial-stars" aria-label={`${item.stars} out of 5 stars`}>
              {Array.from({ length: item.stars }, (_, starIndex) => <Star key={starIndex} size={13} fill="currentColor" />)}
            </div>
            <p className="testimonial-quote">“{item.quote}”</p>
          </article>
        ))}
      </div>
      {pageCount > 1 && (
        <div className="testimonials-dots" role="tablist" aria-label="Testimonial slides">
          {Array.from({ length: pageCount }, (_, idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={idx === currentPage}
              aria-label={`Show testimonials page ${idx + 1}`}
              className={`carousel-dot ${idx === currentPage ? 'active' : ''}`}
              onClick={() => setStartIndex(idx * visibleCount)}
              data-testid={`button-testimonials-dot-${idx}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

const technicianBenefits = [
  {
    title: 'More jobs, every month',
    description: 'Steady requests instead of word of mouth.',
    icon: Briefcase,
  },
  {
    title: 'Social security support',
    description: 'Help registering for social protection and accident cover.',
    icon: HeartHandshake,
  },
  {
    title: 'Discounts at tool stores',
    description: 'Partner discounts on tools and materials.',
    icon: Tag,
  },
  {
    title: 'A verified profile',
    description: 'Badge, reviews and job history that win clients.',
    icon: BadgeCheck,
  },
  {
    title: 'Free to join',
    description: 'No fee to create a profile.',
    icon: Sparkles,
  },
  {
    title: 'You set your prices',
    description: 'Stay in full control of your starting rates and quotes.',
    icon: Euro,
  },
] as const;

function WhyJoinSection({ onCtaClick }: { onCtaClick?: () => void }) {
  return (
    <section className="why-join" aria-labelledby="why-join-heading" data-testid="section-why-join">
      <div className="why-join-head">
        <p className="eyebrow">For technicians</p>
        <h2 id="why-join-heading">Why join iChamba</h2>
      </div>
      <div className="why-join-grid">
        {technicianBenefits.map(({ title, description, icon: Icon }) => (
          <article className="why-join-card" key={title}>
            <span className="why-join-icon" aria-hidden="true"><Icon size={18} /></span>
            <div className="why-join-copy">
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
          </article>
        ))}
      </div>
      <div className="why-join-footer">
        {onCtaClick ? (
          <button type="button" className="why-join-cta" onClick={onCtaClick} data-testid="button-why-join-cta">
            Create my technician profile <ChevronRight size={16} />
          </button>
        ) : (
          <Link href="/registro" className="why-join-cta" data-testid="link-why-join-cta">
            Create my technician profile <ChevronRight size={16} />
          </Link>
        )}
        <p className="why-join-note" data-testid="text-why-join-note">
          Benefits shown are part of the iChamba roadmap; partner offers are examples for this demo.
        </p>
      </div>
    </section>
  );
}

function TechnicianSkeleton() {
  return <div className="skeleton-card" aria-hidden="true"><div className="skeleton skeleton-portrait" /><div className="skeleton skeleton-line" /><div className="skeleton skeleton-line short" /></div>;
}

function Directory() {
  const auth = useAuth();
  const query = useListTechnicians();
  const health = useHealthCheck({ query: { queryKey: getHealthCheckQueryKey(), retry: 1 } });
  const { tradeFilter, setTradeFilter } = useTradeFilter();
  const [zoneFilter, setZoneFilter] = useState('All');
  const [sortOrder, setSortOrder] = useState('newest');
  const [searchText, setSearchText] = useState('');
  const technicians = query.data ?? [];
  const filtered = useMemo(() => {
    const normalized = searchText.trim().toLocaleLowerCase('en-US');
    return technicians.filter((person) => {
      const byTrade = tradeFilter === 'All' || displayTrade(person.trade) === tradeFilter;
      const byZone = zoneFilter === 'All' || person.zone === zoneFilter;
      const bySearch = !normalized || `${person.firstName} ${displayTrade(person.trade)} ${person.zone} ${person.description}`.toLocaleLowerCase('en-US').includes(normalized);
      return byTrade && byZone && bySearch;
    });
  }, [technicians, tradeFilter, zoneFilter, searchText]);
  const zones = rennesNeighborhoods;
  const sorted = useMemo(() => [...filtered].sort((a, b) => {
    if (sortOrder === 'rating') return (b.averageRating ?? -1) - (a.averageRating ?? -1) || b.completedJobs - a.completedJobs;
    if (sortOrder === 'price') return a.startingPriceMxn - b.startingPriceMxn;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  }), [filtered, sortOrder]);

  return (
    <main className="directory">
      <section
        className="intro"
        style={{ '--hero-background': `url("${import.meta.env.BASE_URL}hero-technician.webp")` } as CSSProperties}
      >
        <div className="intro-content">
          <p className="eyebrow">Your home, in good hands</p>
          <h1>Home repairs.<br />People you can <span className="hero-emphasis">trust.</span></h1>
          <p className="intro-copy">Find someone who knows how to fix it. Compare experience and starting prices before you choose.</p>
          <div className="trust-note"><span className="trust-icon"><ShieldCheck size={15} /></span><span>Clear profiles. No pricing surprises.</span></div>
        </div>
      </section>
      <HowItWorks clientOnly={auth.user?.role === 'client'} />
      {auth.user?.role !== 'client' && <WhyJoinSection />}
      <CategoryNav />
      <section className="filters" aria-label="Technician filters">
        <label className="search-box">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Search by name, trade, or area</span>
          <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Name, trade, or area" data-testid="input-search" />
        </label>
        <div className="filter-selects">
          <label>Area <select value={zoneFilter} onChange={(event) => setZoneFilter(event.target.value)} data-testid="filter-zone"><option value="All">All areas</option>{zones.map((zone) => <option key={zone} value={zone}>{zone}</option>)}</select></label>
          <label>Sort <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} data-testid="sort-technicians"><option value="newest">Newest first</option><option value="rating">Best rating</option><option value="price">Lowest starting price</option></select></label>
        </div>
      </section>
      <p className="results-line" data-testid="text-results-count">
        {query.isLoading ? 'Finding technicians near you…' : `${sorted.length} ${sorted.length === 1 ? 'technician available' : 'technicians available'}`}
      </p>
      {query.isLoading ? (
        <div className="tech-grid" aria-label="Loading technicians">{[0, 1, 2, 3, 4, 5].map((item) => <TechnicianSkeleton key={item} />)}</div>
      ) : query.isError ? (
        <div className="state-panel" role="alert">
          <span className="state-icon"><CircleAlert size={21} /></span>
          <h2>We couldn’t load the profiles</h2>
          <p>Check your connection and try again.</p>
          <button className="retry-button" onClick={() => query.refetch()} data-testid="button-retry">Try again</button>
        </div>
      ) : technicians.length === 0 ? (
        <div className="state-panel">
          <span className="state-icon"><Wrench size={20} /></span>
          <h2>We’re just getting started in your area</h2>
          <p>No profiles have been published yet.{auth.user?.role !== 'client' && ' If you do home repairs, you can be one of the first to join.'}</p>
          {auth.user?.role !== 'client' && <Link href="/registro" className="nav-cta" data-testid="link-empty-register">Create my profile</Link>}
        </div>
      ) : sorted.length === 0 ? (
        <div className="state-panel">
          <span className="state-icon"><Search size={20} /></span>
          <h2>No matches found</h2>
          <p>Try another trade, name, or area, or remove some filters.</p>
          <button className="retry-button" onClick={() => { setTradeFilter('All'); setZoneFilter('All'); setSearchText(''); }} data-testid="button-clear-filters">Clear filters</button>
        </div>
      ) : (
        <div className="tech-grid" aria-live="polite">{sorted.map((technician, index) => <TechnicianCard key={technician.id} technician={technician} index={index} />)}</div>
      )}
      <PlatformTestimonialsCarousel />
      <footer className="directory-footer">
        <span>iChamba · Trusted local trades, close to home.</span>
        <span>
          {health.data?.status === 'ok' ? 'Service available' : 'Made for neighborhood life'}
          {auth.user?.role !== 'client' && <> · <Link href={auth.user?.role === 'technician' ? '/my-profile' : '/registro'}>{auth.user?.role === 'technician' ? 'Manage my profile' : 'Are you a technician? Join'}</Link></>}
        </span>
      </footer>
    </main>
  );
}

type FormValues = {
  portraitUrl: string;
  firstName: string;
  trade: Trade | '';
  zone: string;
  whatsappPhone: string;
  yearsExperience: string;
  startingPriceMxn: string;
  description: string;
};

const questions = [
  { label: 'What’s your first name?', hint: 'Just your first name. This is how customers will know you.', field: 'firstName' },
  { label: 'What trade do you specialize in?', hint: 'Choose the service that best describes your work.', field: 'trade' },
  { label: 'Where do you work?', hint: 'Add your neighborhood, borough, or city. Be as specific as you like.', field: 'zone' },
  { label: 'What number can customers reach you at?', hint: 'We’ll use WhatsApp so people can contact you. Your number won’t appear in the directory.', field: 'whatsappPhone' },
  { label: 'How many years of experience do you have?', hint: 'Count all your experience, not just the years you’ve worked independently.', field: 'yearsExperience' },
  { label: 'What is your starting price?', hint: 'Your minimum price for a typical visit or small job, in euros (€).', field: 'startingPriceMxn' },
  { label: 'Tell us about your work', hint: 'What do you repair? What can customers expect when they work with you? (Up to 280 characters)', field: 'description' },
  { label: 'Add your profile photo', hint: 'Choose a clear photo of your face. Customers will see it on your profile once it’s verified.', field: 'portraitUrl' },
  { label: 'Review your profile', hint: 'Make sure everything looks right before you publish.', field: 'review' },
] as const;

const emptyValues: FormValues = { portraitUrl: '', firstName: '', trade: '', zone: '', whatsappPhone: '', yearsExperience: '', startingPriceMxn: '', description: '' };

function validateStep(step: number, values: FormValues): string {
  switch (step) {
    case 0: return values.firstName.trim().length < 2 ? 'Enter at least 2 characters for your name.' : values.firstName.trim().length > 80 ? 'Your name must be 80 characters or fewer.' : '';
    case 1: return values.trade ? '' : 'Choose the trade that best describes your work.';
    case 2: return values.zone.trim().length < 3 ? 'Enter an area with at least 3 characters.' : values.zone.trim().length > 120 ? 'Your area must be 120 characters or fewer.' : '';
    case 3: {
      const phone = values.whatsappPhone.trim();
      const isValidFormat = /^[0-9\s()-]+$/.test(phone);
      return isValidFormat && phone.replace(/\D/g, '').length === 10
        ? ''
        : 'Enter a WhatsApp number with exactly 10 digits. Spaces, dashes, and parentheses are okay.';
    }
    case 4: return values.yearsExperience !== '' && Number.isInteger(Number(values.yearsExperience)) && Number(values.yearsExperience) >= 0 && Number(values.yearsExperience) <= 70 ? '' : 'Enter a whole number between 0 and 70 years.';
    case 5: return values.startingPriceMxn !== '' && Number.isInteger(Number(values.startingPriceMxn)) && Number(values.startingPriceMxn) >= 1 && Number(values.startingPriceMxn) <= 1000000 ? '' : 'Enter a whole price between €1 and €1,000,000.';
    case 7: return values.portraitUrl ? '' : 'Upload a photo of your face before continuing.';
    case 6: return values.description.trim().length === 0 ? 'Briefly describe the work you do.' : values.description.trim().length > 280 ? 'Your description must be 280 characters or fewer.' : '';
    default: return '';
  }
}

function ResumeRequest({ id }: { id: number }) {
  const auth = useAuth();
  const [, navigate] = useLocation();
  const directory = useListTechnicians();
  const own = useGetMyTechnicianProfile({ query: { enabled: auth.user?.role === 'technician' } });
  if (!auth.isLoading && !auth.isAuthenticated) return <>
    <Directory />
    <BookingPrompt technicianId={id} close={() => navigate('/', { replace: true })} />
  </>;
  if (auth.isLoading || directory.isLoading || own.isLoading) return <main className="auth-page" role="status">Loading request…</main>;
  if (directory.isError || (auth.user?.role === 'technician' && own.isError)) return <main className="auth-page"><button className="retry-button" onClick={() => window.location.reload()}>Could not load request. Try again</button></main>;
  const technician = directory.data?.find(person => person.id === id);
  if (!technician || own.data?.profile?.id === id) return <main className="auth-page"><section className="auth-card">
    <h1>{own.data?.profile?.id === id ? 'You cannot request your own services.' : 'This technician is unavailable.'}</h1>
    <Link className="auth-back-link" href="/">View the directory</Link>
  </section></main>;
  if (auth.user?.role === 'client' && !auth.user.firstName?.trim()) return <CompleteClientProfile />;
  if (auth.user?.role === 'technician' && !own.data?.profile) return <Registration />;
  return <><Directory /><QuoteRequestButton technician={technician} resume /></>;
}

function Registration() {
  const auth = useAuth();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<FormValues>(emptyValues);
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);
  const [uploading,setUploading] = useState(false);
  const [editingForm,setEditingForm] = useState(false);
  const createTechnician = useCreateTechnician();
  const updateTechnician = useUpdateMyTechnicianProfile();
  const profileQuery = useGetMyTechnicianProfile({
    query: { enabled: auth.isAuthenticated && auth.user?.role === 'technician' },
  });
  const profile = profileQuery.data?.profile ?? null;
  const editing = profile !== null;
  const saving = createTechnician.isPending || updateTechnician.isPending;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!profile || editingForm) return;
    setValues({
      portraitUrl: profile.portraitUrl ?? '',
      firstName: profile.firstName,
      trade: (profile.trade === 'General repairs' ? 'Repairs' : profile.trade) as Trade,
      zone: profile.zone,
      whatsappPhone: profile.whatsappPhone.replace(/^\+?52/, ''),
      yearsExperience: String(profile.yearsExperience),
      startingPriceMxn: String(profile.startingPriceMxn),
      description: profile.description,
    });
  }, [profile, editingForm]);

  const update = (field: keyof FormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (error) setError('');
  };

  const submit = async () => {
    const invalidStep = [0, 1, 2, 3, 4, 5, 6, 7].find((candidate) => validateStep(candidate, values));
    if (invalidStep !== undefined) {
      setError(validateStep(invalidStep, values));
      setStep(invalidStep);
      return;
    }
    const input: TechnicianInput = {
      portraitUrl: values.portraitUrl,
      firstName: values.firstName.trim(),
      trade: values.trade as Trade,
      zone: values.zone.trim(),
      whatsappPhone: values.whatsappPhone.trim(),
      yearsExperience: Number(values.yearsExperience),
      startingPriceMxn: Number(values.startingPriceMxn),
      description: values.description.trim(),
    };
    try {
      const saved = editing ? await updateTechnician.mutateAsync({ data: input }) : await createTechnician.mutateAsync({ data: input });
      const key=getGetMyTechnicianProfileQueryKey();
      await queryClient.cancelQueries({queryKey:key});
      queryClient.setQueryData(key,{profile:{...saved,whatsappPhone:`+52${input.whatsappPhone.replace(/\D/g,'')}`}});
      setFinished(true);
      setEditingForm(false);
      setStep(0);
      void queryClient.invalidateQueries({queryKey:key});
      void queryClient.invalidateQueries({queryKey:getListTechniciansQueryKey()});
    } catch (error) {
      setError(serverValidationMessage(error, 'We couldn’t save your profile. Check your connection and try again.'));
    }
  };

  const advance = (event?: FormEvent) => {
    event?.preventDefault();
    if (saving || uploading) return;
    if (step < 8) {
      const validation = validateStep(step, values);
      if (validation) { setError(validation); return; }
      setError('');
      setStep((current) => current + 1);
    } else {
      void submit();
    }
  };

  if (auth.isLoading) return <main className="auth-page"><section className="auth-card" role="status">Checking your sign-in…</section></main>;
  if (!auth.isAuthenticated) return (
    <main className="offer-page">
      <WhyJoinSection onCtaClick={() => auth.login('/registro')} />
      <section className="auth-card offer-auth-card" aria-labelledby="auth-gate-title">
        <AuthHomeLogo />
        <div className="auth-icon"><UserRound size={20} /></div>
        <p className="eyebrow">Secure account access</p>
        <h1 id="auth-gate-title">Sign in to create your profile</h1>
        <p>Your technician profile will be linked to your account so you can manage it securely.</p>
        <button type="button" className="quote-submit" onClick={() => auth.login('/registro')} data-testid="button-auth-required"><LogIn size={16} /> Sign in</button>
        <Link className="auth-back-link" href="/">Return to the public directory</Link>
      </section>
    </main>
  );
  if (auth.user?.role !== 'technician') return <main className="auth-page"><section className="auth-card" role="alert">
    <BrandLogo className="auth-brand-logo" />
    <div className="auth-icon"><CircleAlert size={20} /></div>
    <p className="eyebrow">Technician accounts only</p>
    <h1>This profile belongs to a technician account</h1>
    <p>Your client account can request quotes and track jobs, but it can’t create or edit a technician profile.</p>
    <Link className="auth-back-link" href="/">Return to the directory</Link>
  </section></main>;
  if (profileQuery.isLoading) return <main className="auth-page"><section className="auth-card" role="status">Loading your profile…</section></main>;
  if (profileQuery.isError) return <main className="auth-page"><section className="auth-card" role="alert">
    <h1>Your profile could not load</h1><p>Try again in a moment.</p>
    <button type="button" className="quote-submit" onClick={() => void profileQuery.refetch()}>Try again</button>
  </section></main>;

  if (!editingForm && profile) {
    const edit=(start:number)=>{setFinished(false);setError('');setStep(start);setEditingForm(true)};
    return <main className="signup-wrap"><section className="signup-card saved-profile" data-testid="saved-profile">
      <p className="eyebrow">My technician profile · {profile.status}</p>
      {finished && <p className="saved-confirmation" role="status">Your profile has been saved.</p>}
      {profile.portraitUrl && <img className="profile-preview" src={profile.portraitUrl} alt="Your profile photo" />}
      <h1>{profile.firstName}</h1>
      <div className="review-box">
        <ReviewRow label="Trade" value={displayTrade(profile.trade)} />
        <ReviewRow label="Area" value={profile.zone} />
        <ReviewRow label="WhatsApp" value={profile.whatsappPhone.replace(/^\+52/, '')} />
        <ReviewRow label="Experience" value={`${profile.yearsExperience} years`} />
        <ReviewRow label="Starting price" value={money.format(profile.startingPriceMxn)} />
        <ReviewRow label="About your work" value={profile.description} />
      </div>
      <div className="photo-options"><button className="continue-button" onClick={()=>edit(0)}>Edit profile</button>
      <button className="booking-button" onClick={()=>edit(7)}>{profile.portraitUrl?'Change photo':'Add photo'}</button></div>
      <Link className="auth-back-link" href="/bookings">View bookings</Link>
    </section></main>;
  }

  const question = questions[step];
  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    advance();
  };
  const handleFormKeyDown = (event: React.KeyboardEvent<HTMLFormElement>) => {
    const target = event.target as HTMLElement;
    const selectingTrade = step === 1 && target instanceof HTMLButtonElement && target.type === 'button' && !values.trade;
    if (event.key === 'Enter' && !event.shiftKey && target.tagName !== 'TEXTAREA' && !selectingTrade && step < 8 && !(target instanceof HTMLButtonElement && target.type === 'button')) {
      event.preventDefault();
      advance();
    }
  };
  const isReview = step === 8;

  return <main className="signup-wrap">
    <div className="signup-stack">
      <section className="signup-card" id="technician-signup-form" aria-labelledby="registration-title">
      {!editing && <AuthHomeLogo />}
      <div className="signup-top"><span>{editing ? 'My technician profile' : 'Technician sign-up'}</span><span>Step {step + 1} of {questions.length}</span></div>
      {editing && <p className="profile-status-note">Profile status: <strong>{profile.status}</strong></p>}
      <div className="progress-track" aria-label={`Progress: ${Math.round(((step + 1) / questions.length) * 100)}%`}><div className="progress-fill" style={{ width: `${((step + 1) / questions.length) * 100}%` }} /></div>
      <form onSubmit={handleFormSubmit} onKeyDown={handleFormKeyDown} noValidate>
        <div key={step} className="question-content">
        <p className="question-kicker">{String(step + 1).padStart(2, '0')} <span aria-hidden="true">/</span> 09</p>
        <h1 className="question-title" id="registration-title">{question.label}</h1>
        <p className="question-help">{question.hint}</p>
        {step === 0 && <div><label className="sr-only" htmlFor="first-name">Your first name</label><input autoFocus id="first-name" className="answer-input" value={values.firstName} onChange={(event) => update('firstName', event.target.value)} placeholder="Enter your name…" maxLength={80} data-testid="input-first-name" /></div>}
        {step === 1 && <div className="trade-options" role="group" aria-label="Choose your trade">{tradeCategories.map(({ trade, label }, index) => <button key={trade} type="button" className={`trade-option ${values.trade === trade ? 'selected' : ''}`} onClick={() => { update('trade', trade); setError(''); }} aria-pressed={values.trade === trade} data-testid={`option-trade-${index}`}><span>{label}</span><span className="option-number">{String(index + 1).padStart(2, '0')}</span></button>)}</div>}
        {step === 2 && <div><label className="sr-only" htmlFor="zone">Your work area</label><input autoFocus id="zone" className="answer-input" value={values.zone} onChange={(event) => update('zone', event.target.value)} placeholder="e.g., Thabor" maxLength={120} data-testid="input-zone" /></div>}
        {step === 3 && <div><label className="sr-only" htmlFor="whatsapp">WhatsApp number</label><input autoFocus id="whatsapp" className="answer-input" type="tel" inputMode="tel" value={values.whatsappPhone} onChange={(event) => update('whatsappPhone', event.target.value)} placeholder="06 12 34 56 78" maxLength={20} data-testid="input-whatsapp" /></div>}
        {step === 4 && <div><label className="sr-only" htmlFor="experience">Years of experience</label><input autoFocus id="experience" className="answer-input" type="number" min="0" max="70" step="1" value={values.yearsExperience} onChange={(event) => update('yearsExperience', event.target.value)} placeholder="e.g., 8" data-testid="input-experience" /><span className="question-help">years</span></div>}
        {step === 5 && <div><label className="sr-only" htmlFor="price">Starting price in euros</label><input autoFocus id="price" className="answer-input" type="number" min="1" max="1000000" step="1" value={values.startingPriceMxn} onChange={(event) => update('startingPriceMxn', event.target.value)} placeholder="e.g., 60" data-testid="input-price" /><span className="question-help">€</span></div>}
        {step === 6 && <div><label className="sr-only" htmlFor="description">About your work</label><textarea autoFocus id="description" className="answer-input answer-textarea" value={values.description} onChange={(event) => update('description', event.target.value)} placeholder="I specialize in…" maxLength={280} data-testid="input-description" /><div className="question-help">{values.description.length} / 280 characters</div></div>}
        {step === 7 && <ProfilePhoto busy={uploading} setBusy={setUploading} url={values.portraitUrl} onPhoto={url=>update('portraitUrl',url)} onError={setError} />}
        {isReview && <div className="review-box">
          <img className="profile-preview compact" src={values.portraitUrl} alt="Your profile photo"/>
          <ReviewRow label="Name" value={values.firstName.trim()} />
          <ReviewRow label="Trade" value={values.trade} />
          <ReviewRow label="Area" value={values.zone.trim()} />
          <ReviewRow label="WhatsApp" value={values.whatsappPhone.trim()} />
          <ReviewRow label="Experience" value={`${values.yearsExperience} ${Number(values.yearsExperience) === 1 ? 'year' : 'years'}`} />
          <ReviewRow label="Starting price" value={money.format(Number(values.startingPriceMxn))} />
          <ReviewRow label="About your work" value={values.description.trim() || 'No description'} />
        </div>}
        {error && <p className="step-error" role="alert" data-testid="text-form-error">{error}</p>}
        {(createTechnician.isError || updateTechnician.isError) && !error && <p className="step-error" role="alert">There was a problem saving your profile.</p>}
        <div className="step-actions">
          {editing && step===0 && <button type="button" className="back-button" onClick={()=>setEditingForm(false)}>Cancel</button>}
          {step > 0 && <button type="button" className="back-button" disabled={saving || uploading} onClick={() => { setError(''); setStep((current) => current - 1); }} data-testid="button-previous"><ChevronLeft size={16} /> Back</button>}
          <button type="submit" className="continue-button" disabled={saving || uploading} data-testid={isReview ? 'button-publish' : 'button-continue'}>
            {saving ? 'Saving…' : isReview ? (editing ? 'Save my profile' : 'Publish my profile') : 'Continue'} {!isReview && !saving && <ChevronRight size={16} />}
          </button>
          {!isReview && <span className="enter-hint">Press Enter ↵</span>}
        </div>
        </div>
      </form>
      </section>
      <WhyJoinSection onCtaClick={() => document.getElementById('technician-signup-form')?.scrollIntoView({ behavior: 'smooth' })} />
    </div>
  </main>;
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return <div className="review-row"><span className="review-label">{label}</span><span className="review-value">{value || '—'}</span></div>;
}

function MyRequests() {
  const auth = useAuth();
  const query = useListMyQuoteRequests({
    query: {
      enabled: auth.isAuthenticated && auth.user?.role != null,
      refetchInterval: 10_000,
    },
  });

  if (auth.isLoading) return <main className="auth-page"><section className="auth-card" role="status">Checking your sign-in…</section></main>;
  if (!auth.isAuthenticated) return <SignInGate
    title="Sign in to view your requests"
    text="Your quote requests and private feedback links are available only to the account that created them."
    returnTo="/my-requests"
  />;
  return <main className="directory my-requests-page">
    <section className="my-requests-heading">
      <div><p className="eyebrow">YOUR REPAIRS</p><h1>My requests</h1><p>Track each conversation and reach your technician when the quote is accepted.</p></div>
      <Link href="/" className="nav-cta">Find a technician</Link>
    </section>
    {query.isLoading ? <div className="my-request-state" role="status">Loading your requests…</div> :
      query.isError ? <div className="my-request-state" role="alert"><CircleAlert size={20} /><p>Your requests could not load.</p><button type="button" className="retry-button" onClick={() => void query.refetch()}><RefreshCw size={15} /> Try again</button></div> :
      !query.data?.length ? <div className="my-request-state"><CalendarDays size={20} /><h2>No requests yet</h2><p>When you request a quote, it will appear here.</p><Link href="/" className="nav-cta">Browse technicians</Link></div> :
      <div className="my-request-list">
        {query.data.map((request: MyQuoteRequest) => <article className="my-request-card" key={request.id} data-testid={`my-request-${request.id}`}>
          <div className="my-request-top">
            <div><p className="eyebrow">{request.service || displayTrade(request.technicianTrade)} · #{request.id}</p><h2>{request.technicianFirstName}</h2><p className="my-request-zone"><MapPin size={13} /> {request.zone}</p></div>
            <span className={statusPillClass(request.status)}>{request.status}</span>
          </div>
          <p className="my-request-description">{request.repairDescription}</p>
          <div className="my-request-details"><span><CalendarDays size={13} /> Preferred {dateLabel(request.preferredDate)}{request.preferredTime ? ` at ${request.preferredTime}` : ' · Flexible time'}</span><span>Sent {dateLabel(request.createdAt)}</span></div>
          <BookingActions job={request} />
          {request.status === 'Completed' && (request.hasRating
            ? <p className="rating-saved-note"><Star size={14} fill="currentColor" /> You rated this completed job.</p>
            : <RequestRatingForm requestId={request.id} onComplete={() => void query.refetch()} />)}
          {request.status === 'Accepted' && request.technicianWhatsappPhone && <div className="accepted-contact" data-testid={`accepted-contact-${request.id}`}>
            <div><strong>Quote accepted</strong><span>The technician’s WhatsApp is now available for this request.</span><b>{request.technicianWhatsappPhone}</b></div>
            <a href={`https://wa.me/${request.technicianWhatsappPhone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="whatsapp-link"><MessageCircle size={15} /> Open WhatsApp</a>
          </div>}
        </article>)}
      </div>}
  </main>;
}

function RequestRatingForm({ requestId, onComplete }: { requestId: number; onComplete: () => void }) {
  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const rateRequest = useRateMyCompletedRequest();
  const queryClient = useQueryClient();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (stars < 1 || stars > 5) { setError('Choose a rating from 1 to 5 stars.'); return; }
    if (!comment.trim() || comment.trim().length > 200) { setError('Add a comment of up to 200 characters.'); return; }
    setError('');
    try {
      await rateRequest.mutateAsync({ id: requestId, data: { stars, comment: comment.trim() } });
      await queryClient.invalidateQueries({ queryKey: getListTechniciansQueryKey() });
      onComplete();
    } catch (error) {
      setError(serverValidationMessage(error, 'Your rating could not be sent. Please try again.'));
    }
  };

  if (!open) return <button type="button" className="rate-request-trigger" onClick={() => setOpen(true)} data-testid={`button-rate-request-${requestId}`}><Star size={14} /> Rate this job</button>;
  return <form className="request-rating-form" onSubmit={(event) => void submit(event)} noValidate data-testid={`form-rate-request-${requestId}`}>
    <strong>How did the job go?</strong>
    <div className="request-rating-stars" role="radiogroup" aria-label="Choose a rating from one to five stars">
      {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" role="radio" aria-checked={stars === value} aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`} className={stars >= value ? 'selected' : ''} onClick={() => { setStars(value); setError(''); }}><Star size={22} fill={stars >= value ? 'currentColor' : 'none'} /></button>)}
    </div>
    <label htmlFor={`request-rating-comment-${requestId}`}>Short comment<textarea id={`request-rating-comment-${requestId}`} value={comment} onChange={(event) => { setComment(event.target.value.slice(0, 200)); setError(''); }} maxLength={200} placeholder="Share a little about the work." /></label>
    <div className="request-rating-actions"><span>{comment.length} / 200</span><button type="submit" disabled={rateRequest.isPending}>{rateRequest.isPending ? 'Saving…' : 'Submit rating'}</button></div>
    {error && <p className="quote-error" role="alert">{error}</p>}
  </form>;
}

function MyJobs() {
  const auth = useAuth();
  const query = useListMyJobs({
    query: {
      enabled: auth.isAuthenticated && auth.user?.role === 'technician',
      refetchInterval: 10_000,
    },
  });
  if (auth.isLoading) return <main className="auth-page"><section className="auth-card" role="status">Checking your sign-in…</section></main>;
  if (!auth.isAuthenticated) return <SignInGate title="Sign in to view your jobs" text="Incoming quote requests are available only to the technician account that owns the profile." returnTo="/bookings" />;
  if (auth.user?.role !== 'technician') return <main className="auth-page"><section className="auth-card" role="alert">
    <BrandLogo className="auth-brand-logo" /><div className="auth-icon"><CircleAlert size={20} /></div>
    <p className="eyebrow">Technician accounts only</p><h1>Incoming jobs are for technicians</h1>
    <p>Client accounts can follow their quote requests from My requests.</p><Link className="auth-back-link" href="/my-requests">Go to My requests</Link>
  </section></main>;

  return <main className="directory my-requests-page">
    <section className="my-requests-heading">
      <div><p className="eyebrow">INCOMING WORK</p><h1>Bookings</h1><p>Review quote requests sent to your technician profile and update each job’s status.</p></div>
      <Link href="/my-profile" className="nav-cta">Edit my profile</Link>
    </section>
    {query.isLoading ? <div className="my-request-state" role="status">Loading incoming requests…</div> :
      query.isError ? <div className="my-request-state" role="alert"><CircleAlert size={20} /><p>Your incoming requests could not load.</p><button type="button" className="retry-button" onClick={() => void query.refetch()}><RefreshCw size={15} /> Try again</button></div> :
      !query.data?.length ? <div className="my-request-state"><CalendarDays size={20} /><h2>No incoming requests yet</h2><p>When a client requests a quote from your verified profile, it will appear here.</p><Link href="/my-profile" className="nav-cta">View my profile</Link></div> :
      <div className="my-request-list">{query.data.map((job: TechnicianJob) => <article className="my-request-card" key={job.id} data-testid={`my-job-${job.id}`}>
        <div className="my-request-top">
          <div><p className="eyebrow">{job.service || 'Booking'} · #{job.id}</p><h2>{job.clientFirstName}</h2><p className="my-request-zone"><MapPin size={13} /> {job.zone}</p></div>
          <span className={statusPillClass(job.status)}>{job.status}</span>
        </div>
        <p className="my-request-description">{job.repairDescription}</p>
        <div className="my-request-details"><span><CalendarDays size={13} /> Preferred {dateLabel(job.preferredDate)}{job.preferredTime ? ` at ${job.preferredTime}` : ' · Flexible time'}</span><span>Received {dateLabel(job.createdAt)}</span></div>
        <BookingActions job={job} incoming />
      </article>)}</div>}
  </main>;
}

function PrivateRating() {
  const auth = useAuth();
  const token = new URLSearchParams(window.location.search).get('token') ?? '';
  const hasToken = token.length >= 40 && token.length <= 60;
  const returnTo = `${window.location.pathname}${window.location.search}`;
  const query = useGetRatingDetails({ token: hasToken ? token : '' }, {
    query: { enabled: hasToken && auth.isAuthenticated && auth.user?.role != null, queryKey: getGetRatingDetailsQueryKey({ token: hasToken ? token : '' }), retry: 1 },
  });
  const submitRating = useSubmitRating();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const details = query.data;
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (stars < 1 || stars > 5) { setError('Choose a star rating before submitting.'); return; }
    if (!comment.trim() || comment.trim().length > 200) { setError('Add a comment of up to 200 characters.'); return; }
    setError('');
    const input: RatingInput = { stars, comment: comment.trim() };
    try {
      await submitRating.mutateAsync({ data: input, params: { token } });
      await query.refetch();
    } catch (error) {
      setError(serverValidationMessage(error, 'Your rating could not be sent. Please try again.'));
    }
  };

  if (auth.isLoading) return <main className="rating-page"><BrandLogo className="rating-brand-logo" /><section className="rating-card" role="status"><div className="rating-lock"><LockKeyhole size={19} /></div><RatingState title="Checking your sign-in" text="Your private rating is available to the account that made the request." testId="rating-auth-loading" /></section></main>;
  if (!auth.isAuthenticated) return <SignInGate title="Sign in to continue" text="Only the client who made this request can view or submit its rating." returnTo={returnTo} />;

  return <main className="rating-page">
    <BrandLogo className="rating-brand-logo" />
    <section className="rating-card" aria-labelledby="rating-heading">
      <div className="rating-lock"><LockKeyhole size={19} /></div>
      <p className="eyebrow">Private customer feedback</p>
      {!hasToken ? <RatingState title="This link doesn’t look right" text="Check that you opened the complete private link from your request confirmation." testId="rating-invalid-link" /> :
      query.isLoading ? <div className="rating-loading" role="status" data-testid="rating-loading"><div className="skeleton skeleton-line" /><div className="skeleton skeleton-line short" /><div className="skeleton rating-skeleton" /></div> :
      query.isError ? (Number((query.error as { status?: number } | null)?.status) === 403
        ? <RatingState title="This request belongs to another account" text="Sign in with the account that submitted the quote request." testId="rating-wrong-account" action={<button className="retry-button" type="button" onClick={() => auth.logout(returnTo)} data-testid="button-switch-rating-account"><LogOut size={14} /> Sign out to switch accounts</button>} />
        : Number((query.error as { status?: number } | null)?.status) === 404
        ? <RatingState title="This private link isn’t available" text="It may be invalid or no longer active. Check that you opened the complete link from your request confirmation." testId="rating-invalid-link" />
        : <RatingState title="We couldn’t open this link" text="There may be a connection issue. Try loading it again." testId="rating-api-error" action={<button className="retry-button" type="button" onClick={() => query.refetch()} data-testid="button-retry-rating">Try again</button>} />) :
      !details ? <RatingState title="This private link isn’t available" text="Check the link and try again." testId="rating-invalid-link" /> :
      details.rating ? <div className="rating-result" data-testid="rating-already-submitted"><span className="quote-success-icon"><Check size={24} /></span><h1 id="rating-heading">Thank you for sharing.</h1><p>Your {details.rating.stars}-star rating has been saved. Your feedback helps neighbors choose with confidence.</p><div className="submitted-rating"><span className="comment-stars">{Array.from({ length: details.rating.stars }, (_, index) => <Star key={index} size={14} fill="currentColor" />)}</span><span>{details.rating.comment}</span></div></div> :
      details.requestStatus !== 'Completed' ? <div data-testid="rating-waiting"><span className="waiting-icon"><Clock3 size={22} /></span><h1 id="rating-heading">A little later, please.</h1><p>Once your {displayTrade(details.technicianTrade).toLocaleLowerCase('en-US')} work with {details.technicianFirstName} is marked complete, you can leave a rating here.</p><div className="request-state"><span>Request status</span><strong>{details.requestStatus}</strong></div><p className="rating-date">Preferred date · {dateLabel(details.preferredDate)}</p></div> :
      <div data-testid="rating-form-ready">
        <h1 id="rating-heading">How did it go with {details.technicianFirstName}?</h1>
        <p className="rating-intro">Your honest feedback helps people nearby choose a technician with confidence.</p>
        <p className="rating-date">{displayTrade(details.technicianTrade)} · Preferred date {dateLabel(details.preferredDate)}</p>
        <form onSubmit={(event) => void submit(event)} className="rating-form" noValidate>
          <fieldset className="star-picker"><legend>Your rating</legend><div role="radiogroup" aria-label="Choose a rating from one to five stars">{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" role="radio" aria-checked={stars === value} aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`} className={`star-choice ${stars >= value ? 'selected' : ''}`} onClick={() => { setStars(value); setError(''); }} data-testid={`rating-star-${value}`}><Star size={30} fill={stars >= value ? 'currentColor' : 'none'} /></button>)}</div></fieldset>
          <label className="rating-comment-label" htmlFor="rating-comment">What would you like others to know?<textarea id="rating-comment" value={comment} onChange={(event) => { setComment(event.target.value.slice(0, 200)); setError(''); }} maxLength={200} placeholder="Share a little about the work and your experience." data-testid="input-rating-comment" /></label>
          <div className="rating-form-foot"><span>{comment.length} / 200</span><span>Only customers with this private link can rate.</span></div>
          {error && <p className="quote-error" role="alert" data-testid="rating-submit-error">{error}</p>}
          {submitRating.isError && !error && <p className="quote-error" role="alert">Something went wrong while sending your rating.</p>}
          <button className="quote-submit" type="submit" disabled={submitRating.isPending} data-testid="button-submit-rating">{submitRating.isPending ? 'Sending your rating…' : 'Send my rating'}</button>
        </form>
      </div>}
      <p className="rating-privacy"><ShieldCheck size={14} /> Your feedback is tied to a completed request.</p>
    </section>
  </main>;
}

function RatingState({ title, text, testId, action }: { title: string; text: string; testId: string; action?: ReactNode }) {
  return <div className="rating-state" data-testid={testId} role={testId.includes('error') ? 'alert' : undefined}><h1 id="rating-heading">{title}</h1><p>{text}</p>{action}</div>;
}

function AccountRoleSelection({ returnTo }: { returnTo: string }) {
  const auth = useAuth();
  const [, setLocation] = useLocation();
  const [saving, setSaving] = useState<'client' | 'technician' | null>(null);
  const [error, setError] = useState('');

  const choose = async (role: 'client' | 'technician') => {
    setSaving(role);
    setError('');
    try {
      const response = await fetch('/api/auth/role', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(body?.error || 'Your account type could not be saved. Please try again.');
      }
      await auth.refreshUser();
      const target = returnTo === '/account' ? (role === 'technician' ? '/my-profile' : '/') : role === 'technician'
        ? (['/', '/my-jobs'].includes(returnTo) ? '/my-profile' : returnTo)
        : (['/registro', '/my-profile', '/my-jobs', '/bookings'].includes(returnTo) ? '/' : returnTo);
      setLocation(target);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Your account type could not be saved. Please try again.');
    } finally {
      setSaving(null);
    }
  };

  return <main className="role-page">
    <section className="role-card" aria-labelledby="role-title">
      <BrandLogo className="role-brand-logo" />
      <p className="eyebrow">Welcome to iChamba</p>
      <h1 id="role-title">How will you use iChamba?</h1>
      <p>Choose the account type that matches what you need.</p>
      <div className="role-options">
        <button type="button" className="role-option" disabled={saving !== null} onClick={() => void choose('client')} data-testid="button-role-client">
          <span className="role-option-title">I need a technician</span>
          <span>Compare local profiles, request quotes, and track your repairs.</span>
          {saving === 'client' && <small>Saving…</small>}
        </button>
        <button type="button" className="role-option" disabled={saving !== null} onClick={() => void choose('technician')} data-testid="button-role-technician">
          <span className="role-option-title">I offer my services</span>
          <span>Offer your services, manage incoming jobs, and hire other technicians.</span>
          {saving === 'technician' && <small>Saving…</small>}
        </button>
      </div>
      {error && <p className="role-error" role="alert" data-testid="role-error">{error}</p>}
    </section>
  </main>;
}

function Router() {
  const [location] = useLocation();
  const auth = useAuth();
  const [tradeFilter, setTradeFilter] = useState<TradeFilter>('All');
  if (location === '/login') {
    return <RoutedErrorBoundary><LoginPage /></RoutedErrorBoundary>;
  }
  if (auth.isAuthenticated && auth.user?.role == null && location !== '/admin' && location !== '/') {
    return <RoutedErrorBoundary><AccountRoleSelection returnTo={location} /></RoutedErrorBoundary>;
  }
  return <TradeFilterContext.Provider value={{ tradeFilter, setTradeFilter }}>
    <RoutedErrorBoundary>
      {location !== '/admin' && location !== '/rate' && <Header />}
      <Switch>
        <Route path="/" component={Directory} />
        <Route path="/account">{!auth.isLoading && <Redirect to="/" />}</Route>
        <Route path="/request/:id">{params => <ResumeRequest id={Number(params.id)} />}</Route>
        <Route path="/registro"><Registration /></Route>
        <Route path="/my-profile"><Registration /></Route>
        <Route path="/rate" component={PrivateRating} />
        <Route path="/my-requests" component={MyRequests} />
        <Route path="/my-jobs"><Redirect to="/bookings" /></Route>
        <Route path="/bookings" component={MyJobs} />
        <Route path="/messages/:id?">{params => auth.isLoading ? null : auth.isAuthenticated ? <Messages id={params.id} /> : <SignInGate title="Sign in to view messages" text="Your conversations are private." returnTo={location} />}</Route>
        <Route path="/admin" component={AdminRoute} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  </TradeFilterContext.Provider>;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function AdminRoute() {
  const auth = useAuth();
  if (auth.isLoading) return <main className="auth-page"><section className="auth-card" role="status"><BrandLogo className="auth-brand-logo" />Checking your sign-in…</section></main>;
  if (!auth.isAuthenticated) return <SignInGate
    title="Sign in to open operations"
    text="This area is restricted to the authorized iChamba administrator."
    returnTo="/admin"
  />;
  if (!auth.user?.isAdmin) {
    return <main className="auth-page"><section className="auth-card access-denied" role="alert">
      <BrandLogo className="auth-brand-logo" />
      <div className="auth-icon"><CircleAlert size={20} /></div>
      <p className="eyebrow">Restricted area</p>
      <h1>Access denied</h1>
      <p>This account is not authorized to open iChamba operations.</p>
      <button type="button" className="quote-submit" onClick={() => auth.logout('/admin')} data-testid="button-switch-admin-account"><LogOut size={15} /> Sign out to switch accounts</button>
      <Link className="auth-back-link" href="/">Return to the public directory</Link>
    </section></main>;
  }
  return <Suspense fallback={<main className="admin-page"><div className="admin-state" role="status">Loading operations…</div></main>}><Admin /></Suspense>;
}

function App() {
  return <QueryClientProvider client={queryClient}>
    <AuthProvider basePath={import.meta.env.BASE_URL}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <div className="site-shell"><Router /></div>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>;
}

export default App;
