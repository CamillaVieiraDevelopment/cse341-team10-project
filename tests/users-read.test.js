import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';

import app from '../app.js';
import { seedRoles } from '../src/db/seed-roles.js';
import { createUser } from '../src/models/users.js';

const TEST_PASSWORD = 'Password123!';

let admin;
let jane;
let stranger;

const loginAs = async (email) => {
    const agent = request.agent(app);

    const response = await agent
        .post('/login')
        .send({
            email,
            password: TEST_PASSWORD,
        });

    expect(response.status).toBe(302);

    return agent;
};

const expectNoPrivateData = (user) => {
    expect(user).not.toHaveProperty('passwordHash');
    expect(user).not.toHaveProperty('password');
};

beforeEach(async () => {
    const roles = await seedRoles();

    const adminRole = roles.find((role) => role.name === 'admin');
    const customerRole = roles.find((role) => role.name === 'customer');

    const adminRecord = await createUser({
        name: 'Admin User',
        username: 'admin',
        email: 'admin@example.com',
        password: TEST_PASSWORD,
        role: adminRole._id,
    });

    const janeRecord = await createUser({
        name: 'Jane Tester',
        username: 'jane',
        email: 'jane@example.com',
        password: TEST_PASSWORD,
        role: customerRole._id,
    });

    const strangerRecord = await createUser({
        name: 'Stranger',
        username: 'stranger',
        email: 'stranger@example.com',
        password: TEST_PASSWORD,
        role: customerRole._id,
    });

    admin = adminRecord;
    jane = janeRecord;
    stranger = strangerRecord;
});

describe('Users API read tests', () => {
    test('rejects an unauthenticated request to list users', async () => {
        const response = await request(app)
            .get('/api/users');

        expect(response.status).toBe(401);
    });

    test('allows an admin to list all users without private data', async () => {
        const agent = await loginAs('admin@example.com');

        const response = await agent
            .get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(3);

        response.body.users.forEach(expectNoPrivateData);
    });

    test('allows a customer to list only their own account', async () => {
        const agent = await loginAs('jane@example.com');

        const response = await agent
            .get('/api/users');

        expect(response.status).toBe(200);
        expect(response.body.users).toHaveLength(1);
        expect(response.body.users[0].email).toBe('jane@example.com');

        expectNoPrivateData(response.body.users[0]);
    });

    test('rejects an unauthenticated request to view user details', async () => {
        const response = await request(app)
            .get(`/api/users/${jane._id}`);

        expect(response.status).toBe(401);
    });

    test('allows a customer to view their own details without private data', async () => {
        const agent = await loginAs('jane@example.com');

        const response = await agent
            .get(`/api/users/${jane._id}`);

        expect(response.status).toBe(200);
        expect(response.body.user.email).toBe('jane@example.com');

        expectNoPrivateData(response.body.user);
    });

    test('prevents a customer from viewing another customer account', async () => {
        const agent = await loginAs('jane@example.com');

        const response = await agent
            .get(`/api/users/${stranger._id}`);

        expect(response.status).toBe(403);
    });

    test('allows an admin to view another user details without private data', async () => {
        const agent = await loginAs('admin@example.com');

        const response = await agent
            .get(`/api/users/${jane._id}`);

        expect(response.status).toBe(200);
        expect(response.body.user.email).toBe('jane@example.com');

        expectNoPrivateData(response.body.user);
    });
});
