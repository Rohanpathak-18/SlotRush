import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BookingCard from '../../components/bookings/BookingCard';
import bookingService from '../../services/booking.service';

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    bookingService
      .getBookings({ page, limit: 12 }, { signal: controller.signal })
      .then((result) => {
        setBookings(result.items);
        setPagination(result.pagination);
        setStatus('ready');
      })
      .catch((requestError) => {
        if (requestError.code === 'ERR_CANCELED') {
          return;
        }
        setError(requestError.response?.data?.message || 'We could not load your bookings.');
        setStatus('error');
      });

    return () => controller.abort();
  }, [page]);

  return (
    <section className="bookings-page content-shell">
      <div className="bookings-heading">
        <span className="eyebrow">YOUR PLANS</span>
        <h1>My bookings</h1>
        <p>Keep track of the experiences you’ve reserved.</p>
      </div>
      {status === 'loading' ? (
        <div className="booking-loading" role="status">
          Loading your bookings…
        </div>
      ) : status === 'error' ? (
        <div className="booking-empty" role="alert">
          <h2>Bookings are unavailable.</h2>
          <p>{error}</p>
        </div>
      ) : bookings.length ? (
        <>
          <div className="booking-list">
            {bookings.map((booking) => (
              <BookingCard booking={booking} key={booking._id} />
            ))}
          </div>
          {pagination.totalPages > 1 && (
            <nav className="pagination" aria-label="Booking pages">
              <button
                className="page-button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                Previous
              </button>
              <span>
                Page {page} of {pagination.totalPages}
              </span>
              <button
                className="page-button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      ) : (
        <div className="booking-empty">
          <h2>Your next good plan starts here.</h2>
          <p>You don’t have any bookings yet. Find an event that sounds like your kind of day.</p>
          <Link className="button" to="/events">
            Explore events
          </Link>
        </div>
      )}
    </section>
  );
}
