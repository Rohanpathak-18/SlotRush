import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import useAuth from '../../hooks/useAuth';
import authService from '../../services/auth.service';
import useAuthStore from '../../store/authStore';

export default function Navbar() {
  const { user, status } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const navigate = useNavigate();

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await authService.logout();
      useAuthStore.getState().setAnonymous();
      toast.success('You are signed out');
      navigate('/');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to sign out. Try again.');
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header className="site-header">
      <nav className="nav-shell" aria-label="Main navigation">
        <Link className="brand" to="/" aria-label="SlotRush home">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          SlotRush
        </Link>
        <div className="nav-actions">
          {user ? (
            <>
              <Link className="nav-link transition-colors hover:text-slotrush" to="/events">
                Events
              </Link>
              <Link className="nav-link transition-colors hover:text-slotrush" to="/dashboard">
                My dashboard
              </Link>
              <Link className="nav-link transition-colors hover:text-slotrush" to="/bookings">
                My bookings
              </Link>
              <Link className="nav-link transition-colors hover:text-slotrush" to="/notifications">
                Notifications
              </Link>
              {user.role === 'admin' && (
                <Link className="nav-link transition-colors hover:text-slotrush" to="/admin">
                  Admin
                </Link>
              )}
              <span className="nav-greeting">Hi, {user.name.split(' ')[0]}</span>
              <button
                className="button button-quiet"
                disabled={isSigningOut}
                onClick={handleSignOut}
              >
                {isSigningOut ? 'Signing out…' : 'Sign out'}
              </button>
            </>
          ) : status !== 'loading' ? (
            <>
              <Link className="nav-link transition-colors hover:text-slotrush" to="/events">
                Events
              </Link>
              <Link className="nav-link transition-colors hover:text-slotrush" to="/login">
                Sign in
              </Link>
              <Link className="button button-small" to="/signup">
                Create account
              </Link>
            </>
          ) : null}
        </div>
      </nav>
    </header>
  );
}
