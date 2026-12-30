const jwt = require('jsonwebtoken');
const User = require('../models/User');

function publicUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    contactNumber: user.contactNumber,
    address: user.address,
    fbMessenger: user.fbMessenger || '',
    departmentOrZone: user.departmentOrZone || '',
    avatarUrl: user.avatarUrl || '',
    createdAt: user.createdAt,
  };
}

function createToken(user) {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured');
  return jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

async function register(req, res, next) {
  try {
    const { fullName, email, password, role, contactNumber, address } = req.body;
    if (!fullName || !email || !password) {
      return res.status(400).json({ message: 'Full name, email, and password are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    if (role && !['staff', 'resident'].includes(role)) {
      return res.status(400).json({ message: 'Role must be staff or resident.' });
    }

    const user = await User.create({ fullName, email: normalizedEmail, password, role, contactNumber, address });
    return res.status(201).json({ token: createToken(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists.' });
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    return res.json({ token: createToken(user), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
}

async function me(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User account not found.' });
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
}

async function updateMe(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User account not found.' });

    const allowed = ['fullName', 'email', 'contactNumber', 'address', 'fbMessenger', 'departmentOrZone', 'avatarUrl'];
    for (const field of allowed) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        if (typeof req.body[field] !== 'string') {
          return res.status(400).json({ message: `${field} must be text.` });
        }
        user[field] = req.body[field].trim();
      }
    }
    if (!user.fullName) return res.status(400).json({ message: 'Full name is required.' });
    user.email = user.email.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    if (await User.exists({ email: user.email, _id: { $ne: user._id } })) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    if (user.contactNumber.length > 40 || user.address.length > 300 || user.fbMessenger.length > 200 || user.departmentOrZone.length > 160) {
      return res.status(400).json({ message: 'One or more profile fields exceed the allowed length.' });
    }
    const avatar = user.avatarUrl;
    const isImageData = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar);
    const isHttpsUrl = /^https:\/\//i.test(avatar);
    if (avatar && !isImageData && !isHttpsUrl) {
      return res.status(400).json({ message: 'Profile picture must be an image data URL or HTTPS URL.' });
    }
    if (isImageData && avatar.length > 4_000_000) {
      return res.status(413).json({ message: 'Profile picture must be smaller than 3 MB.' });
    }
    await user.save();
    return res.json({ user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists.' });
    return next(error);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: 'Complete all password fields.' });
    }
    if (newPassword.length < 8) return res.status(400).json({ message: 'New password must be at least 8 characters.' });
    if (newPassword !== confirmPassword) return res.status(400).json({ message: 'New password and confirmation do not match.' });
    if (newPassword === currentPassword) return res.status(400).json({ message: 'Choose a new password different from your current password.' });
    const user = await User.findById(req.user.id).select('+password');
    if (!user) return res.status(404).json({ message: 'User account not found.' });
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }
    user.password = newPassword;
    await user.save();
    return res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = { register, login, me, updateMe, changePassword };
