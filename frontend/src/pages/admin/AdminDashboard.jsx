import { useCallback, useEffect, useState } from 'react';
import { BarChart3, CalendarDays, CircleDollarSign, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import adminService from '../../services/admin.service';
import { formatDate, formatPrice } from '../../utils/formatDate';

const tabs = ['Overview', 'Events', 'Users', 'Bookings', 'Payments'];
const categories = [
  'music',
  'sports',
  'arts-culture',
  'food-drink',
  'business',
  'community',
  'other',
];

const emptyEvent = {
  title: '',
  description: '',
  category: 'music',
  venue: '',
  city: '',
  startsAt: '',
  totalSlots: 100,
  priceAmount: 0,
  currency: 'INR',
};

export default function AdminDashboard() {
  const [tab, setTab] = useState('Overview');
  const [overview, setOverview] = useState(null);
  const [items, setItems] = useState([]);
  const [eventForm, setEventForm] = useState(emptyEvent);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      setOverview(await adminService.overview());
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTab = useCallback(async () => {
    if (tab === 'Overview') return loadOverview();
    setLoading(true);
    try {
      const result = await {
        Events: adminService.events,
        Users: adminService.users,
        Bookings: adminService.bookings,
        Payments: adminService.payments,
      }[tab]();
      setItems(result.items || []);
    } catch (error) {
      toast.error(error.response?.data?.message || `Could not load ${tab.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [loadOverview, tab]);

  useEffect(() => {
    void loadTab();
  }, [loadTab]);

  async function createEvent(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await adminService.createEvent({
        title: eventForm.title,
        description: eventForm.description,
        category: eventForm.category,
        location: { venue: eventForm.venue, city: eventForm.city },
        startsAt: new Date(eventForm.startsAt).toISOString(),
        totalSlots: Number(eventForm.totalSlots),
        priceAmount: Number(eventForm.priceAmount),
        currency: eventForm.currency,
      });
      setEventForm(emptyEvent);
      toast.success('Event created as a draft.');
      await loadTab();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not create event.');
    } finally {
      setSaving(false);
    }
  }

  async function setRole(user, role) {
    try {
      const updated = await adminService.updateRole(user._id, role);
      setItems((current) => current.map((item) => (item._id === updated._id ? updated : item)));
      toast.success('User role updated.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update user.');
    }
  }

  async function publishEvent(event) {
    try {
      const updated = await adminService.updateEvent(event._id, {
        status: event.status === 'published' ? 'draft' : 'published',
      });
      setItems((current) => current.map((item) => (item._id === updated._id ? updated : item)));
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update event.');
    }
  }

  async function cancelEvent(event) {
    if (!window.confirm(`Cancel “${event.title}”?`)) return;
    try {
      const updated = await adminService.cancelEvent(event._id);
      setItems((current) => current.map((item) => (item._id === updated._id ? updated : item)));
      toast.success('Event cancelled.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not cancel event.');
    }
  }

  return (
    <section className="content-shell admin-page">
      <div className="section-heading-row">
        <div>
          <p className="eyebrow">PLATFORM OPERATIONS</p>
          <h1>Admin dashboard</h1>
          <p>Manage events, users, reservations, and payment activity.</p>
        </div>
      </div>
      <div className="admin-tabs" role="tablist" aria-label="Admin sections">
        {tabs.map((value) => (
          <button
            className={tab === value ? 'admin-tab active' : 'admin-tab'}
            key={value}
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
          >
            {value}
          </button>
        ))}
      </div>
      {loading && (
        <p className="page-message" role="status">
          Loading {tab.toLowerCase()}…
        </p>
      )}
      {!loading && tab === 'Overview' && overview && (
        <>
          <div className="dashboard-grid">
            <Metric
              icon={<Users size={20} />}
              label="Registered users"
              value={overview.totals.users.toLocaleString()}
            />
            <Metric
              icon={<CalendarDays size={20} />}
              label="Events"
              value={overview.totals.events.toLocaleString()}
            />
            <Metric
              icon={<BarChart3 size={20} />}
              label="Bookings"
              value={overview.totals.bookings.toLocaleString()}
            />
            <Metric
              icon={<CircleDollarSign size={20} />}
              label="Captured payments"
              value={overview.payments
                .filter((payment) => payment.status === 'captured')
                .reduce((sum, payment) => sum + payment.count, 0)
                .toLocaleString()}
            />
          </div>
          <div className="admin-panel">
            <h2>Booking status</h2>
            <div className="admin-status-grid">
              {Object.entries(overview.bookingStatuses).map(([status, count]) => (
                <span key={status}>
                  <strong>{count}</strong>
                  {status}
                </span>
              ))}
            </div>
            <h2>Payment totals by currency and status</h2>
            {overview.payments.map((payment) => (
              <p key={`${payment.currency}-${payment.status}`}>
                {payment.currency} · {payment.status}:{' '}
                {formatPrice(payment.amount / 100, payment.currency)} ({payment.count})
              </p>
            ))}
          </div>
        </>
      )}
      {!loading && tab === 'Events' && (
        <>
          <form className="admin-panel admin-event-form" onSubmit={createEvent}>
            <h2>Create an event</h2>
            <div className="admin-form-grid">
              <label>
                Title
                <input
                  required
                  minLength="3"
                  maxLength="120"
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                />
              </label>
              <label>
                Category
                <select
                  value={eventForm.category}
                  onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                >
                  {categories.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Venue
                <input
                  required
                  value={eventForm.venue}
                  onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                />
              </label>
              <label>
                City
                <input
                  required
                  value={eventForm.city}
                  onChange={(e) => setEventForm({ ...eventForm, city: e.target.value })}
                />
              </label>
              <label>
                Starts at
                <input
                  required
                  type="datetime-local"
                  value={eventForm.startsAt}
                  onChange={(e) => setEventForm({ ...eventForm, startsAt: e.target.value })}
                />
              </label>
              <label>
                Slots
                <input
                  required
                  type="number"
                  min="1"
                  value={eventForm.totalSlots}
                  onChange={(e) => setEventForm({ ...eventForm, totalSlots: e.target.value })}
                />
              </label>
              <label>
                Price in paise
                <input
                  required
                  type="number"
                  min="0"
                  value={eventForm.priceAmount}
                  onChange={(e) => setEventForm({ ...eventForm, priceAmount: e.target.value })}
                />
              </label>
            </div>
            <label>
              Description
              <textarea
                required
                minLength="10"
                value={eventForm.description}
                onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
              />
            </label>
            <button className="button" disabled={saving}>
              {saving ? 'Creating…' : 'Create draft'}
            </button>
          </form>
          <div className="admin-record-list">
            {items.map((event) => (
              <article className="admin-record" key={event._id}>
                <div>
                  <strong>{event.title}</strong>
                  <span>
                    {event.location.city} · {formatDate(event.startsAt)} · {event.availableSlots}/
                    {event.totalSlots} available
                  </span>
                </div>
                <span className={`booking-status booking-status-${event.status}`}>
                  {event.status}
                </span>
                <button className="button button-quiet" onClick={() => void publishEvent(event)}>
                  {event.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  className="button button-quiet"
                  disabled={event.status === 'cancelled'}
                  onClick={() => void cancelEvent(event)}
                >
                  Cancel
                </button>
              </article>
            ))}
          </div>
        </>
      )}
      {!loading && tab === 'Users' && (
        <div className="admin-record-list">
          {items.map((user) => (
            <article className="admin-record" key={user._id}>
              <div>
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
              <span>{formatDate(user.createdAt)}</span>
              <select
                aria-label={`Role for ${user.name}`}
                value={user.role}
                onChange={(e) => void setRole(user, e.target.value)}
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </article>
          ))}
        </div>
      )}
      {!loading && tab === 'Bookings' && (
        <div className="admin-record-list">
          {items.map((booking) => (
            <article className="admin-record" key={booking._id}>
              <div>
                <strong>
                  {booking.bookingReference} · {booking.eventSnapshot.title}
                </strong>
                <span>
                  {booking.user?.name} ({booking.user?.email}) · {booking.quantity} spots ·{' '}
                  {formatPrice(booking.totalAmount, booking.currency)}
                </span>
              </div>
              <span className={`booking-status booking-status-${booking.status}`}>
                {booking.status}
              </span>
              <span>{formatDate(booking.createdAt)}</span>
            </article>
          ))}
        </div>
      )}
      {!loading && tab === 'Payments' && (
        <div className="admin-record-list">
          {items.map((payment) => (
            <article className="admin-record" key={payment._id}>
              <div>
                <strong>
                  {payment.booking?.bookingReference || payment.orderId || payment.receipt}
                </strong>
                <span>
                  {payment.user?.name} ({payment.user?.email}) ·{' '}
                  {formatPrice(payment.amount / 100, payment.currency)} · attempt {payment.attempt}
                </span>
              </div>
              <span className={`booking-status booking-status-${payment.status}`}>
                {payment.status}
              </span>
              <span>{payment.razorpayPaymentId || 'No payment ID'}</span>
            </article>
          ))}
        </div>
      )}
      {!loading && tab !== 'Overview' && items.length === 0 && (
        <div className="empty-state">
          <h2>No {tab.toLowerCase()} found</h2>
        </div>
      )}
    </section>
  );
}

function Metric({ icon, label, value }) {
  return (
    <article className="dashboard-card">
      <span className="dashboard-card-icon">{icon}</span>
      <span className="form-kicker">{label}</span>
      <h2>{value}</h2>
    </article>
  );
}
