import { getDb } from '../db/connect.js';
import {
    createBooking as saveBooking,
    deleteBookingById,
    getBookingsPage,
    getBookingById,
    updateBookingById
} from '../models/bookings.js';

import {
  getAllTicketClasses
} from '../models/ticket-classes.js';   

const sortableBookingFields = new Set([
    'bookingDate',
    'tripId',
    'scheduleId',
    'ticketClassId',
    'totalPrice',
    'status'
]);
const editableBookingFields = [
    'tripId',
    'scheduleId',
    'ticketClassId',
    'passengers',
    'selectedDay',
    'status'
];

const isAdmin = (req) => req.session.user.role === 'admin';
const hasBookingAccess = (req, booking) =>
    isAdmin(req) || booking.userId === req.session.user.id;

const parsePositiveInteger = (value, fallback, maximum = Number.MAX_SAFE_INTEGER) => {
    if (value === undefined) {
        return fallback;
    }

    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed)) {
        return null;
    }
    return Math.min(parsed, maximum);
};

const parseBookingDate = (value) => {
    if (value === undefined) {
        return undefined;
    }
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
    }

    const start = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(start.getTime()) || start.toISOString().slice(0, 10) !== value) {
        return null;
    }
    return { $gte: start, $lt: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
};

const getBookingReferences = async ({ tripId, scheduleId, ticketClassId }) => {
    if (typeof tripId !== 'string' || typeof ticketClassId !== 'string') {
        return null;
    }

    const numericScheduleId = Number(scheduleId);
    if (!Number.isInteger(numericScheduleId) || numericScheduleId < 1) {
        return null;
    }

    const db = getDb();
    const [trip, schedule, ticketClass] = await Promise.all([
        db.collection('trips').findOne({ id: tripId }),
        db.collection('schedules').findOne({ id: numericScheduleId }),
        db.collection('ticketClasses').findOne({ class: ticketClassId })
    ]);

    if (!trip || !schedule || schedule.tripId !== tripId || !ticketClass) {
        return null;
    }

    return {
        scheduleId: schedule.id,
        unitPrice: trip.distance * ticketClass.pricePerKm
    };
};

const isBookingValidationError = (error) =>
    error.name === 'ValidationError' || error.name === 'CastError';

const sendBookingError = (res, error, action) => {
    if (isBookingValidationError(error)) {
        return res.status(400).json({ message: 'Invalid booking data' });
    }

    console.error(`Error ${action} booking:`, error);
    return res.status(500).json({ message: 'Internal server error' });
};

export const bookingPage = async (req, res) => {
    const { scheduleId } = req.params;

    const db = getDb();
    const schedule = await db.collection('schedules').findOne({ id: Number(scheduleId) });
    const trip = await db.collection('trips').findOne({ id: schedule.tripId });
    const ticketClasses = await getAllTicketClasses();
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
    const dateFilter = parseBookingDate(req.query.date);

    if (
        page === null ||
        limit === null ||
        typeof sort !== 'string' ||
        !sortableBookingFields.has(sort) ||
        !['asc', 'desc'].includes(order) ||
        dateFilter === null ||
        (req.query.ticketClassId !== undefined && typeof req.query.ticketClassId !== 'string')
    ) {
        return res.status(400).json({
            message: 'Invalid pagination, sorting, or filter values.'
        });
    }

    try {
        const filter = {};
        if (!isAdmin(req)) {
            filter.userId = req.session.user.id;
        }
        if (req.query.ticketClassId?.trim()) {
            filter.ticketClassId = req.query.ticketClassId.trim();
        }
        if (dateFilter) {
            filter.bookingDate = dateFilter;
        }

        const { bookings, total } = await getBookingsPage(page, limit, sort, order, filter);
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

export const getBooking = async (req, res) => {
    try {
        const booking = await getBookingById(req.params.id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }
        if (!hasBookingAccess(req, booking)) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        return res.status(200).json(booking);
    } catch (error) {
        return sendBookingError(res, error, 'fetching');
    }
};

export const createBookingApi = async (req, res) => {
    try {
        const { tripId, scheduleId, ticketClassId, passengers, selectedDay } = req.body;
        const references = await getBookingReferences({ tripId, scheduleId, ticketClassId });
        if (!references || !Array.isArray(passengers) || passengers.length < 1 || passengers.length > 8) {
            return res.status(400).json({ message: 'Invalid trip, schedule, ticket class, or passengers' });
        }

        const booking = await saveBooking({
            tripId,
            scheduleId: references.scheduleId,
            ticketClassId,
            passengers,
            totalPrice: references.unitPrice * passengers.length,
            selectedDay,
            status: 'confirmed',
            userId: req.session.user.id
        });

        return res.status(201).json(booking);
    } catch (error) {
        return sendBookingError(res, error, 'creating');
    }
};

export const updateBooking = async (req, res) => {
    try {
        const currentBooking = await getBookingById(req.params.id);
        if (!currentBooking) {
            return res.status(404).json({ message: 'Booking not found' });
        }
        if (!hasBookingAccess(req, currentBooking)) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        const updates = Object.fromEntries(
            editableBookingFields
                .filter((field) => Object.hasOwn(req.body, field))
                .map((field) => [field, req.body[field]])
        );
        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ message: 'No booking fields to update' });
        }

        if (['tripId', 'scheduleId', 'ticketClassId', 'passengers'].some((field) => Object.hasOwn(updates, field))) {
            const references = await getBookingReferences({
                tripId: updates.tripId ?? currentBooking.tripId,
                scheduleId: updates.scheduleId ?? currentBooking.scheduleId,
                ticketClassId: updates.ticketClassId ?? currentBooking.ticketClassId
            });
            const passengers = updates.passengers ?? currentBooking.passengers;

            if (!references || !Array.isArray(passengers) || passengers.length < 1 || passengers.length > 8) {
                return res.status(400).json({ message: 'Invalid trip, schedule, ticket class, or passengers' });
            }

            updates.scheduleId = references.scheduleId;
            updates.totalPrice = references.unitPrice * passengers.length;
        }

        const updatedBooking = await updateBookingById(req.params.id, updates);
        if (!updatedBooking) {
            return res.status(404).json({ message: 'Booking not found' });
        }
        return res.status(200).json(updatedBooking);
    } catch (error) {
        return sendBookingError(res, error, 'updating');
    }
};

export const deleteBooking = async (req, res) => {
    try {
        const booking = await getBookingById(req.params.id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }
        if (!hasBookingAccess(req, booking)) {
            return res.status(403).json({ message: 'Forbidden' });
        }

        await deleteBookingById(req.params.id);
        return res.status(200).json({ success: true });
    } catch (error) {
        return sendBookingError(res, error, 'deleting');
    }
};

export const bookingsAdminPage = (req, res) => {
    return res.render('bookings', { title: 'Bookings Admin' });
};
