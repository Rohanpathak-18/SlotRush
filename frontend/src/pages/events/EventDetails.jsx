import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CalendarDays, MapPin, TicketCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import useAuth from '../../hooks/useAuth';
import bookingService from '../../services/booking.service';
import eventService from '../../services/event.service';
import waitlistService from '../../services/waitlist.service';
import { formatDate, formatPrice } from '../../utils/formatDate';

export default function EventDetails() {
  const { eventId } = useParams();
  const { status: authStatus, user } = useAuth();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [status, setStatus] = useState('loading');
  const [quantity, setQuantity] = useState(1);
  const [isReserving, setIsReserving] = useState(false);
  const [isJoiningWaitlist, setIsJoiningWaitlist] = useState(false);
  const [error, setError] = useState('');
  const idempotencyKey = useRef('');

  useEffect(() => {
    const controller = new AbortController();
    eventService
      .getEvent(eventId, { signal: controller.signal })
      .then((result) => {
        setEvent(result);
        setStatus('ready');
      })
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') {
          return;
        }
        setError(requestError.response?.data?.message || 'We could not load this event.');
        setStatus('error');
      });

    return () => controller.abort();
  }, [eventId]);

  useEffect(() => {
    const socketUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(
      /\/api\/?$/,
      ''
    );
    const socket = io(socketUrl, { withCredentials: true, path: '/api/socket.io' });
    socket.emit('event:watch', eventId);
    socket.on('event:availability', (update) => {
      if (update.eventId === eventId)
        setEvent((current) => current && { ...current, availableSlots: update.availableSlots });
    });
    return () => socket.disconnect();
  }, [eventId]);

  useEffect(() => {
    idempotencyKey.current = '';
  }, [eventId, quantity]);

  async function handleReserve() {
    setIsReserving(true);
    try {
      idempotencyKey.current ||= window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
      const booking = await bookingService.reserve({
        eventId,
        quantity,
        idempotencyKey: idempotencyKey.current,
      });
      navigate(`/bookings/${booking._id}`);
    } catch (requestError) {
      toast.error(
        requestError.response?.data?.message || 'Unable to reserve these spots. Try again.'
      );
    } finally {
      setIsReserving(false);
    }
  }

  async function handleWaitlist() {
    if (!user) {
      navigate('/login', { state: { from: { pathname: `/events/${eventId}` } } });
      return;
    }
    setIsJoiningWaitlist(true);
    try {
      await waitlistService.join(eventId, 1);
      toast.success('You joined the waitlist. We will notify you when a spot opens.');
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Could not join the waitlist.');
    } finally {
      setIsJoiningWaitlist(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="event-detail-loading content-shell" role="status">
        Loading event details…
      </div>
    );
  }

  if (status === 'error' || !event) {
    return (
      <section className="event-detail-error content-shell" role="alert">
        <Link className="back-link" to="/events">
          <ArrowLeft size={16} /> Back to events
        </Link>
        <h1>This event is unavailable.</h1>
        <p>{error}</p>
      </section>
    );
  }

  const isSoldOut = event.availableSlots <= 0;

  return (
    <article className="event-detail-page content-shell">
      <Link className="back-link event-detail-back" to="/events">
        <ArrowLeft size={16} /> All events
      </Link>
      <div className="event-detail-hero">
        {event.imageUrls?.[0] ? (
          <img src={event.imageUrls[0]} alt={event.title} />
        ) : (
          <div className={`event-detail-art event-art-${event.category}`}>
            <span>{event.category.replace('-', ' & ')}</span>
          </div>
        )}
      </div>
      <div className="event-detail-layout">
        <div className="event-detail-copy">
          <span className="event-category event-category-inline">
            {event.category.replace('-', ' & ')}
          </span>
          <h1>{event.title}</h1>
          <div className="event-detail-facts">
            <span>
              <CalendarDays size={17} />{' '}
              {formatDate(event.startsAt, { hour: 'numeric', minute: '2-digit' })}
            </span>
            <span>
              <MapPin size={17} /> {event.location.venue}, {event.location.city}
            </span>
          </div>
          <div className="event-detail-description">
            <h2>About this experience</h2>
            <p>{event.description}</p>
          </div>
          {event.location.address && (
            <div className="event-address">
              <h2>Getting there</h2>
              <p>{event.location.address}</p>
            </div>
          )}
        </div>
        <aside className="event-booking-card">
          <span className="form-kicker">YOUR EVENT</span>
          <p className="event-booking-price">
            {formatPrice(event.priceAmount, event.currency)} <small>/ person</small>
          </p>
          <p className="event-availability">
            <TicketCheck size={17} />{' '}
            {isSoldOut
              ? 'Currently sold out'
              : `${event.availableSlots.toLocaleString()} spots available`}
          </p>
          {user && !isSoldOut ? (
            <>
              <label className="quantity-field" htmlFor="reservation-quantity">
                Number of spots
              </label>
              <select
                id="reservation-quantity"
                value={quantity}
                disabled={isReserving}
                onChange={(changeEvent) => setQuantity(Number(changeEvent.target.value))}
              >
                {Array.from(
                  { length: Math.min(8, event.availableSlots) },
                  (_, index) => index + 1
                ).map((value) => (
                  <option key={value} value={value}>
                    {value} {value === 1 ? 'spot' : 'spots'}
                  </option>
                ))}
              </select>
              <button
                className="button event-booking-button"
                type="button"
                disabled={isReserving}
                onClick={handleReserve}
              >
                {isReserving ? 'Holding your spots…' : 'Reserve for 10 minutes'}
              </button>
              <p className="booking-note">
                Your reservation holds these spots for up to 10 minutes.
              </p>
            </>
          ) : authStatus === 'loading' ? (
            <button className="button event-booking-button" type="button" disabled>
              Checking your account…
            </button>
          ) : isSoldOut ? (
            <button
              className="button event-booking-button"
              type="button"
              disabled={isJoiningWaitlist}
              onClick={handleWaitlist}
            >
              {isJoiningWaitlist ? 'Joining waitlist…' : 'Join the waitlist'}
            </button>
          ) : (
            <Link
              className="button event-booking-button"
              to="/login"
              state={{ from: { pathname: `/events/${eventId}` } }}
            >
              Sign in to reserve
            </Link>
          )}
        </aside>
      </div>
    </article>
  );
}
