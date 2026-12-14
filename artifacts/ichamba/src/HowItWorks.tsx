import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowRight, BadgeCheck, Check, Droplets, MapPin, Star, Zap } from 'lucide-react';
import './how-it-works.css';

function Portrait({ trade }: { trade: 'plumbing' | 'electrical' }) {
  return <img width="48" height="48" alt="" src={`${import.meta.env.BASE_URL}api/storage/public-objects/ichamba-demo-${trade}-1.jpg`} />;
}

const clientSteps = [
  {
    title: 'Find your technician',
    text: 'Filter by service and neighborhood, then compare prices, reviews and completed jobs side by side.',
    screen: <div className="mini-search">
      <div className="mini-chips"><span><Droplets size={13}/> Plumbing</span><span><MapPin size={13}/> Thabor</span></div>
      <div className="mini-person"><Portrait trade="plumbing"/><div><strong>Diego R.</strong><div className="mini-rating"><Star size={13} fill="currentColor"/> 4.9 · 51 chambas</div></div></div>
      <div className="mini-price"><span><BadgeCheck size={13}/> Verified</span><b>from €45</b></div>
    </div>,
  },
  {
    title: 'Get a quote first',
    text: 'Describe the job and get a clear price before anyone comes. No surprises at the door.',
    screen: <div className="mini-chat">
      <span>My kitchen sink is leaking. Saturday morning?</span>
      <span>Yes, 10:00 works. Here is my quote:</span>
      <b>Sink repair, parts included — €65</b>
    </div>,
  },
  {
    title: 'Get it done and rate',
    text: 'Pay the technician directly, then leave a review that helps your neighbors choose.',
    screen: <div className="mini-success">
      <Check size={32}/><strong>Job completed</strong>
      <div>{[1,2,3,4,5].map(n => <Star key={n} size={19} fill="currentColor"/>)}</div>
      <em>“On time, and the sink is dry!”</em>
    </div>,
  },
];

const technicianSteps = [
  {
    title: 'Create your profile',
    text: 'Add your photo, trade, neighborhood and starting price. Free, and you set your own rates.',
    screen: <div className="mini-profile">
      <Portrait trade="electrical"/><strong>Electrical · Villejean</strong><span>12 years experience</span><b>from €50</b>
    </div>,
  },
  {
    title: 'Get verified',
    text: 'The verified badge tells clients they can trust you, and puts you ahead in search results.',
    screen: <div className="mini-success"><Check size={48}/><strong>Profile verified</strong></div>,
  },
  {
    title: 'Hay chamba',
    text: 'Receive requests from clients near you every month, not only when word of mouth works.',
    screen: <div className="mini-requests">
      <strong>New job requests</strong>
      <span><Zap size={15}/> Light fixture · Villejean</span>
      <span><Zap size={15}/> New outlet · Centre</span>
    </div>,
  },
];

export default function HowItWorks({ clientOnly }: { clientOnly: boolean }) {
  const [showOffer, setOffering] = useState(false);
  const offering = !clientOnly && showOffer;
  const steps = offering ? technicianSteps : clientSteps;
  return <section className="how-it-works" aria-labelledby="how-it-works-heading" data-testid="section-how-it-works">
    <header>
      <div>
        <h2 id="how-it-works-heading">How iChamba works</h2>
        <p>From a leaking tap to a job well done, in three steps and with the price agreed before anyone rings your bell.</p>
      </div>
      {!clientOnly && <div className="how-toggle" role="group" aria-label="Choose how to use iChamba">
        <button type="button" aria-pressed={!offering} onClick={() => setOffering(false)}>I need a technician</button>
        <button type="button" aria-pressed={offering} onClick={() => setOffering(true)}>I offer my services</button>
      </div>}
    </header>
    <ol aria-live="polite">
      {steps.map(({title, text, screen}, i) => <li key={title} data-testid={`how-step-${i+1}`}>
        <div className="how-stage">
          <span aria-hidden="true">{i+1}</span>
          <div className="how-screen">{screen}</div>
        </div>
        <h3>{title}</h3><p>{text}</p>
      </li>)}
    </ol>
    <div className="how-trust">
      <span>Verified technicians</span><span>Prices before the visit</span><span>Reviews from past jobs</span>
      {offering ? <Link href="/registro">Create my technician profile <ArrowRight size={17}/></Link> :
        <button type="button" onClick={() => document.getElementById('technician-directory')?.scrollIntoView()}>Find a technician <ArrowRight size={17}/></button>}
    </div>
  </section>;
}
