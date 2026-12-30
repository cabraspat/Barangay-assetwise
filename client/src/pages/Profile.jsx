import { useEffect, useState } from 'react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

const emptyProfile = {
  fullName: '', email: '', contactNumber: '', address: '', fbMessenger: '', departmentOrZone: '', avatarUrl: '',
};

function initials(name = '') {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('') || '?';
}

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState(emptyProfile);
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [profileMessage, setProfileMessage] = useState(null);
  const [passwordMessage, setPasswordMessage] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setProfile({ ...emptyProfile, ...user });
  }, [user]);

  function updateField(event) {
    setProfile((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setProfileMessage({ type: 'danger', text: 'Choose an image file.' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProfileMessage({ type: 'danger', text: 'Choose an image smaller than 2 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setProfile((current) => ({ ...current, avatarUrl: reader.result }));
    reader.onerror = () => setProfileMessage({ type: 'danger', text: 'Could not read that image. Please try again.' });
    reader.readAsDataURL(file);
  }

  async function saveProfile(event) {
    event.preventDefault();
    setSavingProfile(true);
    setProfileMessage(null);
    try {
      const { user: nextUser } = await apiRequest('/api/auth/me', {
        method: 'PATCH', body: JSON.stringify(profile),
      });
      updateUser(nextUser);
      setProfileMessage({ type: 'success', text: 'Your profile was updated.' });
    } catch (error) {
      setProfileMessage({ type: 'danger', text: error.message });
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setPasswordMessage(null);
    if (password.newPassword.length < 8) {
      setPasswordMessage({ type: 'danger', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (password.newPassword !== password.confirmPassword) {
      setPasswordMessage({ type: 'danger', text: 'New password and confirmation do not match.' });
      return;
    }
    setSavingPassword(true);
    try {
      const result = await apiRequest('/api/auth/password', {
        method: 'PUT', body: JSON.stringify(password),
      });
      setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordMessage({ type: 'success', text: result.message || 'Password updated successfully.' });
    } catch (error) {
      setPasswordMessage({ type: 'danger', text: error.message });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <main className="container py-4 py-lg-5">
      <div className="page-heading mb-4">
        <div><p className="eyebrow mb-2">ACCOUNT SETTINGS</p><h1 className="h2 fw-bold mb-0">My Profile</h1></div>
        <span className="badge rounded-pill role-badge text-capitalize px-3 py-2">{user.role}</span>
      </div>

      <div className="row g-4">
        <div className="col-lg-8">
          <section className="card profile-card profile-edit-card border-0">
            <div className="card-body p-4 p-lg-5">
              <h2 className="h5 fw-bold mb-4">Profile Information</h2>
              {profileMessage && <div className={`alert alert-${profileMessage.type}`} role="status">{profileMessage.text}</div>}
              <form onSubmit={saveProfile}>
                <div className="profile-photo-row mb-4">
                  <div className="profile-avatar" aria-label={`${profile.fullName || user.fullName} profile picture`}>
                    {profile.avatarUrl ? <img src={profile.avatarUrl} alt="Profile preview" /> : <span>{initials(profile.fullName || user.fullName)}</span>}
                  </div>
                  <div>
                    <div className="fw-semibold">Profile Picture</div>
                    <div className="small text-secondary mb-2">PNG, JPG, GIF or WebP. Maximum 2 MB.</div>
                    <label className="btn btn-sm btn-outline-primary me-2 mb-1">
                      Upload / Change<input className="visually-hidden" type="file" accept="image/*" onChange={handleImage} />
                    </label>
                    {profile.avatarUrl && <button className="btn btn-sm btn-link text-danger mb-1" type="button" onClick={() => setProfile((current) => ({ ...current, avatarUrl: '' }))}>Remove picture</button>}
                  </div>
                </div>
                <div className="row g-3">
                  <div className="col-md-6"><label className="form-label" htmlFor="fullName">Full Name</label><input className="form-control" id="fullName" name="fullName" required maxLength="120" value={profile.fullName} onChange={updateField} /></div>
                  <div className="col-md-6"><label className="form-label" htmlFor="email">Email</label><input className="form-control" id="email" name="email" type="email" required value={profile.email} onChange={updateField} /></div>
                  <div className="col-md-6"><label className="form-label" htmlFor="contactNumber">Contact Number</label><input className="form-control" id="contactNumber" name="contactNumber" maxLength="40" value={profile.contactNumber} onChange={updateField} /></div>
                  <div className="col-md-6"><label className="form-label" htmlFor="fbMessenger">FB Messenger</label><input className="form-control" id="fbMessenger" name="fbMessenger" maxLength="200" placeholder="Handle or profile URL" value={profile.fbMessenger} onChange={updateField} /></div>
                  <div className="col-12"><label className="form-label" htmlFor="address">Address</label><textarea className="form-control" id="address" name="address" rows="2" maxLength="300" value={profile.address} onChange={updateField} /></div>
                  <div className="col-md-8"><label className="form-label" htmlFor="departmentOrZone">Department / Assigned Zone</label><input className="form-control" id="departmentOrZone" name="departmentOrZone" maxLength="160" value={profile.departmentOrZone} onChange={updateField} /></div>
                  <div className="col-md-4"><label className="form-label" htmlFor="role">Role</label><input className="form-control text-capitalize" id="role" value={user.role} readOnly /></div>
                </div>
                <div className="mt-4"><button className="btn btn-primary px-4" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save Changes'}</button></div>
              </form>
            </div>
          </section>
        </div>

        <div className="col-lg-4">
          <section className="card profile-card profile-edit-card border-0">
            <div className="card-body p-4">
              <h2 className="h5 fw-bold mb-2">Change Password</h2>
              <p className="small text-secondary mb-4">Use at least 8 characters for your new password.</p>
              {passwordMessage && <div className={`alert alert-${passwordMessage.type}`} role="status">{passwordMessage.text}</div>}
              <form onSubmit={changePassword}>
                <div className="mb-3"><label className="form-label" htmlFor="currentPassword">Current Password</label><input className="form-control" id="currentPassword" type="password" autoComplete="current-password" required value={password.currentPassword} onChange={(e) => setPassword({ ...password, currentPassword: e.target.value })} /></div>
                <div className="mb-3"><label className="form-label" htmlFor="newPassword">New Password</label><input className="form-control" id="newPassword" type="password" autoComplete="new-password" minLength="8" required value={password.newPassword} onChange={(e) => setPassword({ ...password, newPassword: e.target.value })} /></div>
                <div className="mb-4"><label className="form-label" htmlFor="confirmPassword">Confirm New Password</label><input className="form-control" id="confirmPassword" type="password" autoComplete="new-password" required value={password.confirmPassword} onChange={(e) => setPassword({ ...password, confirmPassword: e.target.value })} /></div>
                <button className="btn btn-primary w-100" disabled={savingPassword}>{savingPassword ? 'Updating…' : 'Update Password'}</button>
              </form>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
