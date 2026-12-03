
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';

import tripsApiRouter from '../src/routes/trips-api.js';
import Trip from '../src/models/schemas/trips.js';
import { getDb } from '../src/db/connect.js';

// Simulates authenticated and unauthenticated users.
const buildApp = (user) => {
    const app = express();

    app.use(express.json());

    app.use((req, res, next) => {
        req.user = user;
        return next();
    });

    app.use('/api/trips', tripsApiRouter);

    return app;
};

const adminUser = {
    id: 'admin-1',
    name: 'Admin User',
    email: 'admin@example.com',
    role: 'admin'
};

const customerUser = {
    id: 'customer-1',
    name: 'Customer User',
    email: 'customer@example.com',
    role: 'customer'
};

// Valid trip data based on the Trip schema.
const buildTrip = (id = 'crud-test-trip') => ({
    id,
    name: 'Kyoto Mountain Express',
    description: 'A scenic train journey through the mountains of Kyoto.',
    region: 'Kansai',
    startStation: 'Kyoto',
    endStation: 'Nara',
    duration: '2 hours',
    distance: 45,
    highlights: ['Mountain views', 'Historic stations'],
    bestSeason: 'Spring',
    operatingMonths: [3, 4, 5]
});

// Creates a separate trip for update and delete tests.
// It has no associated schedules or bookings.
beforeEach(async () => {
    await Trip.createIndexes();
    await Trip.create(buildTrip());
});

describe('POST /api/trips', () => {
    test('returns 401 when the user is not authenticated', async () => {
        const response = await request(buildApp(null))
            .post('/api/trips')
            .send(buildTrip('unauthorized-trip'));

        expect(response.status).toBe(401);
    });

    test('returns 403 when the user is not an admin', async () => {
        const response = await request(buildApp(customerUser))
            .post('/api/trips')
            .send(buildTrip('customer-trip'));

        expect(response.status).toBe(403);
    });

    test('allows an admin to create a trip', async () => {
        const tripData = buildTrip('new-admin-trip');

        const response = await request(buildApp(adminUser))
            .post('/api/trips')
            .send(tripData);

        expect(response.status).toBe(201);
        expect(response.body.id).toBe('new-admin-trip');
        expect(response.body.name).toBe(tripData.name);

        const savedTrip = await Trip.findOne({
            id: 'new-admin-trip'
        }).lean();

        expect(savedTrip).not.toBeNull();
        expect(savedTrip.region).toBe('Kansai');
    });

    test('returns 400 when required trip data is missing', async () => {
        const tripData = buildTrip('invalid-trip');
        delete tripData.name;

        const response = await request(buildApp(adminUser))
            .post('/api/trips')
            .send(tripData);

        expect(response.status).toBe(400);

        const savedTrip = await Trip.findOne({
            id: 'invalid-trip'
        });

        expect(savedTrip).toBeNull();
    });

    test('returns 400 when the request contains unsupported fields', async () => {
        const tripData = {
            ...buildTrip('unsupported-trip'),
            unexpectedField: 'not allowed'
        };

        const response = await request(buildApp(adminUser))
            .post('/api/trips')
            .send(tripData);

        expect(response.status).toBe(400);

        expect(await Trip.findOne({
            id: 'unsupported-trip'
        })).toBeNull();
    });

    test('returns 400 when operating months are invalid', async () => {
        const tripData = {
            ...buildTrip('invalid-month-trip'),
            operatingMonths: [1, 13]
        };

        const response = await request(buildApp(adminUser))
            .post('/api/trips')
            .send(tripData);

        expect(response.status).toBe(400);
    });

    test('returns 409 when a trip ID already exists', async () => {
        const response = await request(buildApp(adminUser))
            .post('/api/trips')
            .send(buildTrip());

        expect(response.status).toBe(409);

        expect(response.body).toEqual({
            message: 'A trip with this ID already exists.'
        });
    });
});

describe('PUT /api/trips/:id', () => {
    test('returns 401 when the user is not authenticated', async () => {
        const response = await request(buildApp(null))
            .put('/api/trips/crud-test-trip')
            .send({ name: 'Updated Trip' });

        expect(response.status).toBe(401);
    });

    test('returns 403 when the user is not an admin', async () => {
        const response = await request(buildApp(customerUser))
            .put('/api/trips/crud-test-trip')
            .send({ name: 'Updated Trip' });

        expect(response.status).toBe(403);
    });

    test('allows an admin to update a trip', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/trips/crud-test-trip')
            .send({
                name: 'Updated Kyoto Express',
                distance: 60
            });

        expect(response.status).toBe(200);
        expect(response.body.name).toBe('Updated Kyoto Express');
        expect(response.body.distance).toBe(60);

        const savedTrip = await Trip.findOne({
            id: 'crud-test-trip'
        }).lean();

        expect(savedTrip.name).toBe('Updated Kyoto Express');
        expect(savedTrip.distance).toBe(60);
    });

    test('returns 404 when the trip does not exist', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/trips/nonexistent-trip')
            .send({ name: 'Updated Trip' });

        expect(response.status).toBe(404);

        expect(response.body).toEqual({
            message: 'Trip not found.'
        });
    });

    test('returns 400 when the update contains unsupported fields', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/trips/crud-test-trip')
            .send({
                name: 'Updated Trip',
                unsupportedField: 'not allowed'
            });

        expect(response.status).toBe(400);

        const savedTrip = await Trip.findOne({
            id: 'crud-test-trip'
        }).lean();

        expect(savedTrip.name).toBe('Kyoto Mountain Express');
    });

    test('does not allow changing the trip ID', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/trips/crud-test-trip')
            .send({
                id: 'changed-trip-id',
                name: 'Updated Trip'
            });

        expect(response.status).toBe(400);

        expect(await Trip.findOne({
            id: 'changed-trip-id'
        })).toBeNull();
    });

    test('returns 400 when the update contains invalid data', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/trips/crud-test-trip')
            .send({ distance: -10 });

        expect(response.status).toBe(400);

        const savedTrip = await Trip.findOne({
            id: 'crud-test-trip'
        }).lean();

        expect(savedTrip.distance).toBe(45);
    });

    test('returns 400 when the update body is empty', async () => {
        const response = await request(buildApp(adminUser))
            .put('/api/trips/crud-test-trip')
            .send({});

        expect(response.status).toBe(400);
    });
});

describe('DELETE /api/trips/:id', () => {
    test('returns 401 when the user is not authenticated', async () => {
        const response = await request(buildApp(null))
            .delete('/api/trips/crud-test-trip');

        expect(response.status).toBe(401);
    });

    test('returns 403 when the user is not an admin', async () => {
        const response = await request(buildApp(customerUser))
            .delete('/api/trips/crud-test-trip');

        expect(response.status).toBe(403);
    });

    test('allows an admin to delete a trip without associations', async () => {
        const response = await request(buildApp(adminUser))
            .delete('/api/trips/crud-test-trip');

        expect(response.status).toBe(200);

        expect(response.body).toEqual({
            message: 'Trip deleted successfully.'
        });

        expect(await Trip.findOne({
            id: 'crud-test-trip'
        })).toBeNull();
    });

    test('returns 404 when the trip does not exist', async () => {
        const response = await request(buildApp(adminUser))
            .delete('/api/trips/nonexistent-trip');

        expect(response.status).toBe(404);

        expect(response.body).toEqual({
            message: 'Trip not found.'
        });
    });

    test('returns 409 when the trip has associated schedules', async () => {
        const response = await request(buildApp(adminUser))
            .delete('/api/trips/alpine-panorama');

        expect(response.status).toBe(409);

        expect(await Trip.findOne({
            id: 'alpine-panorama'
        })).not.toBeNull();
    });

    test('returns 409 when the trip has associated bookings', async () => {
        const db = getDb();

        await db.collection('bookings').insertOne({
            id: 'TEST-BOOKING',
            tripId: 'crud-test-trip'
        });

        const response = await request(buildApp(adminUser))
            .delete('/api/trips/crud-test-trip');

        expect(response.status).toBe(409);

        expect(await Trip.findOne({
            id: 'crud-test-trip'
        })).not.toBeNull();
    });
});
