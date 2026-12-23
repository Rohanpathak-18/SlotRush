import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Clock3, MapPin, TicketCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router-dom';
import bookingService from '../../services/booking.service';
import paymentService from '../../services/payment.service';
import { formatDate, formatPrice } from '../../utils/formatDate';

const statusLabels = {
  cancelled: 'Cancelled',
  confirmed: 'Confirmed',
  expired: 'Reservation expired',
  failed: 'Payment failed',
  reserved: 'Reserved for payment',
};

export default function BookingDetails() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(null);
  const [status, setStatus] = useState('loading');
  const [isCancelling, setIsCancelling] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    bookingService
      .getBooking(bookingId, { signal: controller.signal })
      .then((result) => {
        setBooking(result);
        setStatus('ready');
      })
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') {
          return;
        }
        setError(requestError.response?.data?.message || 'We could not load this booking.');
        setStatus('error');
      });

    return () => controller.abort();
  }, [bookingId]);

  async function handleCancel() {
    if (!window.confirm('Cancel this reservation and release its spots?')) {
      return;
    }

    setIsCancelling(true);
    try {
      const updated = await bookingService.cancelBooking(booking._id);
      setBooking(updated);
      toast.success('Reservation cancelled');
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to cancel this reservation.');
    } finally {
      setIsCancelling(false);
    }
  }

  async function handlePayment() {
    setIsPaying(true);
    try {
      await paymentService.checkout(booking._id, setBooking);
      toast.success('Payment complete. Your booking is confirmed.');
    } catch (requestError) {
      toast.error(
        requestError.response?.data?.message ||
          requestError.message ||
          'Payment could not be completed.'
      );
    } finally {
      setIsPaying(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="booking-loading content-shell" role="status">
        Loading your booking…
      </div>
    );
  }

  if (status === 'error' || !booking) {
    return (
      <section className="booking-error content-shell" role="alert">
        <Link className="back-link" to="/bookings">
          <ArrowLeft size={16} /> My bookings
        </Link>
        <h1>We couldn’t find that booking.</h1>
        <p>{error}</p>
      </section>
    );
  }

  return (
    <section className="booking-detail-page content-shell">
      <Link className="back-link" to="/bookings">
        <ArrowLeft size={16} /> My bookings
      </Link>
      <div className="booking-detail-card">
        <div className="booking-detail-heading">
          <span className={`booking-status booking-status-${booking.status}`}>
            <TicketCheck size={15} /> {statusLabels[booking.status] || booking.status}
          </span>
          <span className="booking-reference">Reference {booking.bookingReference}</span>
          <h1>{booking.eventSnapshot.title}</h1>
        </div>
        <div className="booking-detail-facts">
          <div>
            <CalendarDays size={18} />
            <span>
              <small>WHEN</small>
              {formatDate(booking.eventSnapshot.startsAt, { hour: 'numeric', minute: '2-digit' })}
            </span>
          </div>
          <div>
            <MapPin size={18} />
            <span>
              <small>WHERE</small>
              {booking.eventSnapshot.venue}, {booking.eventSnapshot.city}
            </span>
          </div>
          <div>
            <TicketCheck size={18} />
            <span>
              <small>SPOTS</small>
              {booking.quantity}
            </span>
          </div>
          <div>
            <Clock3 size={18} />
            <span>
              <small>RESERVATION</small>
              {booking.status === 'reserved'
                ? `Expires ${formatDate(booking.expiresAt, { hour: 'numeric', minute: '2-digit' })}`
                : statusLabels[booking.status]}
            </span>
          </div>
        </div>
        <div className="booking-detail-total">
          <span>Total</span>
          <strong>{formatPrice(booking.totalAmount, booking.currency)}</strong>
        </div>
        {booking.status === 'reserved' && (
          <div className="reservation-next-step">
            <p>Your spots are held while you finish checkout.</p>
            <button
              className="button button-primary"
              type="button"
              disabled={isPaying}
              onClick={handlePayment}
            >
              {isPaying ? 'Opening secure checkout…' : 'Pay securely'}
            </button>
            <button
              className="button button-quiet cancel-reservation"
              type="button"
              disabled={isCancelling}
              onClick={handleCancel}
            >
              {isCancelling ? 'Cancelling…' : 'Cancel reservation'}
            </button>
          </div>
        )}
        {booking.status !== 'reserved' && booking.status !== 'confirmed' && (
          <Link className="button booking-return-link" to="/events">
            Find another event
          </Link>
        )}
        {booking.status === 'confirmed' && (
          <p className="confirmed-note">
            Your booking is confirmed. We’ll keep the details here for you.
          </p>
        )}
      </div>
      <button className="booking-back-button" type="button" onClick={() => navigate('/bookings')}>
        Back to all bookings
      </button>
    </section>
  );
}
