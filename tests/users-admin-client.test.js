import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { describe, expect, test, vi } from 'vitest';

const pageScript = await readFile(
    new URL('../public/js/users-admin.js', import.meta.url),
    'utf8'
);

const userCardMarkup = `
    <article class="user-card">
        <h2 data-field="name"></h2>
        <span data-field="role"></span>
        <div data-field="view">
            <dd data-field="username"></dd>
            <dd data-field="email"></dd>
        </div>
        <div data-field="edit" hidden></div>
    </article>
`;

const userAdminMarkup = `
    <section class="users-admin-catalog" data-current-user-id="admin-id">
        <input id="users-search" type="search">
        <select id="users-role-filter">
            <option value="">All roles</option>
            <option value="customer">Customer</option>
        </select>
        <div id="users-loading"></div>
        <div id="users-error" hidden></div>
        <div id="users-empty" hidden></div>
        <div id="users-message" hidden></div>
        <div id="users-list"></div>
        <div id="users-pagination" hidden>
            <button id="users-previous"></button>
            <span id="users-page-info"></span>
            <button id="users-next"></button>
        </div>
        <template id="user-card-template">${userCardMarkup}</template>
    </section>
`;

const makeResponse = (name) => ({
    status: 200,
    ok: true,
    json: async () => ({
        users: [{
            _id: name,
            name,
            username: name.toLowerCase().replaceAll(' ', ''),
            email: `${name.toLowerCase().replaceAll(' ', '')}@example.com`,
            role: { name: 'customer' },
        }],
        pagination: {
            currentPage: 1,
            pageSize: 10,
            totalItems: 1,
            totalPages: 1,
        },
    }),
});

describe('User Admin search request ordering', () => {
    test('an older filter response cannot replace the newest results', async () => {
        const dom = new JSDOM(userAdminMarkup, {
            url: 'http://localhost/users',
            runScripts: 'outside-only',
        });
        const { window } = dom;

        if (window.document.readyState !== 'complete') {
            await new Promise((resolve) => {
                window.addEventListener('load', resolve, { once: true });
            });
        }

        let resolveOldResponse;
        let oldRequestStarted = false;
        const oldResponseParsed = new Promise((resolve) => {
            resolveOldResponse = () => resolve(makeResponse('Stale Result'));
        });
        const requestedUrls = [];

        window.fetch = (url) => {
            const parsedUrl = new URL(url, window.location.href);

            requestedUrls.push(parsedUrl);

            if (parsedUrl.searchParams.get('search') === 'older') {
                oldRequestStarted = true;
                return oldResponseParsed;
            }

            const name = parsedUrl.searchParams.get('search')
                ? 'Current Result'
                : 'Initial Result';
            return Promise.resolve(makeResponse(name));
        };

        window.eval(pageScript);
        window.document.dispatchEvent(
            new window.Event('DOMContentLoaded')
        );

        await vi.waitFor(() => {
            expect(
                window.document.querySelector('[data-field="name"]').textContent
            ).toBe('Initial Result');
        });

        const searchInput = window.document.getElementById('users-search');
        searchInput.value = 'older';
        searchInput.dispatchEvent(new window.Event('input'));

        await vi.waitFor(() => {
            expect(oldRequestStarted).toBe(true);
        });

        searchInput.value = 'newer';
        window.document.getElementById('users-role-filter').value = 'customer';
        searchInput.dispatchEvent(new window.Event('input'));

        await vi.waitFor(() => {
            expect(
                window.document.querySelector('[data-field="name"]').textContent
            ).toBe('Current Result');
        });

        const latestUrl = requestedUrls.at(-1);
        expect(latestUrl.searchParams.get('search')).toBe('newer');
        expect(latestUrl.searchParams.get('role')).toBe('customer');

        resolveOldResponse();
        await oldResponseParsed;
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(
            window.document.querySelector('[data-field="name"]').textContent
        ).toBe('Current Result');
        dom.window.close();
    });
});
