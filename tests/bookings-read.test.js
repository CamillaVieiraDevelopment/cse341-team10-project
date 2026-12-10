import { describe, expect, test, vi } from 'vitest';
import { createBooking } from '../src/models/bookings.js';
import { createTestUser, loginAs, loginAsNobody } from './helpers/auth.js';

// Each real user takes a moment to create (the password is hashed for real).
vi.setConfig({ testTimeout: 20000 });

// Schedule 1 in the seed data belongs to the alpine-panorama trip, and
// "standard" and "premium" are seeded ticket classes.
const buildBooking = ({ id, userId, passengerEmail, ticketClass = 'standard' }) => ({
    id,
    userId,
    scheduleId: 1,
    tripId: 'alpine-panorama',
    ticketClass,
    selectedDay: 'monday',
    pricePerTicket: 100,
    totalPrice: 100,
    passengers: [
        {
            firstName: 'Test',
            lastName: 'Passenger',
            email: passengerEmail,
            phone: '+1 555-0100',
        },
    ],
});

const createAdmin = () => {
    return createTestUser({
        roleName: 'admin',
        name: 'Admin User',
        username: 'admin',
        email: 'admin@example.com',
    });
};

// Creates Jane and Bob, each with the one booking they made.
const createCustomersWithBookings = async () => {
    const jane = await createTestUser({
        roleName: 'customer',
        name: 'Jane Tester',
        username: 'jane',
        email: 'jane@example.com',
    });

    const bob = await createTestUser({
        roleName: 'customer',
        name: 'Bob Tester',
        username: 'bob',
        email: 'bob@example.com',
    });

    await createBooking(buildBooking({
        id: 'JANE-1',
        userId: jane._id.toString(),
        passengerEmail: 'jane@example.com',
    }));

    await createBooking(buildBooking({
        id: 'BOB-1',
        userId: bob._id.toString(),
        passengerEmail: 'bob@example.com',
        ticketClass: 'premium',
    }));
};

const idsOf = (response) => {
    return response.body.items.map((booking) => booking.id).sort();
};

describe('GET /api/bookings', () => {
    test('returns 401 when signed out', async () => {
        const response = await (await loginAsNobody()).get('/api/bookings');

        expect(response.status).toBe(401);
        expect(response.body).toEqual({ message: 'Authentication required.' });
    });

    test('returns every booking, with its details, to an admin', async () => {
        await createCustomersWithBookings();
        await createAdmin();

        const agent = await loginAs('admin@example.com');
        const response = await agent.get('/api/bookings');

        expect(response.status).toBe(200);
        expect(idsOf(response)).toEqual(['BOB-1', 'JANE-1']);
        expect(response.body.totalItems).toBe(2);

        const janeBooking = response.body.items.find((booking) => {
            return booking.id === 'JANE-1';
        });

        expect(janeBooking).toMatchObject({
            id: 'JANE-1',
            tripId: 'alpine-panorama',
            scheduleId: 1,
            ticketClass: 'standard',
            selectedDay: 'monday',
            pricePerTicket: 100,
            totalPrice: 100,
        });
        expect(janeBooking.passengers[0].email).toBe('jane@example.com');
    });

    test('returns only their own booking to a standard user', async () => {
        await createCustomersWithBookings();

        const agent = await loginAs('jane@example.com');
        const response = await agent.get('/api/bookings');

        expect(response.status).toBe(200);
        expect(idsOf(response)).toEqual(['JANE-1']);
        expect(response.body.totalItems).toBe(1);
    });

    test('returns different bookings to different standard users', async () => {
        await createCustomersWithBookings();

        const agent = await loginAs('bob@example.com');
        const response = await agent.get('/api/bookings');

        expect(response.status).toBe(200);
        expect(idsOf(response)).toEqual(['BOB-1']);
        expect(response.body.totalItems).toBe(1);
    });

    test('returns an empty page to a user who is on no bookings', async () => {
        await createCustomersWithBookings();
        await createTestUser({
            roleName: 'customer',
            name: 'Carol Tester',
            username: 'carol',
            email: 'carol@example.com',
        });

        const agent = await loginAs('carol@example.com');
        const response = await agent.get('/api/bookings');

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([]);
        expect(response.body.totalItems).toBe(0);
    });
});

describe('GET /trips/confirmation/:confirmationId', () => {
    test('redirects to the login page when signed out', async () => {
        await createCustomersWithBookings();

        const response = await (await loginAsNobody())
            .get('/trips/confirmation/JANE-1');

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');
    });

    test('shows the booking to the user who made it', async () => {
        await createCustomersWithBookings();

        const agent = await loginAs('jane@example.com');
        const response = await agent.get('/trips/confirmation/JANE-1');

        expect(response.status).toBe(200);
        expect(response.text).toContain('JANE-1');
    });

    test('shows any booking to an admin', async () => {
        await createCustomersWithBookings();
        await createAdmin();

        const agent = await loginAs('admin@example.com');
        const response = await agent.get('/trips/confirmation/BOB-1');

        expect(response.status).toBe(200);
        expect(response.text).toContain('BOB-1');
    });

    test('returns 403 to a signed-in user who did not make the booking', async () => {
        await createCustomersWithBookings();

        const agent = await loginAs('jane@example.com');
        const response = await agent.get('/trips/confirmation/BOB-1');

        expect(response.status).toBe(403);
        expect(response.text).toContain('Access Denied');
        expect(response.text).not.toContain('BOB-1');
    });

    test('returns 404 for a booking code that does not exist', async () => {
        await createAdmin();

        const agent = await loginAs('admin@example.com');
        const response = await agent.get('/trips/confirmation/NOPE');

        expect(response.status).toBe(404);
    });
});