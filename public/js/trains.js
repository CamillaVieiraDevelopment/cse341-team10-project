const trainsList = document.getElementById('trains-list');
const loadingMessage = document.getElementById('trains-loading');
const errorMessage = document.getElementById('trains-error');
const template = document.getElementById('train-card-template');

const previousButton = document.getElementById('trains-previous');
const nextButton = document.getElementById('trains-next');
const pageInfo = document.getElementById('trains-page-info');

const pageSize = 10;
let currentPage = 1;
let totalPages = 1;

const loadTrains = async (page = 1) => {
    loadingMessage.hidden = false;
    errorMessage.hidden = true;
    trainsList.innerHTML = '';

    previousButton.disabled = true;
    nextButton.disabled = true;

    try {
        const response = await fetch(
            `/api/trains?page=${page}&limit=${pageSize}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Unable to load trains.');
        }

        currentPage = data.pagination.currentPage;
        totalPages = data.pagination.totalPages;

        data.trains.forEach((train) => {
            const card = template.content.cloneNode(true);

            card.querySelector('[data-field="image"]').src = train.imageUrl;
            card.querySelector('[data-field="image"]').alt = train.imageAlt;
            card.querySelector('[data-field="name"]').textContent = train.name;
            card.querySelector('[data-field="operator"]').textContent = train.operator;
            card.querySelector('[data-field="description"]').textContent = train.description;
            card.querySelector('[data-field="type"]').textContent = train.type;
            card.querySelector('[data-field="speed"]').textContent =
                `${train.maxSpeedKmh} km/h`;
            card.querySelector('[data-field="seats"]').textContent = train.capacity;
            card.querySelector('[data-field="power"]').textContent = train.powerSource;
            card.querySelector('[data-field="best-for"]').textContent = train.bestFor;

            trainsList.appendChild(card);
        });

        if (data.trains.length === 0) {
            loadingMessage.textContent = 'No trains found.';
        } else {
            loadingMessage.hidden = true;
        }

        pageInfo.textContent =
            `Page ${currentPage} of ${totalPages}`;

        previousButton.disabled = currentPage <= 1;
        nextButton.disabled =
            currentPage >= totalPages || totalPages === 0;

    } catch (error) {
        loadingMessage.hidden = true;
        errorMessage.textContent = error.message;
        errorMessage.hidden = false;
    }
};

previousButton.addEventListener('click', () => {
    if (currentPage > 1) {
        loadTrains(currentPage - 1);
    }
});

nextButton.addEventListener('click', () => {
    if (currentPage < totalPages) {
        loadTrains(currentPage + 1);
    }
});

loadTrains();