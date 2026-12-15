const router = require('express').Router();
const { User } = require('../models');
const { authenticate, signToken } = require('../middleware/auth');
const { asyncHandler, httpError, pick, requireString } = require('../utils/http');

// POST /api/auth/register  -> role is ALWAYS "user" (admins are promoted from the server side)
router.post('/register', asyncHandler(async (req, res) => {
  const data = pick(req.body, ['username', 'password', 'email', 'phoneNumber', 'fullName', 'dateOfBirth', 'profileImage']);
  for (const k of ['username', 'password', 'email', 'phoneNumber', 'fullName']) {
    if (data[k] !== undefined && typeof data[k] !== 'string') throw httpError(400, `${k} must be a string`);
  }
  const user = await User.create({ ...data, role: 'user' });
  res.status(201).json({ token: signToken(user), user });
}));

// POST /api/auth/login
router.post('/login', asyncHandler(async (req, res) => {
  const email = requireString(req.body.email, 'email').toLowerCase().trim();
  const password = requireString(req.body.password, 'password');
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) throw httpError(401, 'Invalid email or password');
  if (user.accountStatus !== 'active') throw httpError(403, `Account is ${user.accountStatus}`);
  await User.updateOne({ _id: user._id }, { lastLogin: new Date() });
  res.json({ token: signToken(user), user });
}));

router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

module.exports = router;
