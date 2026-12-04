import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/schedules', () => {
    test('returns all seeded schedules', async () => {
        const response = await request(app)
            .get('/api/schedules');

        expect(response.status).toBe(200);
        expect(response.headers['content-type'])
            .toContain('application/json');

        expect(response.body).toBeInstanceOf(Array);
        expect(response.body).toHaveLength(14);

        expect(response.body[0]).toEqual(
            expect.objectContaining({
                id: 1,
                tripId: 'alpine-panorama',
                departureTime: '08:30',
                arrivalTime: '13:00',
                status: true
            })
        );
    });

    test('returns schedules with the expected fields', async () => {
        const response = await request(app)
            .get('/api/schedules');

        expect(response.status).toBe(200);

        response.body.forEach((schedule) => {
            expect(schedule).toEqual(
                expect.objectContaining({
                    id: expect.any(Number),
                    tripId: expect.any(String),
                    departureTime: expect.any(String),
                    arrivalTime: expect.any(String),
                    daysOfWeek: expect.any(Array),
                    status: expect.any(Boolean)
                })
            );
        });
    });
});

describe('GET /api/schedules/:id', () => {
    test('returns a specific schedule by ID', async () => {
        const response = await request(app)
            .get('/api/schedules/1');

        expect(response.status).toBe(200);
        expect(response.headers['content-type'])
            .toContain('application/json');

        expect(response.body).toEqual(
            expect.objectContaining({
                id: 1,
                tripId: 'alpine-panorama',
                departureTime: '08:30',
                arrivalTime: '13:00',
                status: true
            })
        );
    });

    test('returns 404 when the schedule does not exist', async () => {
        const response = await request(app)
            .get('/api/schedules/999');

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            message: 'Schedule not found.'
        });
    });

    test.each([
        'abc',
        '0',
        '-1',
        '1.5'
    ])('returns 400 for invalid schedule ID: %s', async (id) => {
        const response = await request(app)
            .get(`/api/schedules/${id}`);

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
            message: 'Invalid schedule ID.'
        });
    });
});
