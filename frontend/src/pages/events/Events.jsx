import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import EventCard from '../../components/events/EventCard';
import eventService from '../../services/event.service';

const categories = [
  ['all', 'All experiences'],
  ['music', 'Music'],
  ['sports', 'Sports'],
  ['arts-culture', 'Arts & culture'],
  ['food-drink', 'Food & drink'],
  ['business', 'Business'],
  ['community', 'Community'],
  ['other', 'Other'],
];

export default function Events() {
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], pagination: { totalPages: 0, totalItems: 0 } });
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(
      () => {
        setStatus('loading');
        setError('');
        eventService
          .getEvents(
            { q: query, city, category: category === 'all' ? undefined : category, page, limit: 9 },
            { signal: controller.signal }
          )
          .then((data) => {
            setResult(data);
            setStatus('ready');
          })
          .catch((requestError) => {
            if (requestError.code === 'ERR_CANCELED') {
              return;
            }
            setError(requestError.response?.data?.message || 'We could not load events right now.');
            setStatus('error');
          });
      },
      query ? 250 : 0
    );

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [category, city, page, query]);

  function changeCategory(value) {
    setCategory(value);
    setPage(1);
  }

  return (
    <section className="events-page content-shell">
      <div className="events-heading">
        <span className="eyebrow">FIND YOUR NEXT THING</span>
        <h1>
          Make a little room for <span>something good.</span>
        </h1>
        <p>Browse live events and experiences, then find the one that feels like you.</p>
      </div>
      <div className="events-toolbar">
        <label className="event-search" htmlFor="event-search">
          <Search size={18} aria-hidden="true" />
          <input
            id="event-search"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search events or experiences"
          />
        </label>
        <label className="event-city" htmlFor="event-city">
          <span className="sr-only">City</span>
          <input
            id="event-city"
            value={city}
            onChange={(event) => {
              setCity(event.target.value);
              setPage(1);
            }}
            placeholder="Filter by city"
          />
        </label>
        <span className="filter-label">
          <SlidersHorizontal size={15} /> Filter by
        </span>
      </div>
      <div className="category-list" aria-label="Event categories">
        {categories.map(([value, label]) => (
          <button
            className={`category-chip${category === value ? ' category-chip-active' : ''}`}
            key={value}
            onClick={() => changeCategory(value)}
            aria-pressed={category === value}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="events-result-heading">
        <h2>Upcoming experiences</h2>
        {status === 'ready' && (
          <span>
            {result.pagination.totalItems} {result.pagination.totalItems === 1 ? 'event' : 'events'}
          </span>
        )}
      </div>
      {status === 'loading' ? (
        <div className="events-grid" aria-label="Loading events" aria-busy="true">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="event-skeleton" key={index}>
              <div />
              <span />
              <span />
            </div>
          ))}
        </div>
      ) : status === 'error' ? (
        <div className="event-message event-message-error" role="alert">
          <h3>Events are taking a moment.</h3>
          <p>{error}</p>
        </div>
      ) : result.items.length ? (
        <>
          <div className="events-grid">
            {result.items.map((event) => (
              <EventCard event={event} key={event._id} />
            ))}
          </div>
          {result.pagination.totalPages > 1 && (
            <nav className="pagination" aria-label="Event pages">
              <button
                className="page-button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                <ChevronLeft size={17} /> Previous
              </button>
              <span>
                Page {page} of {result.pagination.totalPages}
              </span>
              <button
                className="page-button"
                disabled={page >= result.pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next <ChevronRight size={17} />
              </button>
            </nav>
          )}
        </>
      ) : (
        <div className="event-message">
          <h3>No events match just yet.</h3>
          <p>Try another search or category. New plans are added as they’re confirmed.</p>
        </div>
      )}
    </section>
  );
}
