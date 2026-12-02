import booking from "./schemas/bookings.js";
import { getDb } from "../db/connect.js";

export async function createBooking(bookingData) {
  const createdBooking = await booking.create(bookingData);

  return createdBooking.toObject();
}

export async function getAllBookings() {
  return booking.find({}).sort({ createdAt: -1 }).lean();
}

export async function getBookingById(id) {
  return booking.findOne({ id }).lean();
}
export async function getScheduleDays(scheduleId) {
  const schedule = await getDb().collection("schedules").findOne({ id: scheduleId });

  if (!schedule || !Array.isArray(schedule.daysOfWeek)) {
    return [];
  }

  return schedule.daysOfWeek.map((day) => String(day).trim().toLowerCase());
}

export async function getTicketClassCodes() {
  const ticketClasses = await getDb().collection("ticketClasses").find({}).toArray();

  return ticketClasses.map((ticketClass) => String(ticketClass.class).trim().toLowerCase());
}
export async function getBookingsByPassengerEmail(email) {
  return booking
    .find({ "passengers.email": email })
    .collation({ locale: "en", strength: 2 })
    .sort({ createdAt: -1 })
    .lean();
}

export async function updateBooking(id, updates) {
  const existingBooking = await booking.findOne({ id });

  if (!existingBooking) {
    return null;
  }

  existingBooking.set(updates);
  await existingBooking.save({ validateModifiedOnly: true });

  return existingBooking.toObject();
}

export async function deleteBooking(id) {
  const result = await booking.deleteOne({ id });

  return result.deletedCount === 1;
}
const startOfUtcDay = (dateString) => {
  return new Date(`${dateString}T00:00:00.000Z`);
};

const startOfNextUtcDay = (dateString) => {
  const date = startOfUtcDay(dateString);

  date.setUTCDate(date.getUTCDate() + 1);

  return date;
};

const buildBookingFilter = ({ passengerEmail, ticketClass, dateFrom, dateTo }) => {
  const filter = {};

  if (passengerEmail !== undefined) {
    filter["passengers.email"] = passengerEmail;
  }

  if (ticketClass) {
    filter.ticketClass = ticketClass;
  }

  if (dateFrom || dateTo) {
    filter.createdAt = {};

    if (dateFrom) {
      filter.createdAt.$gte = startOfUtcDay(dateFrom);
    }

    if (dateTo) {
      filter.createdAt.$lt = startOfNextUtcDay(dateTo);
    }
  }

  return filter;
};

export async function getBookingsPage({
  passengerEmail,
  ticketClass,
  dateFrom,
  dateTo,
  page,
  pageSize,
  order,
}) {
  const filter = buildBookingFilter({ passengerEmail, ticketClass, dateFrom, dateTo });
  const direction = order === "asc" ? 1 : -1;
  const collation = { locale: "en", strength: 2 };

  const items = await booking
    .find(filter)
    .collation(collation)
    .sort({ createdAt: direction, _id: direction })
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .lean();

  const totalItems = await booking.countDocuments(filter).collation(collation);

  return { items, totalItems };
}
export async function getTicketClassOptions() {
  const ticketClasses = await getDb().collection("ticketClasses").find({}).toArray();

  return ticketClasses.map((ticketClass) => ({
    code: String(ticketClass.class).toLowerCase(),
    name: ticketClass.name,
  }));
}