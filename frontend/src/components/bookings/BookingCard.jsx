import { ArrowUpRight, CalendarDays, MapPin, TicketCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDate, formatPrice } from '../../utils/formatDate';

const statusLabels = {
  cancelled: 'Cancelled',
  confirmed: 'Confirmed',
  expired: 'Expired',
  failed: 'Payment failed',
  reserved: 'Reserved',
};

export default function BookingCard({ booking }) {
  return (
    <article className="booking-card">
      <div className="booking-card-main">
        <span className={`booking-status booking-status-${booking.status}`}>
          <TicketCheck size={14} /> {statusLabels[booking.status] || booking.status}
        </span>
        <h2>{booking.eventSnapshot.title}</h2>
        <p>
          <CalendarDays size={15} /> {formatDate(booking.eventSnapshot.startsAt)}
        </p>
        <p>
          <MapPin size={15} /> {booking.eventSnapshot.venue}, {booking.eventSnapshot.city}
        </p>
      </div>
      <div className="booking-card-side">
        <span className="booking-reference">{booking.bookingReference}</span>
        <strong>{formatPrice(booking.totalAmount, booking.currency)}</strong>
        <span>
          {booking.quantity} {booking.quantity === 1 ? 'spot' : 'spots'}
        </span>
        <Link className="booking-view-link" to={`/bookings/${booking._id}`}>
          View details <ArrowUpRight size={16} />
        </Link>
      </div>
    </article>
  );
}
