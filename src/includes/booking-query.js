const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;
const DEFAULT_ORDER = 'desc';
const ALLOWED_ORDERS = ['asc', 'desc'];

const isBlank = (value) => {
    return value === undefined || value === '';
};

const parseWholeNumber = (value, { min, max, message }) => {
    if (typeof value !== 'string' || !/^[0-9]+$/.test(value)) {
        return { error: message };
    }

    const number = Number(value);

    if (number < min || number > max) {
        return { error: message };
    }

    return { value: number };
};

const parseBookingQuery = (query) => {
    const page = isBlank(query.page)
        ? { value: DEFAULT_PAGE }
        : parseWholeNumber(query.page, {
            min: 1,
            max: Number.MAX_SAFE_INTEGER,
            message: 'page must be a whole number of 1 or higher.',
        });

    if (page.error) {
        return { error: page.error };
    }

    const pageSize = isBlank(query.pageSize)
        ? { value: DEFAULT_PAGE_SIZE }
        : parseWholeNumber(query.pageSize, {
            min: 1,
            max: MAX_PAGE_SIZE,
            message: `pageSize must be a whole number from 1 to ${MAX_PAGE_SIZE}.`,
        });

    if (pageSize.error) {
        return { error: pageSize.error };
    }

    const rawOrder = isBlank(query.order) ? DEFAULT_ORDER : query.order;

    if (typeof rawOrder !== 'string' || !ALLOWED_ORDERS.includes(rawOrder.toLowerCase())) {
        return { error: "order must be 'asc' or 'desc'." };
    }

    return {
        page: page.value,
        pageSize: pageSize.value,
        order: rawOrder.toLowerCase(),
    };
};

export { parseBookingQuery };