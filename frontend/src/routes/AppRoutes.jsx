import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import MainLayout from '../layouts/MainLayout';
import Home from '../pages/Home';
import Login from '../pages/auth/Login';
import Signup from '../pages/auth/Signup';
import Dashboard from '../pages/dashboard/Dashboard';
import Events from '../pages/events/Events';
import EventDetails from '../pages/events/EventDetails';
import MyBookings from '../pages/bookings/MyBookings';
import BookingDetails from '../pages/bookings/BookingDetails';
import Notifications from '../pages/notifications/Notifications';
import AdminDashboard from '../pages/admin/AdminDashboard';

function ProtectedRoute() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="page-message animate-pulse text-stone-500" role="status">
        Checking your session…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

function PublicOnlyRoute({ children }) {
  const { status, user } = useAuth();
  if (status === 'loading') {
    return (
      <div className="page-message animate-pulse text-stone-500" role="status">
        Checking your session…
      </div>
    );
  }

  return user ? <Navigate to="/dashboard" replace /> : children;
}

function AdminRoute() {
  const { user } = useAuth();
  return user?.role === 'admin' ? <AdminDashboard /> : <Navigate to="/dashboard" replace />;
}

function NotFound() {
  return (
    <section className="page-message">
      <p className="eyebrow">Page not found</p>
      <h1>That page has moved on.</h1>
    </section>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="events" element={<Events />} />
        <Route path="events/:eventId" element={<EventDetails />} />
        <Route
          path="login"
          element={
            <PublicOnlyRoute>
              <Login />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="signup"
          element={
            <PublicOnlyRoute>
              <Signup />
            </PublicOnlyRoute>
          }
        />
        <Route element={<ProtectedRoute />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="bookings" element={<MyBookings />} />
          <Route path="bookings/:bookingId" element={<BookingDetails />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="admin" element={<AdminRoute />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
