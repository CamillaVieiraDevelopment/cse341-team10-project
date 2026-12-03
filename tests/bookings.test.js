import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import bookingsApiRouter from '../src/routes/bookings-api.js';
import { createBooking, getBookingById } from '../src/models/bookings.js';

// A small app with only the bookings API and a stand-in signed-in user.
// A null user means "signed out", so the real login guard answers with 401.
const buildApp = (user) => {
    const app = express();

    app.use(express.json());
    app.use((req, res, next) => {
        req.user = user;

        return next();
    });
    app.use('/api/bookings', bookingsApiRouter);

    return app;
};

const adminUser = {
    id: 'admin-1',
    name: 'Admin User',
    email: 'admin@example.com',
    role: 'admin',
};

const janeUser = {
    id: 'user-1',
    name: 'Jane Tester',
    email: 'jane@example.com',
    role: 'customer',
};

const strangerUser = {
    id: 'user-3',
    name: 'Stranger',
    email: 'stranger@example.com',
    role: 'customer',
};

const noEmailUser = {
    id: 'user-2',
    name: 'No Email',
    role: 'customer',
};

const buildPassenger = (firstName, email) => {
    return {
        firstName,
        lastName: 'Tester',
        email,
        phone: '+1 555-0100',
    };
};

// Schedule 1 in the seed data belongs to alpine-panorama and runs Monday to Friday.
const buildBooking = (id, passengers) => {
    return {
        id,
        userId: 'creator-1',
        scheduleId: 1,
        tripId: 'alpine-panorama',
        ticketClass: 'standard',
        selectedDay: 'monday',
        passengers,
    };
};

beforeEach(async () => {
    // tests/setup.js resets the database before this hook runs.
    // Jane's passenger email uses different capitalization on purpose.
    await createBooking(
        buildBooking('JANE-1', [buildPassenger('Jane', 'Jane@Example.com')])
    );
    await createBooking(
        buildBooking('BOB-1', [buildPassenger('Bob', 'bob@example.com')])
    );
});

describe('signed out', () => {
    test('GET /api/bookings returns 401', async () => {
        const response = await request(buildApp(null)).get('/api/bookings');

        expect(response.status).toBe(401);
        expect(response.body).toEqual({ message: 'Authentication required.' });
    });

    test('PUT /api/bookings/:id returns 401', async () => {
        const response = await request(buildApp(null))
            .put('/api/bookings/JANE-1')
            .send({});

        expect(response.status).toBe(401);
    });

    test('DELETE /api/bookings/:id returns 401 and deletes nothing', async () => {
        const response = await request(buildApp(null)).delete('/api/bookings/JANE-1');

        expect(response.status).toBe(401);
        expect(await getBookingById('JANE-1')).not.toBeNull();
    });
});

describe('GET /api/bookings', () => {
    test('returns every booking for an admin', async () => {
        const response = await request(buildApp(adminUser)).get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body).toHaveLength(2);
    });

    test('returns only the bookings where the user is a passenger', async () => {
        const response = await request(buildApp(janeUser)).get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body).toHaveLength(1);
        expect(response.body[0].id).toBe('JANE-1');
    });

    test('returns an empty list when the user is on no bookings', async () => {
        const response = await request(buildApp(strangerUser)).get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body).toEqual([]);
    });

    test('returns an empty list when the session has no email', async () => {
        const response = await request(buildApp(noEmailUser)).get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body).toEqual([]);
    });
});

const validUpdate = () => {
    return {
        ticketClass: 'premium',
        selectedDay: 'friday',
        passengers: [buildPassenger('Jane', 'jane@example.com')],
    };
};

const noPermission = {
    message: 'You do not have permission to change this booking.',
};

describe('PUT /api/bookings/:id', () => {
    test('lets a passenger update their own booking', async () => {
        const response = await request(buildApp(janeUser))
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(200);
        expect(response.body.id).toBe('JANE-1');
        expect(response.body.selectedDay).toBe('friday');

        const savedBooking = await getBookingById('JANE-1');

        expect(savedBooking.ticketClass).toBe('premium');
        expect(savedBooking.selectedDay).toBe('friday');
    });

    test('lets an admin update any booking', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/BOB-1')
            .send(validUpdate());

        expect(response.status).toBe(200);
        expect(response.body.selectedDay).toBe('friday');
    });

    test('saves the day and ticket class in lowercase', async () => {
        const response = await request(buildApp(janeUser))
            .put('/api/bookings/JANE-1')
            .send({ ...validUpdate(), ticketClass: ' PREMIUM ', selectedDay: 'FRIDAY' });

        expect(response.status).toBe(200);
        expect(response.body.ticketClass).toBe('premium');
        expect(response.body.selectedDay).toBe('friday');
    });

    test('returns 403 when the user is not a passenger on the booking', async () => {
        const response = await request(buildApp(strangerUser))
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(403);
        expect(response.body).toEqual(noPermission);

        const savedBooking = await getBookingById('JANE-1');

        expect(savedBooking.selectedDay).toBe('monday');
    });

    test('returns 403 when the session has no email', async () => {
        const response = await request(buildApp(noEmailUser))
            .put('/api/bookings/JANE-1')
            .send(validUpdate());

        expect(response.status).toBe(403);
        expect(response.body).toEqual(noPermission);
    });

    test('returns 404 when the booking does not exist', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/NOPE')
            .send(validUpdate());

        expect(response.status).toBe(404);
        expect(response.body).toEqual({ message: 'Booking not found.' });
    });

    test('reports 404 before 400 for an unknown booking', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/bookings/NOPE')
            .send({});

        expect(response.status).toBe(404);
    });

    test('reports 403 before 400 for someone else\'s booking', async () => {
        const response = await request(buildApp(strangerUser))
            .put('/api/bookings/JANE-1')
            .send({});

        expect(response.status).toBe(403);
    });

    test('returns 400 when a required field is missing', async () => {
        const update = validUpdate();

        delete update.selectedDay;

        const response = await request(buildApp(janeUser))
            .put('/api/bookings/JANE-1')
            .send(update);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({ message: 'Missing or invalid booking fields.' });

        const savedBooking = await getBookingById('JANE-1');

        expect(savedBooking.selectedDay).toBe('monday');
    });

    test('returns 400 when a passenger is missing an email', async () => {
        const update = validUpdate();

        update.passengers = [
            { firstName: 'Jane', lastName: 'Tester', phone: '+1 555-0100' },
        ];

        const response = await request(buildApp(janeUser))
            .put('/api/bookings/JANE-1')
            .send(update);

        expect(response.status).toBe(400);

        const savedBooking = await getBookingById('JANE-1');

        expect(savedBooking.passengers[0].email).toBe('Jane@Example.com');
    });

    test('returns 400 when the request has no body', async () => {
        const response = await request(buildApp(janeUser)).put('/api/bookings/JANE-1');

        expect(response.status).toBe(400);
    });

    test('returns 400 when the day is not one the schedule operates on', async () => {
        const response = await request(buildApp(janeUser))
            .put('/api/bookings/JANE-1')
            .send({ ...validUpdate(), selectedDay: 'sunday' });

        expect(response.status).toBe(400);
        expect(response.body.message).toContain('operating days');

        const savedBooking = await getBookingById('JANE-1');

        expect(savedBooking.selectedDay).toBe('monday');
    });

    test('returns 400 when the ticket class is unknown', async () => {
        const response = await request(buildApp(janeUser))
            .put('/api/bookings/JANE-1')
            .send({ ...validUpdate(), ticketClass: 'nonsense' });

        expect(response.status).toBe(400);
        expect(response.body.message).toContain('must be one of');
        expect(response.body.message).toContain('standard, premium, first');

        const savedBooking = await getBookingById('JANE-1');

        expect(savedBooking.ticketClass).toBe('standard');
    });

    test('returns 400 when the ticket class is not text', async () => {
        const response = await request(buildApp(janeUser))
            .put('/api/bookings/JANE-1')
            .send({ ...validUpdate(), ticketClass: 5 });

        expect(response.status).toBe(400);
    });

    test('ignores attempts to change the id, trip, schedule, or owner', async () => {
        const response = await request(buildApp(janeUser))
            .put('/api/bookings/JANE-1')
            .send({
                ...validUpdate(),
                id: 'HACKED',
                tripId: 'other-trip',
                scheduleId: 99,
                userId: 'someone-else',
            });

        expect(response.status).toBe(200);
        expect(response.body.id).toBe('JANE-1');
        expect(response.body.tripId).toBe('alpine-panorama');
        expect(response.body.scheduleId).toBe(1);
        expect(response.body.userId).toBe('creator-1');

        const savedBooking = await getBookingById('JANE-1');

        expect(savedBooking.userId).toBe('creator-1');
    });
});

describe('DELETE /api/bookings/:id', () => {
    test('lets a passenger delete their own booking', async () => {
        const response = await request(buildApp(janeUser)).delete('/api/bookings/JANE-1');

        expect(response.status).toBe(204);
        expect(await getBookingById('JANE-1')).toBeNull();
    });

    test('lets an admin delete any booking', async () => {
        const response = await request(buildApp(adminUser)).delete('/api/bookings/BOB-1');

        expect(response.status).toBe(204);
        expect(await getBookingById('BOB-1')).toBeNull();
    });

    test('returns 403 when the user is not a passenger on the booking', async () => {
        const response = await request(buildApp(strangerUser)).delete('/api/bookings/JANE-1');

        expect(response.status).toBe(403);
        expect(response.body).toEqual(noPermission);
        expect(await getBookingById('JANE-1')).not.toBeNull();
    });

    test('returns 403 when the session has no email', async () => {
        const response = await request(buildApp(noEmailUser)).delete('/api/bookings/JANE-1');

        expect(response.status).toBe(403);
        expect(await getBookingById('JANE-1')).not.toBeNull();
    });

    test('returns 404 when the booking does not exist', async () => {
        const response = await request(buildApp(adminUser)).delete('/api/bookings/NOPE');

        expect(response.status).toBe(404);
        expect(response.body).toEqual({ message: 'Booking not found.' });
    });

    test('returns 404 when the booking was already deleted', async () => {
        const first = await request(buildApp(janeUser)).delete('/api/bookings/JANE-1');
        const second = await request(buildApp(janeUser)).delete('/api/bookings/JANE-1');

        expect(first.status).toBe(204);
        expect(second.status).toBe(404);
    });

    test('deleting one booking leaves the others in place', async () => {
        await request(buildApp(janeUser)).delete('/api/bookings/JANE-1');

        expect(await getBookingById('BOB-1')).not.toBeNull();
    });
});