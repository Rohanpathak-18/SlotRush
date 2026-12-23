const mongoose = require('mongoose');
const { expireReservations } = require('../modules/bookings/services/booking.service');

function startReservationCleanup() {
  const configuredInterval = Number(process.env.RESERVATION_CLEANUP_INTERVAL_MS);
  const intervalMs =
    Number.isSafeInteger(configuredInterval) && configuredInterval >= 1000
      ? configuredInterval
      : 30_000;
  let running = false;

  const timer = setInterval(async () => {
    if (running || mongoose.connection.readyState !== 1) {
      return;
    }

    running = true;
    try {
      const expiredCount = await expireReservations();
      if (expiredCount) {
        console.log(`Released ${expiredCount} expired reservation(s)`);
      }
    } catch (error) {
      console.error('Reservation cleanup failed:', error.message);
    } finally {
      running = false;
    }
  }, intervalMs);

  timer.unref();
  return () => clearInterval(timer);
}

module.exports = { startReservationCleanup };
