
const usersById = new Map();

let currentPage = 1;
let displayedPage = 1;
const pageSize = 10;
let usersRequestId = 0;

const getElement = (id) => {
    return document.getElementById(id);
};
// Get the logged-in user's information from the EJS page.
const catalogEl = document.querySelector('.users-admin-catalog');
const currentUserId = catalogEl?.dataset.currentUserId;

// Display a message on the page.
const showMessage = (text, isError = false) => {
    const messageEl = getElement('users-message');

    if (!messageEl) {
        return;
    }

    messageEl.textContent = text;
    messageEl.classList.toggle('users-error', isError);
    messageEl.hidden = false;
};

// Clear the displayed message.
const clearMessage = () => {
    const messageEl = getElement('users-message');

    if (!messageEl) {
        return;
    }

    messageEl.textContent = '';
    messageEl.hidden = true;
};

// Send requests to the API and handle errors.
const requestJson = async (url, options = {}) => {
    const response = await fetch(url, options);

    if (response.status === 401) {
        window.location.href = '/login';
        throw new Error('Please log in to continue.');
    }

    let payload = {};

    if (response.status !== 204) {
        try {
            payload = await response.json();
        } catch (error) {
            console.error('Response was not valid JSON:', error.message);
        }
    }

    if (!response.ok) {
        throw new Error(
            payload.message || `Request failed (${response.status})`
        );
    }

    return payload;
};

// Create one user card from the EJS template.
const buildUserCard = (templateEl, user) => {
    const fragment = templateEl.content.cloneNode(true);
    const cardEl = fragment.querySelector('.user-card');

    const userId = user._id.toString();
    const roleName = user.role?.name || user.role || 'Unknown';

    cardEl.dataset.userId = userId;

    fragment.querySelector('[data-field="name"]').textContent = user.name;
    fragment.querySelector('[data-field="role"]').textContent = roleName;
    fragment.querySelector('[data-field="username"]').textContent = user.username;
    fragment.querySelector('[data-field="email"]').textContent = user.email;

    return fragment;
};

// Display all returned users.
const renderUsers = (users) => {
    const listEl = getElement('users-list');
    const templateEl = getElement('user-card-template');
    const emptyEl = getElement('users-empty');
    const fragment = document.createDocumentFragment();

    usersById.clear();

    users.forEach((user) => {
        const userId = user._id.toString();

        usersById.set(userId, user);
        fragment.appendChild(buildUserCard(templateEl, user));
    });

    listEl.replaceChildren(fragment);
    emptyEl.hidden = users.length > 0;
};

// Update the pagination controls.
const updatePagination = (pagination) => {
    const paginationEl = getElement('users-pagination');
    const previousButton = getElement('users-previous');
    const nextButton = getElement('users-next');
    const pageInfo = getElement('users-page-info');

    if (!paginationEl || !previousButton || !nextButton || !pageInfo) {
        return;
    }

    const { currentPage, totalPages } = pagination;

    paginationEl.hidden = totalPages <= 1;
    pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;

    previousButton.disabled = currentPage <= 1;
    nextButton.disabled = currentPage >= totalPages;
};


// Load users from the API.
const loadUsers = async () => {
    const requestId = ++usersRequestId;
    const search = getElement('users-search')?.value.trim() || '';
    const role = getElement('users-role-filter')?.value || '';

    const params = new URLSearchParams({
        page: String(currentPage),
        limit: String(pageSize),
    });

    if (search) {
        params.set('search', search);
    }

    if (role) {
        params.set('role', role);
    }

    let payload;

    try {
        payload = await requestJson(
            `/api/users?${params.toString()}`
        );
    } catch (error) {
        if (requestId !== usersRequestId) {
            return;
        }

        throw error;
    }

    if (requestId !== usersRequestId) {
        return;
    }

    const { pagination } = payload;

    if (pagination.totalPages > 0 && currentPage > pagination.totalPages) {
        currentPage = pagination.totalPages;
        await loadUsers();
        return;
    }

    currentPage = pagination.currentPage;
    displayedPage = currentPage;
    renderUsers(payload.users || []);
    updatePagination(pagination);
};


// Build an input field for the edit form.
const buildUserField = (name, labelText, value, type = 'text') => {
    const label = document.createElement('label');
    const input = document.createElement('input');

    label.className = 'user-edit-label';
    label.textContent = labelText;

    input.className = 'user-edit-input';
    input.type = type;
    input.name = name;
    input.value = value || '';

    if (name !== 'password') {
        input.required = true;
    } else {
        input.placeholder = 'Leave blank to keep current password';
    }

    label.appendChild(input);

    return label;
};

// Build the form used to edit a user.
const buildEditForm = (user) => {
    const form = document.createElement('form');
    const actionsEl = document.createElement('div');
    const saveButton = document.createElement('button');
    const cancelButton = document.createElement('button');

    form.className = 'user-edit-form';

    form.appendChild(
        buildUserField('name', 'Full name', user.name)
    );

    form.appendChild(
        buildUserField('username', 'Username', user.username)
    );

    form.appendChild(
        buildUserField('email', 'Email', user.email, 'email')
    );

    form.appendChild(
        buildUserField('password', 'New password', '', 'password')
    );

    actionsEl.className = 'user-actions';

    saveButton.type = 'submit';
    saveButton.textContent = 'Save';

    cancelButton.type = 'button';
    cancelButton.dataset.action = 'cancel';
    cancelButton.textContent = 'Cancel';

    actionsEl.append(saveButton, cancelButton);
    form.appendChild(actionsEl);

    return form;
};

// Read the values entered into the edit form.
const readEditForm = (form) => {
    const updates = {
        name: form.elements.name.value.trim(),
        username: form.elements.username.value.trim(),
        email: form.elements.email.value.trim()
    };

    const password = form.elements.password.value;

    if (password) {
        updates.password = password;
    }

    return updates;
};

// Display the edit form instead of the user details.
const showEditMode = (cardEl, user) => {
    const viewEl = cardEl.querySelector('[data-field="view"]');
    const editEl = cardEl.querySelector('[data-field="edit"]');

    editEl.replaceChildren(buildEditForm(user));

    viewEl.hidden = true;
    editEl.hidden = false;
};

// Return the card to normal display mode.
const showViewMode = (cardEl) => {
    const viewEl = cardEl.querySelector('[data-field="view"]');
    const editEl = cardEl.querySelector('[data-field="edit"]');

    editEl.replaceChildren();
    editEl.hidden = true;
    viewEl.hidden = false;
};

// Send the updated information to the API.
const saveUser = async (user, form) => {
    const saveButton = form.querySelector('[type="submit"]');

    saveButton.disabled = true;

    try {
        await requestJson(
            `/api/users/${encodeURIComponent(user._id)}`,
            {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(readEditForm(form))
            }
        );

        await loadUsers();

        showMessage(`${user.name}'s account was updated.`);
    } catch (error) {
        showMessage(error.message, true);
    } finally {
        saveButton.disabled = false;
    }
};

// Sign out after deleting the currently logged-in account.
const logoutAfterDeletion = async () => {
    try {
        await fetch('/logout', {
            method: 'POST'
        });
    } finally {
        window.location.href = '/login?loggedOut=true';
    }
};

// Delete a user account.
const removeUser = async (user) => {
    const confirmed = window.confirm(
        `Delete the account for ${user.name}? This cannot be undone.`
    );

    if (!confirmed) {
        return;
    }

    try {
        await requestJson(
            `/api/users/${encodeURIComponent(user._id)}`,
            {
                method: 'DELETE'
            }
        );

        // If the deleted account belongs to the logged-in user,
        // sign out using the existing logout route.
        if (user._id.toString() === currentUserId) {
            await logoutAfterDeletion();
            return;
        }

        await loadUsers();

        showMessage(`${user.name}'s account was deleted.`);
    } catch (error) {
        showMessage(error.message, true);
    }
};

// Handle clicks on Edit, Delete, and Cancel buttons.
const handleListClick = (event) => {
    const button = event.target.closest('[data-action]');

    if (!button) {
        return;
    }

    const cardEl = button.closest('.user-card');

    if (!cardEl) {
        return;
    }

    const user = usersById.get(cardEl.dataset.userId);

    if (!user) {
        return;
    }

    if (button.dataset.action === 'edit') {
        clearMessage();
        showEditMode(cardEl, user);
    }

    if (button.dataset.action === 'cancel') {
        showViewMode(cardEl);
    }

    if (button.dataset.action === 'delete') {
        removeUser(user);
    }
};

// Handle form submissions.
const handleListSubmit = (event) => {
    const form = event.target.closest('.user-edit-form');

    if (!form) {
        return;
    }

    event.preventDefault();

    const cardEl = form.closest('.user-card');
    const user = usersById.get(cardEl.dataset.userId);

    if (user) {
        saveUser(user, form);
    }
};

// Start the User Admin page.
const hookUsersAdmin = async () => {
    const listEl = getElement('users-list');
    const templateEl = getElement('user-card-template');
    const loadingEl = getElement('users-loading');
    const errorEl = getElement('users-error');

    if (!listEl || !templateEl) {
        return;
    }

    // One listener handles all user cards.
    listEl.addEventListener('click', handleListClick);
    listEl.addEventListener('submit', handleListSubmit);

    const previousButton = getElement('users-previous');
    const nextButton = getElement('users-next');
    const searchInput = getElement('users-search');
    const roleFilter = getElement('users-role-filter');

    const reloadUsers = async () => {
        clearMessage();

        try {
            await loadUsers();
        } catch (error) {
            currentPage = displayedPage;
            showMessage(error.message, true);
        }
    };

    const reloadFilteredUsers = async () => {
        currentPage = 1;
        await reloadUsers();
    };

    searchInput?.addEventListener('input', reloadFilteredUsers);
    roleFilter?.addEventListener('change', reloadFilteredUsers);

    previousButton?.addEventListener('click', async () => {
        if (currentPage > 1) {
            currentPage--;
            await reloadUsers();
        }
    });

    nextButton?.addEventListener('click', async () => {
        currentPage++;
        await reloadUsers();
    });


    try {
        await loadUsers();
    } catch (error) {
        errorEl.hidden = false;
        errorEl.textContent = error.message;
    } finally {
        loadingEl.hidden = true;
    }
};

document.addEventListener('DOMContentLoaded', hookUsersAdmin);
