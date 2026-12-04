import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('Trip and schedule relationships', () => {
    test('a known schedule references the correct trip', async () => {
        const schedulesResponse = await request(app)
            .get('/api/trips/alpine-panorama/schedules');

        const tripResponse = await request(app)
            .get('/api/trips/alpine-panorama');

        expect(schedulesResponse.status).toBe(200);
        expect(tripResponse.status).toBe(200);

        const schedule = schedulesResponse.body.find(
            (item) => item.id === 1
        );

        expect(schedule).toBeDefined();
        expect(schedule.tripId).toBe(tripResponse.body.id);
    });

    test('returns only active schedules for the selected trip', async () => {
        const response = await request(app)
            .get('/api/trips/alpine-panorama/schedules');

        expect(response.status).toBe(200);
        expect(response.body).toBeInstanceOf(Array);

        expect(response.body.map((schedule) => schedule.id))
            .toEqual([1, 2]);

        response.body.forEach((schedule) => {
            expect(schedule.tripId).toBe('alpine-panorama');
            expect(schedule.status).toBe(true);
        });
    });

    test('returns schedules ordered by departure time', async () => {
        const response = await request(app)
            .get('/api/trips/alpine-panorama/schedules');

        expect(response.status).toBe(200);

        const departureTimes = response.body.map(
            (schedule) => schedule.departureTime
        );

        expect(departureTimes).toEqual(['08:30', '13:15']);
    });

    test('does not return inactive schedules', async () => {
        const response = await request(app)
            .get('/api/trips/coastal-breeze/schedules');

        expect(response.status).toBe(200);

        expect(response.body.map((schedule) => schedule.id))
            .toEqual([3]);

        expect(response.body.every((schedule) => schedule.status))
            .toBe(true);
    });

    test('returns an empty array when a trip has no matching schedules', async () => {
        const response = await request(app)
            .get('/api/trips/nonexistent-trip/schedules');

        expect(response.status).toBe(200);
        expect(response.body).toEqual([]);
    });
});
