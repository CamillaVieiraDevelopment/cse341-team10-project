const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;
const DEFAULT_ORDER = 'desc';
const ALLOWED_ORDERS = ['asc', 'desc'];
const MAX_TICKET_CLASS_LENGTH = 50;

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

const parseTicketClass = (value) => {
    if (isBlank(value)) {
        return { value: null };
    }

    const text = typeof value === 'string' ? value.trim() : '';

    if (text.length === 0 || text.length > MAX_TICKET_CLASS_LENGTH) {
        return {
            error: `ticketClass must be text of 1 to ${MAX_TICKET_CLASS_LENGTH} characters.`,
        };
    }

    return { value: text.toLowerCase() };
};

const parseDate = (value, name) => {
    if (isBlank(value)) {
        return { value: null };
    }

    const message = `${name} must be a real date in YYYY-MM-DD format.`;

    if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) {
        return { error: message };
    }

    // Some JavaScript engines roll "2026-02-30" over to March 2, so convert
    // back to text and make sure we get the same date we started with.
    const date = new Date(`${value}T00:00:00.000Z`);

    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        return { error: message };
    }

    return { value };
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

    const ticketClass = parseTicketClass(query.ticketClass);

    if (ticketClass.error) {
        return { error: ticketClass.error };
    }

    const dateFrom = parseDate(query.dateFrom, 'dateFrom');

    if (dateFrom.error) {
        return { error: dateFrom.error };
    }

    const dateTo = parseDate(query.dateTo, 'dateTo');

    if (dateTo.error) {
        return { error: dateTo.error };
    }

    if (dateFrom.value && dateTo.value && dateFrom.value > dateTo.value) {
        return { error: 'dateFrom must not be after dateTo.' };
    }

    return {
        page: page.value,
        pageSize: pageSize.value,
        order: rawOrder.toLowerCase(),
        ticketClass: ticketClass.value,
        dateFrom: dateFrom.value,
        dateTo: dateTo.value,
    };
};

export { parseBookingQuery };