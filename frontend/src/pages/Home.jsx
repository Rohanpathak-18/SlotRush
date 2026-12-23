import { ArrowRight, CalendarDays, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth';

const highlights = [
  {
    icon: CalendarDays,
    title: 'Find your next thing',
    text: 'Discover events and experiences worth making time for.',
  },
  {
    icon: ShieldCheck,
    title: 'Book with confidence',
    text: 'A clear, secure way to reserve your place.',
  },
  {
    icon: Sparkles,
    title: 'Keep it simple',
    text: 'Your plans and bookings, all together in one place.',
  },
];

export default function Home() {
  const { status, user } = useAuth();

  return (
    <div className="home-page">
      <section className="hero-section content-shell">
        <div className="hero-copy">
          <span className="eyebrow">
            <span className="eyebrow-dot" /> Make your time count
          </span>
          <h1>
            Good plans start with <span>one spot.</span>
          </h1>
          <p className="hero-description">
            Find the experiences you love and book your place with confidence. Your next favorite
            day is closer than you think.
          </p>
          <div className="hero-actions">
            {user ? (
              <Link className="button" to="/dashboard">
                Go to your dashboard <ArrowRight size={17} />
              </Link>
            ) : status !== 'loading' ? (
              <>
                <Link className="button" to="/signup">
                  Get started <ArrowRight size={17} />
                </Link>
                <Link className="text-link" to="/events">
                  Explore events
                </Link>
                <Link className="text-link" to="/login">
                  I already have an account
                </Link>
              </>
            ) : (
              <span className="loading-copy" role="status">
                Checking your session…
              </span>
            )}
          </div>
          <div className="hero-note">
            <span className="note-check">✓</span> Simple, secure booking for the moments that matter
          </div>
        </div>
        <div className="hero-art" aria-label="A calendar card with a confirmed booking" role="img">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="booking-preview">
            <div className="preview-top">
              <span className="preview-icon">
                <CalendarDays size={20} />
              </span>
              <span className="preview-status">Confirmed</span>
            </div>
            <p className="preview-label">YOUR NEXT PLAN</p>
            <h2>
              Make it a day
              <br />
              to remember.
            </h2>
            <div className="preview-divider" />
            <div className="preview-bottom">
              <span className="preview-date">
                SLOT<span>RUSH</span>
              </span>
              <span className="preview-arrow">
                <ArrowRight size={18} />
              </span>
            </div>
          </div>
          <div className="floating-spark" aria-hidden="true">
            ✦
          </div>
        </div>
      </section>
      <section className="benefit-section">
        <div className="content-shell benefit-grid">
          {highlights.map(({ icon: Icon, title, text }) => (
            <article className="benefit-card" key={title}>
              <span className="benefit-icon">
                <Icon size={20} strokeWidth={1.8} />
              </span>
              <h2>{title}</h2>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
