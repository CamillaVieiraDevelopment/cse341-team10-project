import Trip from './schemas/trips.js';

const getAllTrips = async ({
    page = 1,
    limit = 10,
    region,
    season,
    keyword,
} = {}) => {
    const filter = {};

    if (region) {
        filter.region = region;
    }

    if (season) {
        filter.bestSeason = season;
    }

    if (keyword) {
        const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const keywordRegex = new RegExp(escapedKeyword, 'i');

        filter.$or = [
            { id: keywordRegex },
            { name: keywordRegex },
            { description: keywordRegex },
            { region: keywordRegex },
            { startStation: keywordRegex },
            { endStation: keywordRegex },
            { bestSeason: keywordRegex },
            { highlights: keywordRegex },
        ];
    }

    const skip = (page - 1) * limit;

    const [trips, totalItems] = await Promise.all([
        Trip.find(filter)
            .sort({ name: 1 })
            .skip(skip)
            .limit(limit)
            .lean(),

        Trip.countDocuments(filter),
    ]);

    return {
        trips,
        pagination: {
            currentPage: page,
            pageSize: limit,
            totalItems,
            totalPages: Math.ceil(totalItems / limit),
        },
    };
};

const getTripById = async (id) => {
    return Trip.findOne({ id }).lean();
};

export { getAllTrips, getTripById };