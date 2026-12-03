
import {
    getAllTrips,
    getTripById,
    createTrip,
    updateTrip,
    deleteTrip
} from '../models/trips.js';
import { getDb } from '../db/connect.js';

// API Controllers

const getAllTripsHandler = async (req, res) => {
    try {
        const { page = '1', limit = '10' } = req.query;

        const isValidPositiveInteger = (value) =>
            typeof value === 'string' &&
            /^\d+$/.test(value) &&
            Number.isSafeInteger(Number(value)) &&
            Number(value) > 0;

        if (!isValidPositiveInteger(page) || !isValidPositiveInteger(limit)) {
            return res.status(400).json({
                message: 'Page and limit must be positive integers.'
            });
        }

        const currentPage = Number(page);
        const pageSize = Number(limit);

        if (pageSize > 50) {
            return res.status(400).json({
                message: 'Limit cannot exceed 50.'
            });
        }

        const result = await getAllTrips({
            page: currentPage,
            limit: pageSize
        });

        return res.status(200).json(result);
    } catch (error) {
        console.error('Error retrieving trips:', error);

        return res.status(500).json({
            message: 'An error occurred while retrieving trips.'
        });
    }
};

const getTripByIdHandler = async (req, res) => {
    try {
        const { id } = req.params;
        const trip = await getTripById(id);

        if (!trip) {
            return res.status(404).json({
                message: 'Trip not found.'
            });
        }

        return res.status(200).json(trip);
    } catch (error) {
        console.error('Error retrieving trip:', error);

        return res.status(500).json({
            message: 'An error occurred while retrieving the trip.'
        });
    }
};

const getTripSchedulesHandler = async (req, res) => {
    try {
        const { id } = req.params;
        const db = getDb();

        const schedules = await db.collection('schedules')
            .find({ tripId: id, status: true })
            .sort({ departureTime: 1 })
            .toArray();

        return res.status(200).json(schedules);
    } catch (error) {
        console.error('Error retrieving trip schedules:', error);

        return res.status(500).json({
            message: 'An error occurred while retrieving trip schedules.'
        });
    }
};


// CRUD API Controllers

const allowedTripFields = [
    'id',
    'name',
    'description',
    'region',
    'startStation',
    'endStation',
    'duration',
    'distance',
    'highlights',
    'bestSeason',
    'operatingMonths',
    'imageUrl'
];

const editableTripFields = allowedTripFields.filter(
    (field) => field !== 'id'
);

const isPlainObject = (value) =>
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value);

const getTripData = (body, allowedFields) => {
    const data = {};

    for (const field of allowedFields) {
        if (Object.hasOwn(body, field)) {
            data[field] = body[field];
        }
    }

    return data;
};

const hasUnknownFields = (body, allowedFields) =>
    Object.keys(body).some(
        (field) => !allowedFields.includes(field)
    );

const handleTripError = (res, error, operation) => {
    if (error.code === 11000) {
        return res.status(409).json({
            message: 'A trip with this ID already exists.'
        });
    }

    if (
        error.name === 'ValidationError' ||
        error.name === 'CastError'
    ) {
        return res.status(400).json({
            message: 'Invalid trip data.',
            details: error.message
        });
    }

    console.error(`Error ${operation} trip:`, error);

    return res.status(500).json({
        message: `An error occurred while ${operation} the trip.`
    });
};

const createTripHandler = async (req, res) => {
    try {
        if (!isPlainObject(req.body)) {
            return res.status(400).json({
                message: 'A valid JSON object is required.'
            });
        }

        if (hasUnknownFields(req.body, allowedTripFields)) {
            return res.status(400).json({
                message: 'The request contains unsupported fields.'
            });
        }

        const tripData = getTripData(
            req.body,
            allowedTripFields
        );

        const trip = await createTrip(tripData);

        return res.status(201).json(trip);
    } catch (error) {
        return handleTripError(res, error, 'creating');
    }
};

const updateTripHandler = async (req, res) => {
    try {
        if (!isPlainObject(req.body)) {
            return res.status(400).json({
                message: 'A valid JSON object is required.'
            });
        }

        if (hasUnknownFields(req.body, editableTripFields)) {
            return res.status(400).json({
                message: 'The request contains unsupported fields.'
            });
        }

        const tripData = getTripData(
            req.body,
            editableTripFields
        );

        if (Object.keys(tripData).length === 0) {
            return res.status(400).json({
                message: 'At least one editable field is required.'
            });
        }

        const { id } = req.params;

        const trip = await updateTrip(id, tripData);

        if (!trip) {
            return res.status(404).json({
                message: 'Trip not found.'
            });
        }

        return res.status(200).json(trip);
    } catch (error) {
        return handleTripError(res, error, 'updating');
    }
};

const deleteTripHandler = async (req, res) => {
    try {
        const { id } = req.params;
        const db = getDb();

        const existingTrip = await getTripById(id);

        if (!existingTrip) {
            return res.status(404).json({
                message: 'Trip not found.'
            });
        }

        const [scheduleCount, bookingCount] = await Promise.all([
            db.collection('schedules').countDocuments({
                tripId: id
            }),
            db.collection('bookings').countDocuments({
                tripId: id
            })
        ]);

        if (scheduleCount > 0 || bookingCount > 0) {
            return res.status(409).json({
                message: 'This trip cannot be deleted because it has associated schedules or bookings.'
            });
        }

        await deleteTrip(id);

        return res.status(200).json({
            message: 'Trip deleted successfully.'
        });
    } catch (error) {
        console.error('Error deleting trip:', error);

        return res.status(500).json({
            message: 'An error occurred while deleting the trip.'
        });
    }
};


// EJS Controllers

const getTripsListPage = (req, res) => {
    res.render('trips/list', {
        title: 'Scenic Train Trips'
    });
};

const getTripDetailsPage = (req, res) => {
    res.render('trips/details', {
        title: 'Trip Details'
    });
};

export {
    getAllTripsHandler,
    getTripByIdHandler,
    getTripSchedulesHandler,
    createTripHandler,
    updateTripHandler,
    deleteTripHandler,
    getTripsListPage,
    getTripDetailsPage
};