import { ArrowUpRight, CalendarDays, TicketCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <section className="dashboard-page content-shell">
      <div className="dashboard-welcome">
        <span className="eyebrow">YOUR SPACE</span>
        <h1>Good to have you here, {user.name.split(' ')[0]}.</h1>
        <p>Your SlotRush account is ready. We’ll keep your plans together as you book.</p>
      </div>
      <div className="dashboard-grid">
        <article className="dashboard-card dashboard-card-primary">
          <span className="dashboard-card-icon">
            <CalendarDays size={20} />
          </span>
          <span className="form-kicker">DISCOVER</span>
          <h2>Find something worth looking forward to.</h2>
          <p>Explore experiences and save a place for yourself.</p>
          <Link className="dashboard-link" to="/events">
            Browse events <span aria-hidden="true">→</span>
          </Link>
        </article>
        <article className="dashboard-card">
          <span className="dashboard-card-icon">
            <TicketCheck size={20} />
          </span>
          <span className="form-kicker">YOUR BOOKINGS</span>
          <h2>Your next plan will show up here.</h2>
          <p>Once you book an event, your reservation details will be easy to find.</p>
          <Link className="dashboard-link" to="/bookings">
            View my bookings <ArrowUpRight size={16} />
          </Link>
        </article>
      </div>
      <p className="dashboard-note">
        Signed in as <strong>{user.email}</strong>
      </p>
    </section>
  );
}
