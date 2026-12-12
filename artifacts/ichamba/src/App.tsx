import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, CircleAlert, MapPin, Search, ShieldCheck, Wrench } from 'lucide-react';
import {
  getHealthCheckQueryKey,
  getListTechniciansQueryKey,
  useCreateTechnician,
  useHealthCheck,
  useListTechnicians,
} from '@workspace/api-client-react';
import type { Technician, TechnicianInput, Trade } from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

const queryClient = new QueryClient();
const trades: Trade[] = ['Albañilería', 'Plomería', 'Electricidad', 'Pintura', 'Carpintería', 'Reparaciones generales'];
const money = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });

function Header() {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="brand" data-testid="link-home">
          <span className="brand-mark" aria-hidden="true">i</span><span>iChamba</span>
        </Link>
        <nav className="nav-actions" aria-label="Navegación principal">
          <Link href="/" className="nav-link" data-testid="link-directory">Encontrar técnico</Link>
          <Link href="/registro" className="nav-cta" data-testid="link-register">Ofrece tus servicios</Link>
        </nav>
      </div>
    </header>
  );
}

function tradeClass(trade: string) {
  if (trade === 'Plomería') return 'plomeria';
  if (trade === 'Electricidad') return 'electricidad';
  if (trade === 'Pintura') return 'pintura';
  if (trade === 'Carpintería') return 'carpinteria';
  if (trade === 'Reparaciones generales') return 'reparaciones';
  return '';
}

function TechnicianCard({ technician, index }: { technician: Technician; index: number }) {
  const initials = technician.firstName.trim().slice(0, 1).toLocaleUpperCase('es-MX');
  return (
    <article className="tech-card" style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }} data-testid={`card-technician-${technician.id}`}>
      <div className={`portrait ${tradeClass(technician.trade)}`} aria-hidden="true">
        <span className="portrait-label">{technician.trade}</span>
        <span className="portrait-person">{initials}</span>
      </div>
      <div className="card-meta">
        <div>
          <h2 className="card-name" data-testid={`text-technician-name-${technician.id}`}>{technician.firstName}</h2>
          <p className="card-zone"><MapPin size={13} aria-hidden="true" /> {technician.zone}</p>
        </div>
      <div className="card-price">Desde <strong>{money.format(technician.startingPriceMxn)} MXN</strong></div>
      </div>
      <p className="card-trade">{technician.trade}</p>
      <p className="card-description">{technician.description}</p>
      <div className="card-experience"><Wrench size={14} aria-hidden="true" /> {technician.yearsExperience} {technician.yearsExperience === 1 ? 'año' : 'años'} de experiencia</div>
    </article>
  );
}

function TechnicianSkeleton() {
  return <div className="skeleton-card" aria-hidden="true"><div className="skeleton skeleton-portrait" /><div className="skeleton skeleton-line" /><div className="skeleton skeleton-line short" /></div>;
}

function Directory() {
  const query = useListTechnicians();
  const health = useHealthCheck({ query: { queryKey: getHealthCheckQueryKey(), retry: 1 } });
  const [tradeFilter, setTradeFilter] = useState('Todos');
  const [searchText, setSearchText] = useState('');
  const technicians = query.data ?? [];
  const filtered = useMemo(() => {
    const normalized = searchText.trim().toLocaleLowerCase('es-MX');
    return technicians.filter((person) => {
      const byTrade = tradeFilter === 'Todos' || person.trade === tradeFilter;
      const bySearch = !normalized || `${person.firstName} ${person.trade} ${person.zone} ${person.description}`.toLocaleLowerCase('es-MX').includes(normalized);
      return byTrade && bySearch;
    });
  }, [technicians, tradeFilter, searchText]);

  return (
    <main className="directory">
      <section className="intro">
        <div>
          <p className="eyebrow">Tu hogar, en buenas manos</p>
          <h1>Arreglos de casa.<br />Gente de confianza.</h1>
          <p className="intro-copy">Encuentra a quien sabe resolverlo. Conoce su experiencia y el precio inicial de una visita antes de elegir.</p>
        </div>
        <div className="trust-note"><span className="trust-icon"><ShieldCheck size={15} /></span><span>Perfiles claros. Precios sin sorpresas.</span></div>
      </section>
      <section className="filters" aria-label="Filtros de técnicos">
        <div className="trade-filters" role="group" aria-label="Filtrar por oficio">
          {['Todos', ...trades].map((trade) => <button key={trade} className={`filter-chip ${tradeFilter === trade ? 'active' : ''}`} onClick={() => setTradeFilter(trade)} aria-pressed={tradeFilter === trade} data-testid={`filter-${trade.toLocaleLowerCase('es-MX').replaceAll(' ', '-')}`}>{trade}</button>)}
        </div>
        <label className="search-box">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Buscar por nombre, oficio o zona</span>
          <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Nombre, oficio o zona" data-testid="input-search" />
        </label>
      </section>
      <p className="results-line" data-testid="text-results-count">
        {query.isLoading ? 'Buscando técnicos cerca de ti…' : `${filtered.length} ${filtered.length === 1 ? 'técnico disponible' : 'técnicos disponibles'}`}
      </p>
      {query.isLoading ? (
        <div className="tech-grid" aria-label="Cargando técnicos">{[0, 1, 2, 3, 4, 5].map((item) => <TechnicianSkeleton key={item} />)}</div>
      ) : query.isError ? (
        <div className="state-panel" role="alert">
          <span className="state-icon"><CircleAlert size={21} /></span>
          <h2>No pudimos cargar los perfiles</h2>
          <p>Revisa tu conexión e inténtalo de nuevo. Tus búsquedas te esperan.</p>
          <button className="retry-button" onClick={() => query.refetch()} data-testid="button-retry">Volver a intentar</button>
        </div>
      ) : technicians.length === 0 ? (
        <div className="state-panel">
          <span className="state-icon"><Wrench size={20} /></span>
          <h2>Estamos empezando por tu zona</h2>
          <p>Aún no hay perfiles publicados. Si haces trabajos en casa, puedes ser de los primeros en registrarte.</p>
          <Link href="/registro" className="nav-cta" data-testid="link-empty-register">Registrar mi perfil</Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="state-panel">
          <span className="state-icon"><Search size={20} /></span>
          <h2>No encontramos coincidencias</h2>
          <p>Prueba con otro oficio, nombre o zona, o quita algunos filtros.</p>
          <button className="retry-button" onClick={() => { setTradeFilter('Todos'); setSearchText(''); }} data-testid="button-clear-filters">Limpiar filtros</button>
        </div>
      ) : (
        <div className="tech-grid" aria-live="polite">{filtered.map((technician, index) => <TechnicianCard key={technician.id} technician={technician} index={index} />)}</div>
      )}
      <footer className="directory-footer">
        <span>iChamba · Oficios de confianza, cerca de casa.</span>
        <span>{health.data?.status === 'ok' ? 'Servicio disponible' : 'Hecho para la vida de barrio'} · <Link href="/registro">¿Eres técnico? Regístrate</Link></span>
      </footer>
    </main>
  );
}

type FormValues = {
  firstName: string;
  trade: Trade | '';
  zone: string;
  whatsappPhone: string;
  yearsExperience: string;
  startingPriceMxn: string;
  description: string;
};

const questions = [
  { label: '¿Cómo te llamas?', hint: 'Solo tu nombre de pila. Así te conocerán tus clientes.', field: 'firstName' },
  { label: '¿Cuál es tu oficio principal?', hint: 'Elige el servicio que mejor describe lo que haces.', field: 'trade' },
  { label: '¿En qué zona trabajas?', hint: 'Colonia, municipio o alcaldía. Sé tan específico como quieras.', field: 'zone' },
  { label: '¿A qué número te pueden escribir?', hint: 'Usaremos WhatsApp para que las personas contacten contigo. No se mostrará en el directorio.', field: 'whatsappPhone' },
  { label: '¿Cuántos años llevas en el oficio?', hint: 'Cuenta tu experiencia total, no solo desde que trabajas por tu cuenta.', field: 'yearsExperience' },
  { label: '¿Cuál es tu precio inicial?', hint: 'El costo mínimo de una visita o trabajo sencillo, en pesos mexicanos.', field: 'startingPriceMxn' },
  { label: 'Cuéntanos un poco de tu trabajo', hint: '¿Qué reparas? ¿Qué pueden esperar las personas al trabajar contigo? (Máximo 280 caracteres)', field: 'description' },
  { label: 'Así se verá tu perfil', hint: 'Revisa que todo esté bien antes de publicarlo.', field: 'review' },
] as const;

const emptyValues: FormValues = { firstName: '', trade: '', zone: '', whatsappPhone: '', yearsExperience: '', startingPriceMxn: '', description: '' };

function validateStep(step: number, values: FormValues): string {
  switch (step) {
    case 0: return values.firstName.trim().length < 2 ? 'Escribe al menos 2 caracteres para tu nombre.' : values.firstName.trim().length > 80 ? 'El nombre debe tener 80 caracteres o menos.' : '';
    case 1: return values.trade ? '' : 'Elige el oficio que mejor te representa.';
    case 2: return values.zone.trim().length < 3 ? 'Escribe una zona de al menos 3 caracteres.' : values.zone.trim().length > 120 ? 'La zona debe tener 120 caracteres o menos.' : '';
    case 3: return /^[+]?[\d\s()-]{10,20}$/.test(values.whatsappPhone.trim()) ? '' : 'Escribe un número válido de 10 a 20 caracteres.';
    case 4: return values.yearsExperience !== '' && Number.isInteger(Number(values.yearsExperience)) && Number(values.yearsExperience) >= 0 && Number(values.yearsExperience) <= 70 ? '' : 'Ingresa un número entero entre 0 y 70 años.';
    case 5: return values.startingPriceMxn !== '' && Number.isInteger(Number(values.startingPriceMxn)) && Number(values.startingPriceMxn) >= 1 && Number(values.startingPriceMxn) <= 1000000 ? '' : 'Ingresa un precio entero entre $1 y $1,000,000 MXN.';
    case 6: return values.description.trim().length === 0 ? 'Cuéntanos brevemente qué tipo de trabajo realizas.' : values.description.trim().length > 280 ? 'Tu descripción debe tener 280 caracteres o menos.' : '';
    default: return '';
  }
}

function Registration() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<FormValues>(emptyValues);
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);
  const createTechnician = useCreateTechnician();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const update = (field: keyof FormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (error) setError('');
  };

  const submit = async () => {
    const validation = validateStep(6, values);
    if (validation) { setError(validation); setStep(6); return; }
    const input: TechnicianInput = {
      firstName: values.firstName.trim(),
      trade: values.trade as Trade,
      zone: values.zone.trim(),
      whatsappPhone: values.whatsappPhone.trim(),
      yearsExperience: Number(values.yearsExperience),
      startingPriceMxn: Number(values.startingPriceMxn),
      description: values.description.trim(),
    };
    try {
      await createTechnician.mutateAsync({ data: input });
      await queryClient.invalidateQueries({ queryKey: getListTechniciansQueryKey() });
      setFinished(true);
    } catch {
      setError('No pudimos guardar tu perfil. Revisa tu conexión e inténtalo de nuevo.');
    }
  };

  const advance = (event?: FormEvent) => {
    event?.preventDefault();
    if (step < 7) {
      const validation = validateStep(step, values);
      if (validation) { setError(validation); return; }
      setError('');
      setStep((current) => current + 1);
    } else {
      void submit();
    }
  };

  if (finished) return <section className="success-view">
    <div className="success-inner">
      <span className="success-mark"><Check size={32} strokeWidth={2.5} /></span>
      <p className="eyebrow">Ya eres parte de iChamba</p>
      <h1>Gracias, {values.firstName.trim()}.</h1>
      <p>Tu perfil quedó registrado. Muy pronto, alguien de tu zona podrá encontrarte para ese trabajo que necesita resolver.</p>
      <div className="success-actions">
        <Link href="/" data-testid="link-thank-you-directory">Ver el directorio</Link>
        <Link href="/" className="secondary" data-testid="link-thank-you-home">Volver al inicio</Link>
      </div>
    </div>
  </section>;

  const question = questions[step];
  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    advance();
  };
  const handleFormKeyDown = (event: React.KeyboardEvent<HTMLFormElement>) => {
    const target = event.target as HTMLElement;
    const selectingTrade = step === 1 && target instanceof HTMLButtonElement && target.type === 'button' && !values.trade;
    if (event.key === 'Enter' && !event.shiftKey && target.tagName !== 'TEXTAREA' && !selectingTrade && step < 7) {
      event.preventDefault();
      advance();
    }
  };
  const isReview = step === 7;

  return <main className="signup-wrap">
    <section className="signup-card" aria-labelledby="registration-title">
      <div className="signup-top"><span>Registro de técnico</span><span>Paso {step + 1} de {questions.length}</span></div>
      <div className="progress-track" aria-label={`Progreso: ${Math.round(((step + 1) / questions.length) * 100)}%`}><div className="progress-fill" style={{ width: `${((step + 1) / questions.length) * 100}%` }} /></div>
      <form onSubmit={handleFormSubmit} onKeyDown={handleFormKeyDown} noValidate>
        <div key={step} className="question-content">
        <p className="question-kicker">{String(step + 1).padStart(2, '0')} <span aria-hidden="true">/</span> 08</p>
        <h1 className="question-title" id="registration-title">{question.label}</h1>
        <p className="question-help">{question.hint}</p>
        {step === 0 && <div><label className="sr-only" htmlFor="first-name">Tu nombre</label><input autoFocus id="first-name" className="answer-input" value={values.firstName} onChange={(event) => update('firstName', event.target.value)} placeholder="Escribe tu nombre…" maxLength={80} data-testid="input-first-name" /></div>}
        {step === 1 && <div className="trade-options" role="group" aria-label="Selecciona tu oficio">{trades.map((trade, index) => <button key={trade} type="button" className={`trade-option ${values.trade === trade ? 'selected' : ''}`} onClick={() => { update('trade', trade); setError(''); }} aria-pressed={values.trade === trade} data-testid={`option-trade-${index}`}><span>{trade}</span><span className="option-number">{String(index + 1).padStart(2, '0')}</span></button>)}</div>}
        {step === 2 && <div><label className="sr-only" htmlFor="zone">Tu zona de trabajo</label><input autoFocus id="zone" className="answer-input" value={values.zone} onChange={(event) => update('zone', event.target.value)} placeholder="Ej. Coyoacán, CDMX" maxLength={120} data-testid="input-zone" /></div>}
        {step === 3 && <div><label className="sr-only" htmlFor="whatsapp">Número de WhatsApp</label><input autoFocus id="whatsapp" className="answer-input" type="tel" inputMode="tel" value={values.whatsappPhone} onChange={(event) => update('whatsappPhone', event.target.value)} placeholder="55 1234 5678" maxLength={20} data-testid="input-whatsapp" /></div>}
        {step === 4 && <div><label className="sr-only" htmlFor="experience">Años de experiencia</label><input autoFocus id="experience" className="answer-input" type="number" min="0" max="70" step="1" value={values.yearsExperience} onChange={(event) => update('yearsExperience', event.target.value)} placeholder="Ej. 8" data-testid="input-experience" /><span className="question-help">años</span></div>}
        {step === 5 && <div><label className="sr-only" htmlFor="price">Precio inicial en pesos mexicanos</label><input autoFocus id="price" className="answer-input" type="number" min="1" max="1000000" step="1" value={values.startingPriceMxn} onChange={(event) => update('startingPriceMxn', event.target.value)} placeholder="Ej. 350" data-testid="input-price" /><span className="question-help">MXN</span></div>}
        {step === 6 && <div><label className="sr-only" htmlFor="description">Descripción de tu trabajo</label><textarea autoFocus id="description" className="answer-input answer-textarea" value={values.description} onChange={(event) => update('description', event.target.value)} placeholder="Me especializo en…" maxLength={280} data-testid="input-description" /><div className="question-help">{values.description.length} / 280 caracteres</div></div>}
        {isReview && <div className="review-box">
          <ReviewRow label="Nombre" value={values.firstName.trim()} />
          <ReviewRow label="Oficio" value={values.trade} />
          <ReviewRow label="Zona" value={values.zone.trim()} />
          <ReviewRow label="WhatsApp" value={values.whatsappPhone.trim()} />
          <ReviewRow label="Experiencia" value={`${values.yearsExperience} ${Number(values.yearsExperience) === 1 ? 'año' : 'años'}`} />
          <ReviewRow label="Precio inicial" value={`${money.format(Number(values.startingPriceMxn))} MXN`} />
          <ReviewRow label="Sobre tu trabajo" value={values.description.trim() || 'Sin descripción'} />
        </div>}
        {error && <p className="step-error" role="alert" data-testid="text-form-error">{error}</p>}
        {createTechnician.isError && !error && <p className="step-error" role="alert">Ocurrió un problema al guardar tu perfil.</p>}
        <div className="step-actions">
          {step > 0 && <button type="button" className="back-button" onClick={() => { setError(''); setStep((current) => current - 1); }} data-testid="button-previous"><ChevronLeft size={16} /> Anterior</button>}
          <button type="submit" className="continue-button" disabled={createTechnician.isPending} data-testid={isReview ? 'button-publish' : 'button-continue'}>
            {createTechnician.isPending ? 'Guardando…' : isReview ? 'Publicar mi perfil' : 'Continuar'} {!isReview && !createTechnician.isPending && <ChevronRight size={16} />}
          </button>
          {!isReview && <span className="enter-hint">Presiona Enter ↵</span>}
        </div>
        </div>
      </form>
    </section>
  </main>;
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return <div className="review-row"><span className="review-label">{label}</span><span className="review-value">{value || '—'}</span></div>;
}

function Router() {
  return <RoutedErrorBoundary>
    <Header />
    <Switch>
      <Route path="/" component={Directory} />
      <Route path="/registro" component={Registration} />
      <Route component={NotFound} />
    </Switch>
  </RoutedErrorBoundary>;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <div className="site-shell"><Router /></div>
      </WouterRouter>
      <Toaster />
    </TooltipProvider>
  </QueryClientProvider>;
}

export default App;
