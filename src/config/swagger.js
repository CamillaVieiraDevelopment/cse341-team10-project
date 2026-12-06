
import swaggerJsdoc from 'swagger-jsdoc';

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Kizuna Rail API',
            version: '1.0.0',
            description: 'API documentation for Kizuna Rail.',
        },
        servers: [
            {
                url: 'http://localhost:3000',
                description: 'Local development server',
            },
        ],
        components: {
            schemas: {
                Trip: {
                    type: 'object',
                    required: [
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
                    ],
                    properties: {
                        id: {
                            type: 'string',
                            description: 'Unique identifier of the trip.',
                            example: 'alpine-panorama',
                        },
                        name: {
                            type: 'string',
                            example: 'Alpine Panorama Express',
                        },
                        description: {
                            type: 'string',
                            example: 'Journey through the Japanese Alps with stunning mountain views and traditional villages.',
                        },
                        region: {
                            type: 'string',
                            example: 'central',
                        },
                        startStation: {
                            type: 'string',
                            example: 'nagoya',
                        },
                        endStation: {
                            type: 'string',
                            example: 'toyama',
                        },
                        duration: {
                            type: 'string',
                            example: '4.5 hours',
                        },
                        distance: {
                            type: 'number',
                            minimum: 0,
                            example: 180,
                        },
                        highlights: {
                            type: 'array',
                            items: {
                                type: 'string',
                            },
                            example: [
                                'Mount Tateyama views',
                                'Hida River gorge',
                                'Traditional alpine villages',
                            ],
                        },
                        bestSeason: {
                            type: 'string',
                            example: 'autumn',
                        },
                        operatingMonths: {
                            type: 'array',
                            items: {
                                type: 'integer',
                                minimum: 1,
                                maximum: 12,
                            },
                            example: [4, 5, 6, 7, 8, 9, 10, 11],
                        },
                        imageUrl: {
                            type: 'string',
                            description: 'Optional image URL for the trip.',
                            example: '/images/routes/alpine-panorama.png',
                        },
                        createdAt: {
                            type: 'string',
                            format: 'date-time',
                            readOnly: true,
                        },
                        updatedAt: {
                            type: 'string',
                            format: 'date-time',
                            readOnly: true,
                        },
                    },
                },
                Train: {
                    type: 'object',
                    required: [
                        'id',
                        'name',
                        'operator',
                        'description',
                        'type',
                        'maxSpeedKmh',
                        'capacity',
                        'powerSource',
                        'bestFor',
                        'imageUrl',
                        'imageAlt',
                    ],
                    properties: {
                        id: {
                            type: 'string',
                            example: 'series-e353',
                        },
                        name: {
                            type: 'string',
                            example: 'Series E353 Limited Express',
                        },
                        operator: {
                            type: 'string',
                            example: 'JR East',
                        },
                        description: {
                            type: 'string',
                            example: 'Tilt-capable train set designed for winding mountain lines with panoramic side windows.',
                        },
                        type: {
                            type: 'string',
                            example: 'Limited Express',
                        },
                        maxSpeedKmh: {
                            type: 'integer',
                            example: 130,
                        },
                        capacity: {
                            type: 'integer',
                            example: 360,
                        },
                        powerSource: {
                            type: 'string',
                            example: 'Electric',
                        },
                        bestFor: {
                            type: 'string',
                            example: 'Mountain corridor sightseeing and medium-distance comfort',
                        },
                        imageUrl: {
                            type: 'string',
                            example: '/images/trains/series-e353-limited-express.png',
                        },
                        imageAlt: {
                            type: 'string',
                            example: 'Series E353 limited express train on a scenic rail line',
                        },
                    },
                },
                TrainPagination: {
                    type: 'object',
                    required: [
                        'currentPage',
                        'pageSize',
                        'totalItems',
                        'totalPages',
                    ],
                    properties: {
                        currentPage: {
                            type: 'integer',
                            example: 1,
                        },
                        pageSize: {
                            type: 'integer',
                            example: 10,
                        },
                        totalItems: {
                            type: 'integer',
                            example: 4,
                        },
                        totalPages: {
                            type: 'integer',
                            example: 1,
                        },
                    },
                },
                TrainsResponse: {
                    type: 'object',
                    required: ['trains', 'pagination'],
                    properties: {
                        trains: {
                            type: 'array',
                            items: {
                                $ref: '#/components/schemas/Train',
                            },
                        },
                        pagination: {
    $ref: '#/components/schemas/TrainPagination',
},
},
},

                TicketClass: {
                    type: 'object',
                    properties: {
                        _id: {
                            type: 'string',
                        },
                        class: {
                            type: 'string',
                            enum: ['standard', 'premium', 'first'],
                        },
                        name: {
                            type: 'string',
                        },
                        pricePerKm: {
                            type: 'number',
                        },
                        amenities: {
                            type: 'array',
                            items: {
                                type: 'string',
                            },
                        },
                        description: {
                            type: 'string',
                        },
                        availableDays: {
                            type: 'array',
                            items: {
                                type: 'string',
                                enum: [
                                    'monday',
                                    'tuesday',
                                    'wednesday',
                                    'thursday',
                                    'friday',
                                    'saturday',
                                    'sunday',
                                ],
                            },
                        },
                        available: {
                            type: 'boolean',
                        },
                    },
                },
            },
            securitySchemes: {
                sessionAuth: {
                    type: 'apiKey',
                    in: 'cookie',
                    name: 'connect.sid',
                    description: 'Express session cookie used for authentication.',
                },
            },
        },
    },
    apis: ['./src/routes/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;
