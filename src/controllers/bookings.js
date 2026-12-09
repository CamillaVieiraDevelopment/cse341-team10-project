import { getDb } from '../db/connect.js';
import { generateConfirmationCode } from '../includes/helpers.js';
import { parseBookingQuery } from '../includes/booking-query.js';

import {
    createBooking,
    deleteBooking,
    getBookingById,
    getBookingsPage,
    getScheduleDays,
    getTicketClassCodes,
    getTicketClassOptions,
    updateBooking,
} from '../models/bookings.js';

import { getTicketClassesForDay } from '../models/ticket-classes.js';

// Access helpers

const isAdmin = (user) => user?.role === "admin";

const isPassengerOnBooking = (booking, user) => {
  if (!user?.email) {
    return false;
  }

  const userEmail = user.email.toLowerCase();

  return (booking.passengers ?? []).some((passenger) => {
    return passenger.email?.toLowerCase() === userEmail;
  });
};

const canManageBooking = (booking, user) => {
  return isAdmin(user) || isPassengerOnBooking(booking, user);
};

const findBookingsForUser = async (user, options) => {
    if (isAdmin(user)) {
        return getBookingsPage(options);
    }

    if (!user.email) {
        return { items: [], totalItems: 0 };
    }

    return getBookingsPage({ ...options, passengerEmail: user.email });
};

// API Controllers

const getAllBookings = async (req, res) => {
    const {
        page,
        pageSize,
        order,
        ticketClass,
        dateFrom,
        dateTo,
        error: queryError,
    } = parseBookingQuery(req.query);

    if (queryError) {
        return res.status(400).json({ message: queryError });
    }

    try {
        if (ticketClass) {
            const ticketClassOptions = await getTicketClassOptions();
            const isKnownClass = ticketClassOptions.some((option) => {
                return option.code === ticketClass;
            });

            if (!isKnownClass) {
                const validCodes = ticketClassOptions.map((option) => option.code).join(', ');

                return res.status(400).json({
                    message: `ticketClass must be one of: ${validCodes}.`,
                });
            }
        }

        const { items, totalItems } = await findBookingsForUser(req.user, {
            page,
            pageSize,
            order,
            ticketClass,
            dateFrom,
            dateTo,
        });

        return res.status(200).json({
            items,
            page,
            pageSize,
            totalItems,
            totalPages: Math.ceil(totalItems / pageSize),
            order,
            filters: { ticketClass, dateFrom, dateTo },
        });
    } catch (error) {
        console.error('Error retrieving bookings:', error);

    return res.status(500).json({
      message: "An error occurred while retrieving bookings.",
    });
  }
};

const updateBookingHandler = async (req, res) => {
  const requestedId = req.params.id;

  try {
    const existingBooking = await getBookingById(requestedId);

    if (!existingBooking) {
      return res.status(404).json({
        message: "Booking not found.",
      });
    }

    if (!canManageBooking(existingBooking, req.user)) {
      return res.status(403).json({
        message: "You do not have permission to change this booking.",
      });
    }

    const { ticketClass, selectedDay, passengers } = req.body ?? {};

    if (
      typeof ticketClass !== "string" ||
      typeof selectedDay !== "string" ||
      !Array.isArray(passengers) ||
      passengers.length < 1 ||
      passengers.length > 8
    ) {
      return res.status(400).json({
        message: "Missing or invalid booking fields.",
      });
    }

    const normalizedClass = ticketClass.trim().toLowerCase();
    const normalizedDay = selectedDay.trim().toLowerCase();

    const validatedPassengers = passengers.map((passenger) => ({
      firstName: String(passenger.firstName || "").trim(),
      lastName: String(passenger.lastName || "").trim(),
      email: String(passenger.email || "").trim(),
      phone: String(passenger.phone || "").trim(),
    }));

    const invalidPassenger = validatedPassengers.some((passenger) => {
      return (
        !passenger.firstName ||
        !passenger.lastName ||
        !passenger.email ||
        !passenger.phone
      );
    });

    if (invalidPassenger) {
      return res.status(400).json({
        message: "Please complete all passenger information.",
      });
    }

    const validClasses = await getTicketClassCodes();

    if (!validClasses.includes(normalizedClass)) {
      return res.status(400).json({
        message: `Ticket Class must be one of: ${validClasses.join(", ")}.`,
      });
    }

    const scheduleDays = await getScheduleDays(existingBooking.scheduleId);

    if (!scheduleDays.includes(normalizedDay)) {
      return res.status(400).json({
        message: `Selected day must be one of this schedule's operating days: ${scheduleDays.join(", ")}.`,
      });
    }

    const ticketClasses = await getTicketClassesForDay(normalizedDay);

    const selectedTicket = ticketClasses.find((ticket) => {
      return ticket.class === normalizedClass && ticket.available;
    });

    if (!selectedTicket) {
      return res.status(400).json({
        message: "The selected ticket class is not available on this day.",
      });
    }

    const db = getDb();

    const trip = await db.collection("trips").findOne({
      id: existingBooking.tripId,
    });

    if (!trip) {
      return res.status(404).json({
        message: "Trip not found.",
      });
    }

    const pricePerTicket = Number(trip.distance) *
      Number(selectedTicket.pricePerKm);

    const totalPrice = pricePerTicket * validatedPassengers.length;

    const updatedBooking = await updateBooking(requestedId, {
      ticketClass: normalizedClass,
      selectedDay: normalizedDay,
      passengers: validatedPassengers,
      pricePerTicket,
      totalPrice,
    });

    if (!updatedBooking) {
      return res.status(404).json({
        message: "Booking not found.",
      });
    }

    return res.status(200).json(updatedBooking);
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: "Missing or invalid booking fields.",
      });
    }

    console.error("Error updating booking:", error);

    return res.status(500).json({
      message: "An error occurred while updating the booking.",
    });
  }
};

const deleteBookingHandler = async (req, res) => {
  const requestedId = req.params.id;

  try {
    const existingBooking = await getBookingById(requestedId);

    if (!existingBooking) {
      return res.status(404).json({
        message: "Booking not found.",
      });
    }

    if (!canManageBooking(existingBooking, req.user)) {
      return res.status(403).json({
        message: "You do not have permission to change this booking.",
      });
    }

    await deleteBooking(requestedId);

    return res.status(204).send();
  } catch (error) {
    console.error("Error deleting booking:", error);

    return res.status(500).json({
      message: "An error occurred while deleting the booking.",
    });
  }
};

// EJS Controllers

const bookingPage = async (req, res, next) => {
  try {
    const { scheduleId } = req.params;
    const db = getDb();

    const schedule = await db.collection("schedules").findOne({
      id: Number(scheduleId),
    });

    if (!schedule) {
      const error = new Error("Schedule not found");
      error.status = 404;
      return next(error);
    }

    const trip = await db.collection("trips").findOne({
      id: schedule.tripId,
    });

    if (!trip) {
      const error = new Error("Trip not found");
      error.status = 404;
      return next(error);
    }

    if (
      !Array.isArray(schedule.daysOfWeek) ||
      schedule.daysOfWeek.length === 0
    ) {
      return res.status(400).send("No operating days available");
    }

    const firstDay = String(schedule.daysOfWeek[0])
      .trim()
      .toLowerCase();

    const ticketClasses = await getTicketClassesForDay(firstDay);

    const ticketOptions = ticketClasses.map((ticketClass) => ({
      class: ticketClass.class,
      name: ticketClass.name,
      price: trip.distance * ticketClass.pricePerKm,
      pricePerKm: ticketClass.pricePerKm,
      amenities: ticketClass.amenities,
      description: ticketClass.description,
      available: ticketClass.available,
    }));

    return res.render("trips/book", {
      title: "Book Trip",
      schedule,
      ticketOptions,
      distance: trip.distance,
    });
  } catch (error) {
    console.error("Error loading booking page:", error);
    return next(error);
  }
};

// Process booking form

const processBookingRequest = async (req, res, next) => {
  try {
    const {
      scheduleId,
      ticketClass,
      selectedDay,
      passengers,
    } = req.body ?? {};

    if (
      !scheduleId ||
      typeof ticketClass !== "string" ||
      typeof selectedDay !== "string"
    ) {
      return res.status(400).send(
        "Please complete all required booking fields."
      );
    }

    const parsedScheduleId = Number(scheduleId);

    if (
      !Number.isInteger(parsedScheduleId) ||
      parsedScheduleId <= 0
    ) {
      return res.status(400).send("Invalid schedule ID.");
    }

    const db = getDb();

    const schedule = await db.collection("schedules").findOne({
      id: parsedScheduleId,
    });

    if (!schedule) {
      return res.status(404).send("Schedule not found.");
    }

    const normalizedDay = selectedDay.trim().toLowerCase();

    const scheduleDays = Array.isArray(schedule.daysOfWeek)
      ? schedule.daysOfWeek.map((day) =>
          String(day).trim().toLowerCase()
        )
      : [];

    if (!scheduleDays.includes(normalizedDay)) {
      return res.status(400).send(
        "The selected day is not available for this schedule."
      );
    }

    const normalizedClass = ticketClass.trim().toLowerCase();

    const validClasses = await getTicketClassCodes();

    if (!validClasses.includes(normalizedClass)) {
      return res.status(400).send(
        `Ticket Class must be one of: ${validClasses.join(", ")}.`
      );
    }

    const ticketClasses = await getTicketClassesForDay(normalizedDay);

    const selectedTicket = ticketClasses.find((ticket) => {
      return ticket.class === normalizedClass && ticket.available;
    });

    if (!selectedTicket) {
      return res.status(400).send(
        "The selected ticket class is not available on this day."
      );
    }

    if (
      !Array.isArray(passengers) ||
      passengers.length < 1 ||
      passengers.length > 8
    ) {
      return res.status(400).send(
        "A booking must have between 1 and 8 passengers."
      );
    }

    const validatedPassengers = passengers.map((passenger) => ({
      firstName: String(passenger.firstName || "").trim(),
      lastName: String(passenger.lastName || "").trim(),
      email: String(passenger.email || "").trim(),
      phone: String(passenger.phone || "").trim(),
    }));

    const invalidPassenger = validatedPassengers.some((passenger) => {
      return (
        !passenger.firstName ||
        !passenger.lastName ||
        !passenger.email ||
        !passenger.phone
      );
    });

    if (invalidPassenger) {
      return res.status(400).send(
        "Please complete all passenger information."
      );
    }

    const trip = await db.collection("trips").findOne({
      id: schedule.tripId,
    });

    if (!trip) {
      return res.status(404).send("Trip not found.");
    }

    const pricePerTicket = Number(trip.distance) *
      Number(selectedTicket.pricePerKm);

    const totalPrice = pricePerTicket * validatedPassengers.length;

    const confirmationCode = generateConfirmationCode();

    await createBooking({
      id: confirmationCode,
      userId: req.user.id,
      scheduleId: parsedScheduleId,
      tripId: schedule.tripId,
      ticketClass: selectedTicket.class,
      selectedDay: normalizedDay,
      pricePerTicket,
      totalPrice,
      passengers: validatedPassengers,
    });

    return res.redirect(
      `/trips/confirmation/${confirmationCode}`
    );
  } catch (error) {
    console.error("Error processing booking:", error);
    return next(error);
  }
};

// Booking confirmation page

const bookingConfirmationPage = async (req, res, next) => {
  try {
    const { confirmationId } = req.params;

    const booking = await getBookingById(confirmationId);

    if (!booking) {
      const notFoundError = new Error("Booking not found");
      notFoundError.status = 404;
      return next(notFoundError);
    }

    const isOwner = String(booking.userId) === String(req.user.id);
    const admin = isAdmin(req.user);

    if (!isOwner && !admin) {
      return res.status(403).render("errors/403", {
        title: "Access Denied",
      });
    }

    return res.render("trips/confirm", {
      title: "Trip Confirmation",
      confirmation: booking,
    });
  } catch (error) {
    return next(error);
  }
};

// Admin page

const bookingsAdminPage = async (req, res, next) => {
  try {
    const ticketClassOptions = await getTicketClassOptions();
    const admin = isAdmin(req.user);

    return res.render("bookings", {
      title: admin ? "Bookings Admin" : "My Bookings",
      heading: admin ? "Bookings Admin" : "My Bookings",
      description: admin
        ? "Every booking made on the Kizuna Rail network."
        : "The bookings where you are listed as a passenger.",
      ticketClassOptions,
    });
  } catch (error) {
    return next(error);
  }
  };

export {
  getAllBookings,
  updateBookingHandler,
  deleteBookingHandler,
  bookingPage,
  processBookingRequest,
  bookingConfirmationPage,
  bookingsAdminPage,
};