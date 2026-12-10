import mongoose from 'mongoose';
import booking from './schemas/bookings.js';

export async function createBooking(bookingData) {
    const newBooking = new booking(bookingData);
    return newBooking.save();
}

export async function getAllBookings() {
    return booking.find({}).sort({ bookingDate: 1, _id: 1 }).lean();
}

export async function getBookingsPage(page, limit, sortBy = 'bookingDate', order = 'asc', filters = {}) {
    const direction = order === 'desc' ? -1 : 1;
    const [bookings, total] = await Promise.all([
        booking.find(filters)
            .sort({ [sortBy]: direction, _id: direction })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        booking.countDocuments(filters)
    ]);

    return { bookings, total };
}

export async function getBookingById(id) {
    if (!mongoose.isValidObjectId(id)) {
        return null;
    }

    return booking.findById(id).lean();
}

export async function updateBookingById(id, updates) {
    if (!mongoose.isValidObjectId(id)) {
        return null;
    }

    return booking.findByIdAndUpdate(
        id,
        { $set: updates },
        { new: true, runValidators: true }
    ).lean();
}

export async function deleteBookingById(id) {
    if (!mongoose.isValidObjectId(id)) {
        return null;
    }

    return booking.findByIdAndDelete(id).lean();
}
