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

// Access helpers

const isAdmin = (user) => {
    return user.role === 'admin';
};

const isPassengerOnBooking = (booking, user) => {
    if (!user.email) {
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
            message: 'An error occurred while retrieving bookings.',
        });
    }
};

const updateBookingHandler = async (req, res) => {
    const requestedId = req.params.id;

    try {
        const existingBooking = await getBookingById(requestedId);

        if (!existingBooking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }

        if (!canManageBooking(existingBooking, req.user)) {
            return res.status(403).json({
                message: 'You do not have permission to change this booking.',
            });
        }

               const { ticketClass, selectedDay, passengers } = req.body ?? {};

        if (
            typeof ticketClass !== 'string'
            || typeof selectedDay !== 'string'
            || !Array.isArray(passengers)
        ) {
            return res.status(400).json({
                message: 'Missing or invalid booking fields.',
            });
        }

        const normalizedClass = ticketClass.trim().toLowerCase();
        const normalizedDay = selectedDay.trim().toLowerCase();

        const validClasses = await getTicketClassCodes();

        if (!validClasses.includes(normalizedClass)) {
            return res.status(400).json({
                message: `Ticket Class must be one of: ${validClasses.join(', ')}.`,
            });
        }

        const scheduleDays = await getScheduleDays(existingBooking.scheduleId);

        if (scheduleDays.length === 0) {
            return res.status(400).json({
                message: 'The schedule for this booking could not be found.',
            });
        }

        if (!scheduleDays.includes(normalizedDay)) {
            return res.status(400).json({
                message: `Selected day must be one of this schedule's operating days: ${scheduleDays.join(', ')}.`,
            });
        }

        const updatedBooking = await updateBooking(requestedId, {
            ticketClass: normalizedClass,
            selectedDay: normalizedDay,
            passengers,
        });

        if (!updatedBooking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }

        return res.status(200).json(updatedBooking);
    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({
                message: 'Missing or invalid booking fields.',
            });
        }

        console.error('Error updating booking:', error);

        return res.status(500).json({
            message: 'An error occurred while updating the booking.',
        });
    }
};

const deleteBookingHandler = async (req, res) => {
    const requestedId = req.params.id;

    try {
        const existingBooking = await getBookingById(requestedId);

        if (!existingBooking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }

        if (!canManageBooking(existingBooking, req.user)) {
            return res.status(403).json({
                message: 'You do not have permission to change this booking.',
            });
        }

        await deleteBooking(requestedId);

        return res.status(204).send();
    } catch (error) {
        console.error('Error deleting booking:', error);

        return res.status(500).json({
            message: 'An error occurred while deleting the booking.',
        });
    }
};

// EJS Controllers

const bookingPage = async (req, res, next) => {
    try {
        const { scheduleId } = req.params;
        const db = getDb();

        const schedule = await db.collection('schedules').findOne({
            id: Number(scheduleId),
        });

        if (!schedule) {
            const error = new Error('Schedule not found');
            error.status = 404;
            return next(error);
        }

        const trip = await db.collection('trips').findOne({
            id: schedule.tripId,
        });

        if (!trip) {
            const error = new Error('Trip not found');
            error.status = 404;
            return next(error);
        }

        const ticketClasses = await db.collection('ticketClasses')
            .find({})
            .toArray();

        const ticketOptions = ticketClasses.map((ticketClass) => ({
            class: ticketClass.class,
            name: ticketClass.name,
            price: trip.distance * ticketClass.pricePerKm,
            amenities: ticketClass.amenities,
            description: ticketClass.description,
        }));

        return res.render('trips/book', {
            title: 'Book Trip',
            schedule,
            ticketOptions,
        });
    } catch (error) {
        return next(error);
    }
};

const processBookingRequest = async (req, res, next) => {
    try {
        const {
            scheduleId,
            ticketClass,
            selectedDay,
            passengers,
        } = req.body ?? {};

        // Validate required fields
        if (!scheduleId || !ticketClass || !selectedDay) {
            return res.status(400).send(
                'Please complete all required booking fields.'
            );
        }

        // Validate schedule ID
        const parsedScheduleId = Number(scheduleId);

        if (!Number.isInteger(parsedScheduleId) || parsedScheduleId <= 0) {
            return res.status(400).send('Invalid schedule ID.');
        }

        const db = getDb();

        // Retrieve the schedule from the database
        const schedule = await db.collection('schedules').findOne({
            id: parsedScheduleId,
        });

        if (!schedule) {
            return res.status(404).send('Schedule not found.');
        }

        // Validate selected operating day
        const normalizedDay = String(selectedDay).trim().toLowerCase();

        const scheduleDays = Array.isArray(schedule.daysOfWeek)
            ? schedule.daysOfWeek.map(day => String(day).trim().toLowerCase())
            : [];

        if (!scheduleDays.includes(normalizedDay)) {
            return res.status(400).send(
                'The selected day is not available for this schedule.'
            );
        }

        // Validate that the trip associated with the schedule exists
        const trip = await db.collection('trips').findOne({
            id: schedule.tripId,
        });

        if (!trip) {
            return res.status(404).send('Trip not found.');
        }

        // Create booking using trusted database values
        const booking = await createBooking({
            id: generateConfirmationCode(),
            userId: req.user.id,
            scheduleId: parsedScheduleId,
            tripId: schedule.tripId,
            ticketClass: String(ticketClass).trim().toLowerCase(),
            selectedDay: normalizedDay,
            passengers: Array.isArray(passengers) ? passengers : [],
        });

        return res.redirect(`/trips/confirmation/${booking.id}`);
    } catch (error) {
        if (error.name === 'ValidationError') {
            console.error('Invalid booking request:', error.message);

            return res
                .status(400)
                .send('Invalid booking request. Please check your details and try again.');
        }

        return next(error);
    }
};

const bookingConfirmationPage = async (req, res, next) => {
    try {
        const { confirmationId } = req.params;
        const booking = await getBookingById(confirmationId);

        if (!booking) {
            const notFoundError = new Error('Booking not found');
            notFoundError.status = 404;
            return next(notFoundError);
        }

        const isOwner = booking.userId === req.user.id;
        const isAdmin = req.user.role === 'admin';

        if (!isOwner && !isAdmin) {
            return res.status(403).render('errors/403', {
                title: 'Access Denied',
            });
        }

        return res.render('trips/confirm', {
            title: 'Trip Confirmation',
            confirmation: booking,
        });
    } catch (error) {
        return next(error);
    }
};

const bookingsAdminPage = async (req, res, next) => {
    try {
        const ticketClassOptions = await getTicketClassOptions();
        const admin = isAdmin(req.user);

        return res.render('bookings', {
            title: admin ? 'Bookings Admin' : 'My Bookings',
            heading: admin ? 'Bookings Admin' : 'My Bookings',
            description: admin
                ? 'Every booking made on the Kizuna Rail network.'
                : 'The bookings where you are listed as a passenger.',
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
