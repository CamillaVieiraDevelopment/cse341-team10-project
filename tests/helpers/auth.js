import request from 'supertest';
import app from '../../app.js';
import { seedRoles } from '../../src/db/seed-roles.js';
import { createUser } from '../../src/models/users.js';

export const TEST_PASSWORD = 'Password123!';

// Creates an account with the given role name ('admin' or 'customer').
export const createTestUser = async ({ roleName, name, username, email }) => {
    const roles = await seedRoles();
    const role = roles.find((item) => item.name === roleName);

    return createUser({
        name,
        username,
        email,
        password: TEST_PASSWORD,
        role: role._id,
    });
};

// Logs in through the real login form and returns a Supertest agent
// that keeps the session cookie for later requests.
export const loginAs = async (email) => {
    const agent = request.agent(app);

    const response = await agent
        .post('/login')
        .type('form')
        .send({ email, password: TEST_PASSWORD });

    if (response.status >= 400) {
        throw new Error(`Login failed with status ${response.status}.`);
    }

    return agent;
};


// Returns a Supertest agent that is not signed in.
export const loginAsNobody = async () => {
    return request.agent(app);
};