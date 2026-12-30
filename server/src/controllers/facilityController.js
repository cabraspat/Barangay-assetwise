const mongoose = require('mongoose');
const Facility = require('../models/Facility');
const FacilityReservation = require('../models/FacilityReservation');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const FACILITY_STATUSES = ['Available', 'Under Maintenance', 'Unavailable'];
const RESERVATION_STATUSES = ['Reserved', 'Completed', 'Cancelled'];

function handleError(res, error, next) {
  if (error instanceof HttpError) return res.status(error.status).json({ message: error.message });
  return next(error);
}

function parseDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

function isValidTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

async function listFacilities(_req, res, next) {
  try {
    const facilities = await Facility.find()
      .select('facilityCode name locationOrZone capacity status createdAt')
      .sort({ name: 1 });
    return res.json({ facilities });
  } catch (error) {
    return next(error);
  }
}

async function createFacility(req, res, next) {
  const { facilityCode, name, locationOrZone = '', capacity } = req.body || {};
  const code = typeof facilityCode === 'string' ? facilityCode.trim().toUpperCase() : '';
  const facilityName = typeof name === 'string' ? name.trim() : '';
  if (!code || !facilityName) return res.status(400).json({ message: 'Facility code and name are required.' });
  if (typeof locationOrZone !== 'string') return res.status(400).json({ message: 'Location or zone must be text.' });

  let parsedCapacity = null;
  if (capacity !== undefined && capacity !== null && capacity !== '') {
    parsedCapacity = Number(capacity);
    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1) {
      return res.status(400).json({ message: 'Capacity must be a whole number greater than zero.' });
    }
  }

  try {
    const facility = await Facility.create({
      facilityCode: code,
      name: facilityName,
      locationOrZone: locationOrZone.trim(),
      capacity: parsedCapacity,
    });
    return res.status(201).json({ facility, message: 'Facility created.' });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'A facility with this code already exists.' });
    return next(error);
  }
}

async function updateFacilityStatus(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid facility ID.' });
  const { status } = req.body || {};
  if (!FACILITY_STATUSES.includes(status)) {
    return res.status(400).json({ message: 'Status must be Available, Under Maintenance, or Unavailable.' });
  }
  try {
    const facility = await Facility.findByIdAndUpdate(req.params.id, { $set: { status } }, { new: true, runValidators: true });
    if (!facility) return res.status(404).json({ message: 'Facility not found.' });
    return res.json({ facility, message: 'Facility status updated.' });
  } catch (error) {
    return next(error);
  }
}

async function listReservations(req, res, next) {
  try {
    const filter = {};
    if (typeof req.query.facility === 'string' && req.query.facility.trim()) {
      if (!mongoose.isValidObjectId(req.query.facility)) return res.status(400).json({ message: 'Invalid facility filter.' });
      filter.facility = req.query.facility;
    }
    if (typeof req.query.date === 'string' && req.query.date.trim()) {
      const date = parseDateOnly(req.query.date);
      if (!date) return res.status(400).json({ message: 'Date filter must use YYYY-MM-DD format.' });
      filter.reservationDate = date;
    }
    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      if (!RESERVATION_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ message: 'Status must be Reserved, Completed, or Cancelled.' });
      }
      filter.status = req.query.status;
    }
    const reservations = await FacilityReservation.find(filter)
      .sort({ reservationDate: 1, startTime: 1, createdAt: -1 })
      .populate('facility', 'facilityCode name locationOrZone capacity status');
    return res.json({ reservations });
  } catch (error) {
    return next(error);
  }
}

async function createReservation(req, res, next) {
  const { facility, reservedBy, contactNumber, purposeOrEvent, reservationDate, startTime, endTime, notes = '' } = req.body || {};
  const reserver = typeof reservedBy === 'string' ? reservedBy.trim() : '';
  const contact = typeof contactNumber === 'string' ? contactNumber.trim() : '';
  const purpose = typeof purposeOrEvent === 'string' ? purposeOrEvent.trim() : '';
  const reservationDay = parseDateOnly(reservationDate);

  if (!mongoose.isValidObjectId(facility)) return res.status(400).json({ message: 'Choose a valid facility.' });
  if (!reserver || !contact || !purpose) {
    return res.status(400).json({ message: 'Reserver name, contact number, and purpose or event are required.' });
  }
  if (!reservationDay) return res.status(400).json({ message: 'Reservation date must use YYYY-MM-DD format.' });
  if (!isValidTime(startTime) || !isValidTime(endTime) || startTime >= endTime) {
    return res.status(400).json({ message: 'Enter valid times and make sure the end time is later than the start time.' });
  }
  if (typeof notes !== 'string' || notes.length > 1000) {
    return res.status(400).json({ message: 'Notes must be text no longer than 1000 characters.' });
  }

  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      // Writing the facility document serializes simultaneous reservation checks for this facility.
      const availableFacility = await Facility.findOneAndUpdate(
        { _id: facility, status: 'Available' },
        { $inc: { reservationVersion: 1 } },
        { new: true, session, runValidators: true },
      );
      if (!availableFacility) {
        const existingFacility = await Facility.findById(facility).session(session);
        if (!existingFacility) throw new HttpError(404, 'Facility not found.');
        throw new HttpError(409, `This facility is ${existingFacility.status.toLowerCase()} and cannot be reserved.`);
      }

      const overlap = await FacilityReservation.findOne({
        facility,
        reservationDate: reservationDay,
        status: 'Reserved',
        startTime: { $lt: endTime },
        endTime: { $gt: startTime },
      }).session(session);
      if (overlap) {
        throw new HttpError(409, `Time conflict: this facility is already reserved from ${overlap.startTime} to ${overlap.endTime} on this date.`);
      }

      const [reservation] = await FacilityReservation.create([{
        facility,
        reservedBy: reserver,
        contactNumber: contact,
        purposeOrEvent: purpose,
        reservationDate: reservationDay,
        startTime,
        endTime,
        notes: notes.trim(),
      }], { session });
      result = { reservation, facility: availableFacility };
    });
    return res.status(201).json({ ...result, message: 'Facility reservation created.' });
  } catch (error) {
    return handleError(res, error, next);
  } finally {
    await session.endSession();
  }
}

async function updateReservationStatus(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid reservation ID.' });
  const { status } = req.body || {};
  if (!['Completed', 'Cancelled'].includes(status)) {
    return res.status(400).json({ message: 'Status must be Completed or Cancelled.' });
  }
  try {
    const reservation = await FacilityReservation.findOneAndUpdate(
      { _id: req.params.id, status: 'Reserved' },
      { $set: { status } },
      { new: true, runValidators: true },
    ).populate('facility', 'facilityCode name locationOrZone capacity status');
    if (reservation) return res.json({ reservation, message: `Reservation marked ${status.toLowerCase()}.` });

    const existing = await FacilityReservation.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Reservation not found.' });
    return res.status(409).json({ message: `Reservation is already ${existing.status.toLowerCase()}.` });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listFacilities,
  createFacility,
  updateFacilityStatus,
  listReservations,
  createReservation,
  updateReservationStatus,
};
