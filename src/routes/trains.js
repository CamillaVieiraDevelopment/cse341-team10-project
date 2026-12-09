
import { getDb } from '../db/connect.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const MAX_SEARCH_LENGTH = 100;

const parsePositiveInteger = (value, defaultValue) => {
    if (value === undefined) {
        return defaultValue;
    }

    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const parsed = Number(value);

    return Number.isSafeInteger(parsed) ? parsed : null;
};

    return Number.isSafeInteger(parsed) ? parsed : null;
};

const escapeRegex = (value) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const trainsPage = (req, res) => {
    res.render('trains', { title: 'Trains' });
};

/**
 * @swagger
 * /api/trains:
 *   get:
 *     summary: Retrieve trains with pagination
 *     description: Returns a paginated list of trains.
 *     summary: Retrieve, search and filter trains with pagination
 *     description: Returns paginated trains with optional keyword search and power source filtering.
 *     tags: [Trains]
 *     parameters:
 *       - in: query
 *         name: page
 *         description: Page number to retrieve.
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         description: Number of trains per page.
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *     responses:
 *       200:
 *         description: Paginated list of trains.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TrainsResponse'
 *       400:
 *         description: Invalid pagination parameters.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Invalid pagination parameters.
 *                 message:
 *                   type: string
 *                   example: Page must be a positive integer and limit must be between 1 and 50.
 *       - in: query
 *         name: search
 *         description: Search train name, operator, type, power source, best-for text and description.
 *         schema:
 *           type: string
 *           maxLength: 100
 *         example: express
 *       - in: query
 *         name: powerSource
 *         description: Filter trains by power source.
 *         schema:
 *           type: string
 *           enum: [Electric, Diesel, Steam]
 *     responses:
 *       200:
 *         description: Filtered and paginated trains.
 *       400:
 *         description: Invalid query parameters.
 *       500:
 *         description: Internal server error.
 */
const trainsApi = async (req, res, next) => {
    try {
        const page = parsePositiveInteger(req.query.page, DEFAULT_PAGE);
        const limit = parsePositiveInteger(req.query.limit, DEFAULT_LIMIT);

        if (page === null || limit === null || limit > MAX_LIMIT) {
            return res.status(400).json({
                error: 'Invalid pagination parameters.',
                message: 'Page must be a positive integer and limit must be between 1 and 50.'
            });
        }

        const collection = getDb().collection('trains');
        const totalItems = await collection.countDocuments({});
        const search = req.query.search ?? '';
        const powerSource = req.query.powerSource ?? '';

        if (
            page === null ||
            limit === null ||
            limit > MAX_LIMIT ||
            typeof search !== 'string' ||
            search.length > MAX_SEARCH_LENGTH ||
            typeof powerSource !== 'string' ||
            !['', 'Electric', 'Diesel', 'Steam'].includes(powerSource)
        ) {
            return res.status(400).json({
                error: 'Invalid train search or pagination parameters.',
                message: 'Check page, limit, search (maximum 100 characters), and powerSource.'
            });
        }

        const filter = {};
        const normalizedSearch = search.trim();

        if (normalizedSearch) {
            const keyword = new RegExp(escapeRegex(normalizedSearch), 'i');

            filter.$or = [
                { name: keyword },
                { operator: keyword },
                { type: keyword },
                { powerSource: keyword },
                { bestFor: keyword },
                { description: keyword }
            ];
        }

        if (powerSource) {
            filter.powerSource = powerSource;
        }

        const collection = getDb().collection('trains');

        const totalItems = await collection.countDocuments(filter);
        const totalPages = Math.ceil(totalItems / limit);
        const skip = (page - 1) * limit;

        const trains = await collection
            .find({})
            .find(filter)
            .sort({ name: 1 })
            .skip(skip)
            .limit(limit)
            .toArray();

        return res.json({
            trains,
            pagination: {
                currentPage: page,
                pageSize: limit,
                totalItems,
                totalPages
            }
        });
    } catch (error) {
        return next(error);
    }
};

export { trainsApi, trainsPage };
