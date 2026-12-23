import { ArrowUpRight, CalendarDays, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDate, formatPrice } from '../../utils/formatDate';

export default function EventCard({ event }) {
  return (
    <article className="event-card">
      <Link
        className="event-card-media"
        to={`/events/${event._id}`}
        aria-label={`View ${event.title}`}
      >
        {event.imageUrls?.[0] ? (
          <img src={event.imageUrls[0]} alt="" loading="lazy" />
        ) : (
          <div className={`event-art event-art-${event.category}`} aria-hidden="true">
            <span>{event.category.replace('-', ' & ')}</span>
          </div>
        )}
        <span className="event-category">{event.category.replace('-', ' & ')}</span>
      </Link>
      <div className="event-card-content">
        <div className="event-meta">
          <CalendarDays size={15} /> {formatDate(event.startsAt)}
        </div>
        <Link className="event-title-link" to={`/events/${event._id}`}>
          <h2>{event.title}</h2>
        </Link>
        <p className="event-location">
          <MapPin size={15} /> {event.location.venue}, {event.location.city}
        </p>
        <div className="event-card-footer">
          <span className="event-price">
            {formatPrice(event.priceAmount, event.currency)} <small>/ person</small>
          </span>
          <Link
            className="event-open-link"
            to={`/events/${event._id}`}
            aria-label={`View ${event.title}`}
          >
            <ArrowUpRight size={18} />
          </Link>
        </div>
      </div>
    </article>
  );
}
