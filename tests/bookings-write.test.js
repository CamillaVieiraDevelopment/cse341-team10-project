import request from 'supertest';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';
import { createBooking, getBookingById } from '../src/models/bookings.js';
import bookingModel from '../src/models/schemas/bookings.js';
import { getTicketClassesForDay } from '../src/models/ticket-classes.js';
import { createTestUser, loginAs } from './helpers/auth.js';

// Each real user takes a moment to create (the password is hashed for real).
vi.setConfig({ testTimeout: 20000 });

// Seed data used here: schedule 1 belongs to the alpine-panorama trip and runs
// on monday and friday (not sunday). "standard" is available on monday,
// "premium" on friday, and "first" is not available on monday.
const buildPassenger = (firstName, email) => ({
    firstName,
    lastName: 'Tester',
    email,
    phone: '+1 555-0100',
});

const createJane = () => {
    return createTestUser({
        roleName: 'customer',
        name: 'Jane Tester',
        username: 'jane',
        email: 'jane@example.com',
    });
};

const createBob = () => {
    return createTestUser({
        roleName: 'customer',
        name: 'Bob Tester',
        username: 'bob',
        email: 'bob@example.com',
    });
};

const createAdmin = () => {
    return createTestUser({
        roleName: 'admin',
        name: 'Admin User',
        username: 'admin',
        email: 'admin@example.com',
    });
};

// The price the app should calculate: trip distance times the class price per km.
const expectedPricePerTicket = async (day, ticketClass) => {
    const trip = await getDb().collection('trips').findOne({
        id: 'alpine-panorama',
    });
    const ticketClasses = await getTicketClassesForDay(day);
    const ticket = ticketClasses.find((item) => item.class === ticketClass);

    return Number(trip.distance) * Number(ticket.pricePerKm);
};

// Builds the form body the booking page sends.
const buildBookingForm = ({
    scheduleId = '1',
    ticketClass = 'standard',
    selectedDay = 'monday',
    passengers = [
        buildPassenger('Ashley', 'ashley@example.com'),
        buildPassenger('Caroline', 'caroline@example.com'),
    ],
} = {}) => {
    const form = new URLSearchParams({ scheduleId, ticketClass, selectedDay });

    passengers.forEach((passenger, index) => {
        Object.entries(passenger).forEach(([field, value]) => {
            form.append(`passengers[${index}][${field}]`, value);
        });
    });

    return form.toString();
};

const nineTooManyPassengers = Array.from({ length: 9 }, (unused, index) => {
    return buildPassenger(`Passenger${index}`, `passenger${index}@example.com`);
});

describe('Creating a booking (POST /trips/book)', () => {
    test('redirects to the login page when signed out and saves nothing', async () => {
        const response = await request(app)
            .post('/trips/book')
            .type('form')
            .send(buildBookingForm());

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');
        expect(await bookingModel.countDocuments()).toBe(0);
    });

    test('saves a booking for the signed-in user and redirects to its confirmation page', async () => {
        const jane = await createJane();
        const agent = await loginAs('jane@example.com');

        const response = await agent
            .post('/trips/book')
            .type('form')
            .send(buildBookingForm());

        expect(response.status).toBe(302);

        const savedBookings = await bookingModel
            .find({ userId: jane._id.toString() })
            .lean();

        expect(savedBookings).toHaveLength(1);

        const saved = savedBookings[0];
        const pricePerTicket = await expectedPricePerTicket('monday', 'standard');

        expect(response.headers.location).toBe(`/trips/confirmation/${saved.id}`);
        expect(saved).toMatchObject({
            scheduleId: 1,
            tripId: 'alpine-panorama',
            ticketClass: 'standard',
            selectedDay: 'monday',
            pricePerTicket,
            totalPrice: pricePerTicket * 2,
        });
        expect(saved.passengers).toHaveLength(2);
        expect(saved.passengers[0]).toMatchObject({
            firstName: 'Ashley',
            email: 'ashley@example.com',
        });
    });

    test.each([
        [
            'a ticket class that is not available on the selected day',
            { ticketClass: 'first' },
            400,
            'The selected ticket class is not available on this day.',
        ],
        [
            'a day the schedule does not run',
            { selectedDay: 'sunday' },
            400,
            'The selected day is not available for this schedule.',
        ],
        [
            'an unknown ticket class',
            { ticketClass: 'nonsense' },
            400,
            'Ticket Class must be one of',
        ],
        [
            'an unknown schedule',
            { scheduleId: '99999' },
            404,
            'Schedule not found.',
        ],
        [
            'no passengers',
            { passengers: [] },
            400,
            'A booking must have between 1 and 8 passengers.',
        ],
        [
            'more than 8 passengers',
            { passengers: nineTooManyPassengers },
            400,
            'A booking must have between 1 and 8 passengers.',
        ],
        [
            'a passenger with a missing email',
            { passengers: [buildPassenger('Ashley', '')] },
            400,
            'Please complete all passenger information.',
        ],
    ])('rejects %s and saves nothing', async (name, options, status, message) => {
        await createJane();
        const agent = await loginAs('jane@example.com');

        const response = await agent
            .post('/trips/book')
            .type('form')
            .send(buildBookingForm(options));

        expect(response.status).toBe(status);
        expect(response.text).toContain(message);
        expect(await bookingModel.countDocuments()).toBe(0);
    });
});

// Jane and Bob each made one booking, and each is a passenger on their own.
const setUpBookings = async () => {
    const jane = await createJane();
    const bob = await createBob();

    await createBooking({
        id: 'JANE-1',
        userId: jane._id.toString(),
        scheduleId: 1,
        tripId: 'alpine-panorama',
        ticketClass: 'standard',
        selectedDay: 'monday',
        pricePerTicket: 100,
        totalPrice: 100,
        passengers: [buildPassenger('Jane', 'jane@example.com')],
    });

    await createBooking({
        id: 'BOB-1',
        userId: bob._id.toString(),
        scheduleId: 1,
        tripId: 'alpine-panorama',
        ticketClass: 'standard',
        selectedDay: 'monday',
        pricePerTicket: 100,
        totalPrice: 100,
        passengers: [buildPassenger('Bob', 'bob@example.com')],
    });
};

const validUpdate = () => ({
    ticketClass: 'premium',
    selectedDay: 'friday',
    passengers: [
        {
            firstName: 'Updated',
            lastName: 'Passenger',
            email: 'updated@example.com',
            phone: '+1 555-0199',
        },
    ],
});

describe('Updating a booking (PUT /api/bookings/:id)', () => {
    beforeEach(setUpBookings);

    test('returns 401 when signed out and changes nothing', async () => {
        const response = await request(app)
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(401);
        expect(response.body).toEqual({ message: 'Authentication required.' });

        const saved = await getBookingById('JANE-1');
        expect(saved.selectedDay).toBe('monday');
    });

    test('lets an admin update any booking and recalculates the prices', async () => {
        await createAdmin();
        const agent = await loginAs('admin@example.com');

        const response = await agent
            .put('/api/bookings/BOB-1')
            .send(validUpdate());

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({
            id: 'BOB-1',
            selectedDay: 'friday',
            ticketClass: 'premium',
        });

        const saved = await getBookingById('BOB-1');
        const pricePerTicket = await expectedPricePerTicket('friday', 'premium');

        expect(saved).toMatchObject({
            selectedDay: 'friday',
            ticketClass: 'premium',
            pricePerTicket,
            totalPrice: pricePerTicket,
        });
        expect(saved.passengers[0]).toMatchObject({
            firstName: 'Updated',
            email: 'updated@example.com',
        });
    });

    test('lets a passenger update their own booking', async () => {
        const agent = await loginAs('jane@example.com');

        const response = await agent
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(200);

        const saved = await getBookingById('JANE-1');

        expect(saved.selectedDay).toBe('friday');
        expect(saved.ticketClass).toBe('premium');
    });

    test('returns 403 to a user who is not on the booking and changes nothing', async () => {
        const agent = await loginAs('bob@example.com');

        const response = await agent
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(403);
        expect(response.body).toEqual({
            message: 'You do not have permission to change this booking.',
        });

        const saved = await getBookingById('JANE-1');

        expect(saved.selectedDay).toBe('monday');
        expect(saved.ticketClass).toBe('standard');
    });

    test('returns 404 for a booking that does not exist', async () => {
        const agent = await loginAs('jane@example.com');

        const response = await agent
            .put('/api/bookings/NOPE')
            .send(validUpdate());

        expect(response.status).toBe(404);
    });

    test.each([
        ['a missing day', { selectedDay: undefined }],
        ['a day the schedule does not run', { selectedDay: 'sunday' }],
        ['an unknown ticket class', { ticketClass: 'nonsense' }],
        [
            'a ticket class that is not available that day',
            { ticketClass: 'first', selectedDay: 'monday' },
        ],
    ])('returns 400 for %s and changes nothing', async (name, changes) => {
        const agent = await loginAs('jane@example.com');

        const response = await agent
            .put('/api/bookings/JANE-1')
            .send({ ...validUpdate(), ...changes });

        expect(response.status).toBe(400);

        const saved = await getBookingById('JANE-1');

        expect(saved.selectedDay).toBe('monday');
        expect(saved.ticketClass).toBe('standard');
    });

    test('ignores attempts to change the id, trip, schedule, or owner', async () => {
        const agent = await loginAs('jane@example.com');
        const before = await getBookingById('JANE-1');

        const response = await agent
            .put('/api/bookings/JANE-1')
            .send({
                ...validUpdate(),
                id: 'HACKED',
                tripId: 'other-trip',
                scheduleId: 99,
                userId: 'someone-else',
            });

        expect(response.status).toBe(200);

        const saved = await getBookingById('JANE-1');

        expect(saved.id).toBe('JANE-1');
        expect(saved.tripId).toBe('alpine-panorama');
        expect(saved.scheduleId).toBe(1);
        expect(saved.userId).toBe(before.userId);
    });
});

describe('Deleting a booking (DELETE /api/bookings/:id)', () => {
    beforeEach(setUpBookings);

    test('returns 401 when signed out and keeps the booking', async () => {
        const response = await request(app).delete('/api/bookings/JANE-1');

        expect(response.status).toBe(401);
        expect(await getBookingById('JANE-1')).not.toBeNull();
    });

    test('lets an admin delete any booking and keeps the others', async () => {
        await createAdmin();
        const agent = await loginAs('admin@example.com');

        const response = await agent.delete('/api/bookings/BOB-1');

        expect(response.status).toBe(204);
        expect(await getBookingById('BOB-1')).toBeNull();
        expect(await getBookingById('JANE-1')).not.toBeNull();
    });

    test('lets a passenger delete their own booking', async () => {
        const agent = await loginAs('jane@example.com');

        const response = await agent.delete('/api/bookings/JANE-1');

        expect(response.status).toBe(204);
        expect(await getBookingById('JANE-1')).toBeNull();
    });

    test('returns 403 to a user who is not on the booking and keeps it', async () => {
        const agent = await loginAs('bob@example.com');

        const response = await agent.delete('/api/bookings/JANE-1');

        expect(response.status).toBe(403);
        expect(await getBookingById('JANE-1')).not.toBeNull();
    });

    test('returns 404 for a booking that does not exist', async () => {
        const agent = await loginAs('jane@example.com');

        const response = await agent.delete('/api/bookings/NOPE');

        expect(response.status).toBe(404);
    });
});