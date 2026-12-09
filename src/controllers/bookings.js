import { getDb } from '../db/connect.js';
import {
    createBooking as saveBooking,
    getBookingsPage,
    getBookingById
} from '../models/bookings.js';

const parsePositiveInteger = (value, defaultValue, maximum = Number.MAX_SAFE_INTEGER) => {
    if (value === undefined) {
        return defaultValue;
    }

    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const parsedValue = Number(value);
    return Number.isSafeInteger(parsedValue) && parsedValue <= maximum ? parsedValue : null;
};

const sortableBookingFields = new Set([
    'bookingDate',
    'tripId',
    'scheduleId',
    'ticketClassId',
    'totalPrice',
    'status'
]);

const parseDateFilter = (value) => {
    if (value === undefined || value === '') {
        return { valid: true, date: null, value: null };
    }

    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return { valid: false, date: null, value: null };
    }

    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        return { valid: false, date: null, value: null };
    }

    return { valid: true, date, value };
};

export const bookingPage = async (req, res) => {
    const { scheduleId } = req.params;

    const db = getDb();
    const schedule = await db.collection('schedules').findOne({ id: Number(scheduleId) });
    const trip = await db.collection('trips').findOne({ id: schedule.tripId });
    const ticketClasses = await db.collection('ticketClasses').find({}).toArray();
    const ticketOptions = ticketClasses.map((ticketClass) => ({
        class: ticketClass.class,
        name: ticketClass.name,
        price: trip.distance * ticketClass.pricePerKm,
        amenities: ticketClass.amenities,
        description: ticketClass.description
    }));

    return res.render('trips/book', {
        title: 'Book Trip',
        schedule,
        ticketOptions
    });
};

export const processBookingRequest = async (req, res, next) => {
    try {
        const db = getDb();
        const schedule = await db.collection('schedules').findOne({ id: Number(req.body.scheduleId) });
        const trip = await db.collection('trips').findOne({ id: req.body.tripId });
        const ticketClass = await db.collection('ticketClasses').findOne({ class: req.body.ticketClass });

        if (!schedule || !trip || !ticketClass) {
            return res.status(400).render('errors/500', {
                title: 'Invalid Booking',
                error: 'The selected trip, schedule, or ticket class is invalid.'
            });
        }

        const passengers = req.body.passengers || [];
        const totalPrice = trip.distance * ticketClass.pricePerKm * passengers.length;
        const booking = await saveBooking({
            tripId: req.body.tripId,
            scheduleId: schedule.id,
            ticketClassId: ticketClass.class,
            passengers,
            totalPrice,
            selectedDay: req.body.selectedDay,
            status: 'confirmed'
        });

        return res.redirect(`/trips/confirmation/${booking._id}`);
    } catch (error) {
        return next(error);
    }
};

export const bookingConfirmationPage = async (req, res, next) => {
    try {
        const confirmation = await getBookingById(req.params.bookingId);
        if (!confirmation) {
            return res.status(404).render('errors/404', {
                title: 'Booking Not Found',
                error: 'Booking not found'
            });
        }

        return res.render('trips/confirm', {
            title: 'Trip Confirmation',
            confirmation
        });
    } catch (error) {
        return next(error);
    }
};

export const getAllBookings = async (req, res) => {
    const page = parsePositiveInteger(req.query.page, 1);
    const limit = parsePositiveInteger(req.query.limit, 10, 10);
    const sort = req.query.sort === undefined ? 'bookingDate' : req.query.sort;
    const order = req.query.order === undefined ? 'asc' : req.query.order;
    const ticketClassId = req.query.ticketClassId === '' ? undefined : req.query.ticketClassId;
    const startDate = parseDateFilter(req.query.startDate);
    const endDate = parseDateFilter(req.query.endDate);

    if (
        page === null ||
        limit === null ||
        typeof sort !== 'string' ||
        !sortableBookingFields.has(sort) ||
        !['asc', 'desc'].includes(order) ||
        (ticketClassId !== undefined && (
            typeof ticketClassId !== 'string' ||
            ticketClassId.length > 50
        )) ||
        !startDate.valid ||
        !endDate.valid ||
        (startDate.value && endDate.value && startDate.value > endDate.value)
    ) {
        return res.status(400).json({
            message: 'Invalid pagination, sorting, or booking filter values.'
        });
    }

    try {
        const filters = {};
        if (ticketClassId !== undefined) {
            filters.ticketClassId = ticketClassId;
        }

        const bookingDate = {};
        if (startDate.date) {
            bookingDate.$gte = startDate.date;
        }
        if (endDate.date) {
            bookingDate.$lt = new Date(endDate.date.getTime() + 24 * 60 * 60 * 1000);
        }
        if (Object.keys(bookingDate).length > 0) {
            filters.bookingDate = bookingDate;
        }

        const { bookings, total } = await getBookingsPage(page, limit, sort, order, filters);
        return res.status(200).json({
            bookings,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error('Error fetching bookings:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

export const bookingsAdminPage = async (req, res, next) => {
    try {
        const ticketClasses = await getDb().collection('ticketClasses').find({}).sort({ class: 1 }).toArray();
        return res.render('bookings', {
            title: 'Bookings Admin',
            ticketClasses
        });
    } catch (error) {
        return next(error);
    }
};
