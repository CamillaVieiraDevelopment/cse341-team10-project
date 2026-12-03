
import booking from './schemas/bookings.js';

export async function createBooking(bookingData) {
    return booking.create(bookingData);
}

export async function getAllBookings() {
    return booking.find().sort({ createdAt: -1 }).lean();
}

export async function getBookingById(id) {
    return booking.findOne({ id }).lean();
}

export async function getBookingsByUserId(userId) {
    return booking
        .find({ userId: String(userId) })
        .select('id tripId scheduleId selectedDay ticketClass -_id')
        .sort({ createdAt: -1 })
        .lean();
}