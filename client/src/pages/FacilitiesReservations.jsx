import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../services/api';

function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString('en-PH', { timeZone: 'UTC' }) : '—';
}

const facilityInitial = { facilityCode: '', name: '', locationOrZone: '', capacity: '' };
const reservationInitial = {
  facility: '', reservedBy: '', contactNumber: '', purposeOrEvent: '', reservationDate: localToday(),
  startTime: '08:00', endTime: '12:00', notes: '',
};

export default function FacilitiesReservations() {
  const [facilities, setFacilities] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [facilityFilter, setFacilityFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [facilityForm, setFacilityForm] = useState(facilityInitial);
  const [reservationForm, setReservationForm] = useState(reservationInitial);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    const query = new URLSearchParams();
    if (facilityFilter) query.set('facility', facilityFilter);
    if (dateFilter) query.set('date', dateFilter);
    if (statusFilter) query.set('status', statusFilter);
    const reservationPath = `/api/facility-reservations${query.size ? `?${query.toString()}` : ''}`;
    const [facilityResult, reservationResult] = await Promise.all([
      apiRequest('/api/facilities'),
      apiRequest(reservationPath),
    ]);
    setFacilities(facilityResult.facilities || []);
    setReservations(reservationResult.reservations || []);
  }, [facilityFilter, dateFilter, statusFilter]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadData()
      .then(() => { if (active) setError(''); })
      .catch((requestError) => { if (active) setError(requestError.message || 'Unable to load facility information.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadData]);

  async function handleCreateFacility(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const result = await apiRequest('/api/facilities', {
        method: 'POST',
        body: JSON.stringify({ ...facilityForm, capacity: facilityForm.capacity ? Number(facilityForm.capacity) : null }),
      });
      setNotice(result.message || 'Facility created.');
      setFacilityForm(facilityInitial);
      await loadData();
    } catch (requestError) {
      setError(requestError.message || 'Unable to create facility.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateReservation(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const result = await apiRequest('/api/facility-reservations', {
        method: 'POST',
        body: JSON.stringify(reservationForm),
      });
      setNotice(result.message || 'Reservation created.');
      setReservationForm({ ...reservationInitial, reservationDate: localToday(), facility: reservationForm.facility });
      await loadData();
    } catch (requestError) {
      setError(requestError.message || 'Unable to create reservation.');
    } finally {
      setSaving(false);
    }
  }

  async function updateFacilityStatus(id, status) {
    setError('');
    setNotice('');
    try {
      const result = await apiRequest(`/api/facilities/${id}/status`, {
        method: 'PATCH', body: JSON.stringify({ status }),
      });
      setNotice(result.message || 'Facility status updated.');
      await loadData();
    } catch (requestError) {
      setError(requestError.message || 'Unable to update facility status.');
    }
  }

  async function updateReservationStatus(id, status) {
    setError('');
    setNotice('');
    try {
      const result = await apiRequest(`/api/facility-reservations/${id}/status`, {
        method: 'PATCH', body: JSON.stringify({ status }),
      });
      setNotice(result.message || 'Reservation status updated.');
      await loadData();
    } catch (requestError) {
      setError(requestError.message || 'Unable to update reservation.');
    }
  }

  const reservableFacilities = facilities.filter((facility) => facility.status === 'Available');

  return (
    <main className="container py-4 py-lg-5">
      <div className="page-heading mb-4">
        <div>
          <p className="eyebrow mb-2">BARANGAY HULO · FACILITY SERVICES</p>
          <h1 className="h2 fw-bold mb-1">Facilities &amp; Reservations</h1>
          <p className="text-secondary mb-0">Manage community spaces and prevent overlapping bookings.</p>
        </div>
        <span className="asset-count badge rounded-pill">{facilities.length} facilities</span>
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      <section className="row g-4 mb-4">
        <div className="col-xl-5">
          <div className="facility-panel card border-0 h-100">
            <div className="card-body p-4">
              <h2 className="h5 fw-bold mb-1">Add a facility</h2>
              <p className="small text-secondary mb-4">Register a bookable barangay space.</p>
              <form onSubmit={handleCreateFacility}>
                <label className="form-label" htmlFor="facility-code">Facility code</label>
                <input className="form-control mb-3" id="facility-code" maxLength="40" required placeholder="e.g. FAC-001" value={facilityForm.facilityCode} onChange={(event) => setFacilityForm({ ...facilityForm, facilityCode: event.target.value })} />
                <label className="form-label" htmlFor="facility-name">Facility name</label>
                <input className="form-control mb-3" id="facility-name" maxLength="160" required placeholder="Barangay Hulo Covered Court" value={facilityForm.name} onChange={(event) => setFacilityForm({ ...facilityForm, name: event.target.value })} />
                <div className="row g-3">
                  <div className="col-md-7">
                    <label className="form-label" htmlFor="facility-location">Location / zone <span className="text-secondary">(optional)</span></label>
                    <input className="form-control" id="facility-location" maxLength="160" value={facilityForm.locationOrZone} onChange={(event) => setFacilityForm({ ...facilityForm, locationOrZone: event.target.value })} />
                  </div>
                  <div className="col-md-5">
                    <label className="form-label" htmlFor="facility-capacity">Capacity <span className="text-secondary">(optional)</span></label>
                    <input className="form-control" id="facility-capacity" type="number" min="1" step="1" value={facilityForm.capacity} onChange={(event) => setFacilityForm({ ...facilityForm, capacity: event.target.value })} />
                  </div>
                </div>
                <button className="btn btn-primary mt-4" disabled={saving}>{saving ? 'Saving…' : 'Add facility'}</button>
              </form>
            </div>
          </div>
        </div>

        <div className="col-xl-7">
          <div className="facility-panel card border-0 h-100">
            <div className="card-body p-4">
              <h2 className="h5 fw-bold mb-1">Book a facility</h2>
              <p className="small text-secondary mb-4">Only Available facilities can be reserved. Overlapping Reserved bookings are blocked.</p>
              <form onSubmit={handleCreateReservation}>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="reservation-facility">Facility</label>
                    <select className="form-select" id="reservation-facility" required value={reservationForm.facility} onChange={(event) => setReservationForm({ ...reservationForm, facility: event.target.value })}>
                      <option value="" disabled>Select facility</option>
                      {reservableFacilities.map((facility) => <option key={facility._id} value={facility._id}>{facility.facilityCode} · {facility.name}</option>)}
                    </select>
                    {reservableFacilities.length === 0 && <span className="small text-danger d-block mt-1">Add or mark a facility Available before booking.</span>}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="reservation-name">Reserver name</label>
                    <input className="form-control" id="reservation-name" maxLength="160" required value={reservationForm.reservedBy} onChange={(event) => setReservationForm({ ...reservationForm, reservedBy: event.target.value })} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="reservation-contact">Contact number</label>
                    <input className="form-control" id="reservation-contact" type="tel" autoComplete="tel" maxLength="80" required placeholder="Mobile number" value={reservationForm.contactNumber} onChange={(event) => setReservationForm({ ...reservationForm, contactNumber: event.target.value })} />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="reservation-purpose">Purpose / event</label>
                    <input className="form-control" id="reservation-purpose" maxLength="240" required placeholder="Community meeting" value={reservationForm.purposeOrEvent} onChange={(event) => setReservationForm({ ...reservationForm, purposeOrEvent: event.target.value })} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label" htmlFor="reservation-date">Date</label>
                    <input className="form-control" id="reservation-date" type="date" min={localToday()} required value={reservationForm.reservationDate} onChange={(event) => setReservationForm({ ...reservationForm, reservationDate: event.target.value })} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label" htmlFor="reservation-start">Start time</label>
                    <input className="form-control" id="reservation-start" type="time" required value={reservationForm.startTime} onChange={(event) => setReservationForm({ ...reservationForm, startTime: event.target.value })} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label" htmlFor="reservation-end">End time</label>
                    <input className="form-control" id="reservation-end" type="time" required value={reservationForm.endTime} onChange={(event) => setReservationForm({ ...reservationForm, endTime: event.target.value })} />
                  </div>
                  <div className="col-12">
                    <label className="form-label" htmlFor="reservation-notes">Notes <span className="text-secondary">(optional)</span></label>
                    <textarea className="form-control" id="reservation-notes" rows="2" maxLength="1000" value={reservationForm.notes} onChange={(event) => setReservationForm({ ...reservationForm, notes: event.target.value })} />
                  </div>
                </div>
                <button className="btn btn-primary mt-4" disabled={saving || reservableFacilities.length === 0}>{saving ? 'Saving reservation…' : 'Create reservation'}</button>
              </form>
            </div>
          </div>
        </div>
      </section>

      <section className="facility-panel card border-0 mb-4">
        <div className="card-body p-4">
          <div className="inventory-toolbar d-flex flex-column flex-md-row justify-content-between gap-3 mb-3 pb-3">
            <div><h2 className="h5 fw-bold mb-1">Facility status</h2><p className="small text-secondary mb-0">Mark spaces unavailable during repairs or closures.</p></div>
          </div>
          {loading ? <p className="text-secondary mb-0">Loading facilities…</p> : facilities.length === 0 ? <p className="text-secondary mb-0">No facilities added yet.</p> : (
            <div className="row g-3">
              {facilities.map((facility) => (
                <div className="col-md-6 col-xl-4" key={facility._id}>
                  <article className="facility-status-card h-100">
                    <div className="d-flex justify-content-between gap-2 mb-2">
                      <span className="product-id-pill">{facility.facilityCode}</span>
                      <span className={`facility-status-badge facility-status-${facility.status.toLowerCase().replaceAll(' ', '-')}`}>{facility.status}</span>
                    </div>
                    <h3 className="h6 fw-bold">{facility.name}</h3>
                    <p className="small text-secondary mb-3">{facility.locationOrZone || 'Location not specified'}{facility.capacity ? ` · Capacity ${facility.capacity}` : ''}</p>
                    <label className="form-label small" htmlFor={`facility-status-${facility._id}`}>Update status</label>
                    <select className="form-select form-select-sm" id={`facility-status-${facility._id}`} value={facility.status} onChange={(event) => updateFacilityStatus(facility._id, event.target.value)}>
                      <option>Available</option><option>Under Maintenance</option><option>Unavailable</option>
                    </select>
                  </article>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="facility-panel card border-0">
        <div className="card-body p-0">
          <div className="inventory-toolbar d-flex flex-column flex-lg-row justify-content-between gap-3 p-4">
            <div><h2 className="h5 fw-bold mb-1">Facility reservations</h2><p className="small text-secondary mb-0">Review bookings and update their status.</p></div>
            <div className="d-flex flex-column flex-sm-row gap-2 facility-filters">
              <select className="form-select" aria-label="Filter reservations by facility" value={facilityFilter} onChange={(event) => setFacilityFilter(event.target.value)}>
                <option value="">All facilities</option>{facilities.map((facility) => <option key={facility._id} value={facility._id}>{facility.facilityCode} · {facility.name}</option>)}
              </select>
              <input className="form-control" aria-label="Filter reservations by date" type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} />
              <select className="form-select" aria-label="Filter reservations by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="">All statuses</option><option>Reserved</option><option>Completed</option><option>Cancelled</option>
              </select>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table align-middle mb-0 asset-table facility-reservation-table">
              <thead><tr><th>Facility</th><th>Date &amp; Time</th><th>Reserved By</th><th>Contact</th><th>Purpose / Event</th><th>Status</th><th>Notes</th><th>Action</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan="8" className="text-center text-secondary py-5">Loading reservations…</td></tr>
                  : reservations.length === 0 ? <tr><td colSpan="8" className="text-center text-secondary py-5">No reservations match these filters.</td></tr>
                    : reservations.map((reservation) => (
                      <tr key={reservation._id}>
                        <td><span className="product-id-pill">{reservation.facility?.facilityCode || '—'}</span><div className="small mt-1">{reservation.facility?.name || 'Facility unavailable'}</div></td>
                        <td>{formatDate(reservation.reservationDate)}<div className="small text-secondary">{reservation.startTime}–{reservation.endTime}</div></td>
                        <td className="fw-semibold">{reservation.reservedBy}</td>
                        <td>{reservation.contactNumber}</td>
                        <td>{reservation.purposeOrEvent}</td>
                        <td><span className={`facility-reservation-status facility-reservation-${reservation.status.toLowerCase()}`}>{reservation.status}</span></td>
                        <td>{reservation.notes || <span className="text-secondary">—</span>}</td>
                        <td>{reservation.status === 'Reserved' ? <div className="d-flex gap-2"><button className="btn btn-sm btn-outline-primary" onClick={() => updateReservationStatus(reservation._id, 'Completed')}>Complete</button><button className="btn btn-sm btn-outline-danger" onClick={() => updateReservationStatus(reservation._id, 'Cancelled')}>Cancel</button></div> : <span className="text-secondary small">—</span>}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}
