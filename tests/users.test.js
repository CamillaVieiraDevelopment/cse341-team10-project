import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';

import app from '../app.js';
import usersApiRouter from '../src/routes/users-api.js';
import { seedRoles } from '../src/db/seed-roles.js';
import {
    createUser,
    findUserByEmail,
    getUserById,
    verifyPassword,
} from '../src/models/users.js';

const buildApp = (user) => {
    const app = express();

    app.use(express.json());

    app.use((req, res, next) => {
        req.user = user;
        return next();
    });

    app.use('/api/users', usersApiRouter);

    return app;
};

let adminUser;
let janeUser;
let strangerUser;

beforeEach(async () => {
    const roles = await seedRoles();

    const adminRole = roles.find((role) => role.name === 'admin');
    const customerRole = roles.find((role) => role.name === 'customer');

    const admin = await createUser({
        name: 'Admin User',
        username: 'admin',
        email: 'admin@example.com',
        password: 'Password123!',
        role: adminRole._id,
    });

    const jane = await createUser({
        name: 'Jane Tester',
        username: 'jane',
        email: 'jane@example.com',
        password: 'Password123!',
        role: customerRole._id,
    });

    const stranger = await createUser({
        name: 'Stranger',
        username: 'stranger',
        email: 'stranger@example.com',
        password: 'Password123!',
        role: customerRole._id,
    });

    adminUser = {
        id: admin._id.toString(),
        name: admin.name,
        email: admin.email,
        role: 'admin',
    };

    janeUser = {
        id: jane._id.toString(),
        name: jane.name,
        email: jane.email,
        role: 'customer',
    };

    strangerUser = {
        id: stranger._id.toString(),
        name: stranger.name,
        email: stranger.email,
        role: 'customer',
    };
});

describe('GET /api/users', () => {
    test('returns all users for an admin', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(3);
        response.body.users.forEach((user) => {
            expect(user).not.toHaveProperty('passwordHash');
            expect(user).not.toHaveProperty('password');
        });
    });

    test('returns only the logged-in user for a customer', async () => {
        const response = await request(buildApp(janeUser))
            .get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].email).toBe('jane@example.com');
        expect(response.body.users[0]).not.toHaveProperty('passwordHash');
        expect(response.body.users[0]).not.toHaveProperty('password');
    });

    test('returns pagination metadata with default values', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body.pagination).toEqual({
            currentPage: 1,
            pageSize: 10,
            totalItems: 3,
            totalPages: 1,
        });
    });

    test('returns the correct users for the requested page', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/users?page=2&limit=2');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].username).toBe('stranger');

        expect(response.body.pagination).toEqual({
            currentPage: 2,
            pageSize: 2,
            totalItems: 3,
            totalPages: 2,
        });
    });

    test('returns users sorted by username', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/users');

        const usernames = response.body.users.map(
            (user) => user.username
        );

        expect(usernames).toEqual(['admin', 'jane', 'stranger']);
    });

    test('filters users by role', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/users?role=customer');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(2);

        response.body.users.forEach((user) => {
            expect(user.role.name).toBe('customer');
        });

        expect(response.body.pagination.totalItems).toBe(2);
    });
    test('searches users by name', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/users?search=Tester');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].name).toBe('Jane Tester');
        expect(response.body.pagination).toEqual({
            currentPage: 1,
            pageSize: 10,
            totalItems: 1,
            totalPages: 1,
        });
    });

    test('searches users by username', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/users?search=jane');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].username).toBe('jane');
        expect(response.body.pagination).toEqual({
            currentPage: 1,
            pageSize: 10,
            totalItems: 1,
            totalPages: 1,
        });
    });

    test('searches users by email', async () => {
           const response = await request(buildApp(adminUser))
            .get('/api/users?search=jane@example.com');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].email).toBe('jane@example.com');
        expect(response.body.pagination).toEqual({
            currentPage: 1,
            pageSize: 10,
            totalItems: 1,
            totalPages: 1,
        });
    });

    test('returns empty results and pagination metadata when no users match', async () => {
           const response = await request(buildApp(adminUser))
            .get('/api/users?search=no-such-user');

        expect(response.status).toBe(200);
        expect(response.body.users).toEqual([]);
        expect(response.body.pagination).toEqual({
            currentPage: 1,
            pageSize: 10,
            totalItems: 0,
            totalPages: 0,
        });
    });

    test('combines role filtering with pagination', async () => {
        const response = await request(buildApp(adminUser))
            .get('/api/users?role=customer&page=1&limit=1');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);

        expect(response.body.pagination).toEqual({
            currentPage: 1,
            pageSize: 1,
            totalItems: 2,
            totalPages: 2,
        });
    });

    test('rejects invalid pagination values', async () => {
        const invalidPage = await request(buildApp(adminUser))
            .get('/api/users?page=0');

        const invalidLimit = await request(buildApp(adminUser))
            .get('/api/users?limit=abc');

        const excessiveLimit = await request(buildApp(adminUser))
            .get('/api/users?limit=51');

        expect(invalidPage.status).toBe(400);
        expect(invalidLimit.status).toBe(400);
        expect(excessiveLimit.status).toBe(400);
    });
});

describe('GET /api/users/:id', () => {
    test('allows a customer to retrieve their own account', async () => {
        const response = await request(buildApp(janeUser))
            .get(`/api/users/${janeUser.id}`);

        expect(response.status).toBe(200);
        expect(response.body.user.email).toBe('jane@example.com');
        expect(response.body.user).not.toHaveProperty('passwordHash');
        expect(response.body.user).not.toHaveProperty('password');
    });

    test('prevents a customer from retrieving another user account', async () => {
        const response = await request(buildApp(janeUser))
            .get(`/api/users/${strangerUser.id}`);

        expect(response.status).toBe(403);
    });
    
    test('allows an admin to retrieve another user account', async () => {
        const response = await request(buildApp(adminUser))
            .get(`/api/users/${janeUser.id}`);

        expect(response.status).toBe(200);
        expect(response.body.user.email).toBe('jane@example.com');
        expect(response.body.user).not.toHaveProperty('passwordHash');
        expect(response.body.user).not.toHaveProperty('password');
    });

    
});

describe('PUT /api/users/:id', () => {
    test('allows a customer to update their own name', async () => {
        const response = await request(buildApp(janeUser))
            .put(`/api/users/${janeUser.id}`)
            .send({
                name: 'Jane Updated',
            });

        expect(response.status).toBe(200);
        expect(response.body.user.name).toBe('Jane Updated');

        const savedUser = await getUserById(janeUser.id);
        expect(savedUser.name).toBe('Jane Updated');
    });

    test('prevents a customer from updating another user account', async () => {
        const response = await request(buildApp(janeUser))
            .put(`/api/users/${strangerUser.id}`)
            .send({
                name: 'Changed Name',
            });

        expect(response.status).toBe(403);

        const unchangedUser = await getUserById(strangerUser.id);
        expect(unchangedUser.name).toBe('Stranger');
    });

    test('allows an admin to update another user account', async () => {
        const response = await request(buildApp(adminUser))
            .put(`/api/users/${janeUser.id}`)
            .send({
                name: 'Jane Admin Updated',
            });

        expect(response.status).toBe(200);
        expect(response.body.user.name).toBe('Jane Admin Updated');

        const savedUser = await getUserById(janeUser.id);
        expect(savedUser.name).toBe('Jane Admin Updated');
    });

    test('rejects an update with no allowed fields', async () => {
        const response = await request(buildApp(janeUser))
            .put(`/api/users/${janeUser.id}`)
            .send({});

        expect(response.status).toBe(400);
    });
});


describe('DELETE /api/users/:id', () => {
    test('allows an admin to delete another user', async () => {
        const response = await request(buildApp(adminUser))
            .delete(`/api/users/${janeUser.id}`);

        expect(response.status).toBe(200);
        expect(response.body.message).toBe('User deleted successfully.');
        expect(await getUserById(janeUser.id)).toBeNull();
    });

    test('allows a customer to delete their own account', async () => {
        const response = await request(buildApp(janeUser))
            .delete(`/api/users/${janeUser.id}`);

        expect(response.status).toBe(200);
        expect(response.body.message).toBe('User deleted successfully.');
        expect(await getUserById(janeUser.id)).toBeNull();
    });

    test('prevents a customer from deleting another user account', async () => {
        const response = await request(buildApp(janeUser))
            .delete(`/api/users/${strangerUser.id}`);

        expect(response.status).toBe(403);
        expect(await getUserById(strangerUser.id)).not.toBeNull();
    });
});

describe('POST /register', () => {
    test('creates a customer account and stores a hashed password', async () => {
        const response = await request(app)
            .post('/register')
            .type('form')
            .send({
                name: 'Registered User',
                username: 'registered_user',
                email: 'registered@example.com',
                password: 'Password123!',
            });

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login?registered=true');

        const savedUser = await findUserByEmail('registered@example.com');
        expect(savedUser).not.toBeNull();
        expect(savedUser.name).toBe('Registered User');
        expect(savedUser.username).toBe('registered_user');
        expect(savedUser.role.name).toBe('customer');
        expect(savedUser.passwordHash).not.toBe('Password123!');
        expect(await verifyPassword(
            'Password123!',
            savedUser.passwordHash
        )).toBe(true);
    });
});


describe('User API authentication', () => {
    test('rejects unauthenticated requests to all user endpoints', async () => {
        const app = buildApp(null);

        const getAllResponse = await request(app)
            .get('/api/users');

        const getOneResponse = await request(app)
            .get(`/api/users/${janeUser.id}`);

        const updateResponse = await request(app)
            .put(`/api/users/${janeUser.id}`)
            .send({ name: 'Changed Name' });

        const deleteResponse = await request(app)
            .delete(`/api/users/${janeUser.id}`);

        expect(getAllResponse.status).toBe(401);
        expect(getOneResponse.status).toBe(401);
        expect(updateResponse.status).toBe(401);
        expect(deleteResponse.status).toBe(401);
    });
});


