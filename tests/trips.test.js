import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/trips', () => {
    test('returns all trips as a successful JSON array', async () => {
        const response = await request(app).get('/api/trips');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/json');
        expect(response.body).toBeInstanceOf(Array);
        expect(response.body).toHaveLength(6);
    });

    test('returns seeded trips with their important fields', async () => {
        const response = await request(app).get('/api/trips');

        expect(response.status).toBe(200);
        expect(response.body).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 'alpine-panorama',
                    name: 'Alpine Panorama Express',
                    region: 'central',
                    startStation: 'nagoya',
                    endStation: 'toyama',
                    bestSeason: 'autumn',
                    distance: 180,
                    highlights: expect.arrayContaining([
                        'Mount Tateyama views',
                    ]),
                }),
            ])
        );
    });

    test('returns a specific seeded trip by ID', async () => {
        const response = await request(app).get(
            '/api/trips/alpine-panorama'
        );

        expect(response.status).toBe(200);
        expect(response.body).toEqual(
            expect.objectContaining({
                id: 'alpine-panorama',
                name: 'Alpine Panorama Express',
                description: expect.any(String),
                region: 'central',
                bestSeason: 'autumn',
                operatingMonths: expect.any(Array),
            })
        );
    });

    test('returns 404 when the trip does not exist', async () => {
        const response = await request(app).get(
            '/api/trips/nonexistent-trip'
        );

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            message: 'Trip not found.',
        });
    });
});
