const ApiResponse = require('../../../utils/ApiResponse');
const bookingService = require('../services/booking.service');

async function reserve(request, response) {
  const booking = await bookingService.reserveEvent({
    eventId: request.body?.eventId,
    quantity: request.body?.quantity,
    idempotencyKey: request.get('Idempotency-Key'),
    userId: request.user.id,
  });

  response.status(201).json(new ApiResponse(201, { booking }, 'Reservation created'));
}

async function list(request, response) {
  const result = await bookingService.listBookings(request.user.id, request.query);
  response.status(200).json(new ApiResponse(200, result, 'Bookings retrieved'));
}

async function listAdmin(request, response) {
  const result = await bookingService.listAdminBookings(request.query);
  response.status(200).json(new ApiResponse(200, result, 'Bookings retrieved'));
}

async function get(request, response) {
  const booking = await bookingService.getBooking(request.params.bookingId, request.user.id);
  response.status(200).json(new ApiResponse(200, { booking }, 'Booking retrieved'));
}

async function cancel(request, response) {
  const booking = await bookingService.cancelReservation({
    bookingId: request.params.bookingId,
    userId: request.user.id,
  });
  response.status(200).json(new ApiResponse(200, { booking }, 'Reservation cancelled'));
}

module.exports = { cancel, get, list, listAdmin, reserve };
