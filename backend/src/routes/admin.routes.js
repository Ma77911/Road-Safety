const router = require('express').Router();
const {
  User,
  Hazard,
  HazardReport,
  ResolutionRequest,
  DetectionSession,
  Detection,
  Post,
  UserRoute,
  Verification,
} = require('../models');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { asyncHandler, httpError, pick, requireId, oneOf } = require('../utils/http');
const C = require('../config/constants');

router.use(authenticate, requireAdmin);

// GET /api/admin/stats - Real MongoDB aggregation statistics
router.get('/stats', asyncHandler(async (req, res) => {
  const rawTz = typeof req.query.tz === 'string' && req.query.tz.trim() ? req.query.tz.trim() : 'Africa/Cairo';
  let tz = 'Africa/Cairo';
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: rawTz });
    tz = rawTz;
  } catch {
    tz = 'Africa/Cairo';
  }
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    verifiedUsers,
    adminUsers,
    totalHazards,
    activeHazards,
    resolvedHazards,
    pendingReports,
    approvedReports,
    rejectedReports,
    totalDetectionSessions,
    totalDetections,
    pendingResolutionRequests,
    totalPosts,
    pendingPosts,
    hazardsByType,
    hazardsBySeverity,
    reportsByStatus,
    postsByStatus,
    monthlyReports,
    monthlyUsers,
    dailyHazardsRaw,
    dailyUnlinkedReportsRaw,
    detectionStats,
  ] = await Promise.all([
    User.countDocuments(),
    Verification.countDocuments({ status: 'approved' }),
    User.countDocuments({ role: 'admin' }),
    Hazard.countDocuments(),
    Hazard.countDocuments({ hazardStatus: 'active' }),
    Hazard.countDocuments({ hazardStatus: 'resolved' }),
    HazardReport.countDocuments({ reportStatus: 'pending' }),
    HazardReport.countDocuments({ reportStatus: 'approved' }),
    HazardReport.countDocuments({ reportStatus: 'rejected' }),
    DetectionSession.countDocuments(),
    Detection.countDocuments(),
    ResolutionRequest.countDocuments({ status: 'pending' }),
    Post.countDocuments(),
    Post.countDocuments({ status: 'pending' }),
    Hazard.aggregate([{ $group: { _id: '$hazardType', count: { $sum: 1 } } }]),
    Hazard.aggregate([{ $group: { _id: '$severityLevel', count: { $sum: 1 } } }]),
    HazardReport.aggregate([{ $group: { _id: '$reportStatus', count: { $sum: 1 } } }]),
    Post.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    HazardReport.aggregate([
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$reportDate' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]),
    User.aggregate([
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$registrationDate' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]),
    Hazard.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: tz } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    HazardReport.aggregate([
      {
        $match: {
          createdAt: { $gte: sevenDaysAgo },
          $or: [{ hazard: { $exists: false } }, { hazard: null }],
        },
      },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: tz } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Detection.aggregate([
      {
        $group: {
          _id: null,
          avgConfidence: { $avg: '$confidenceScore' },
          flaggedCount: { $sum: { $cond: [{ $lt: ['$confidenceScore', C.AI_RULES.autoActivateConfidence] }, 1, 0] } },
        },
      },
    ]),
  ]);

  // Build exact last 7 local days in the requested timezone (default Africa/Cairo)
  const dateFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const countByDate = new Map();
  for (const row of dailyHazardsRaw) {
    countByDate.set(row._id, (countByDate.get(row._id) || 0) + row.count);
  }
  for (const row of dailyUnlinkedReportsRaw) {
    countByDate.set(row._id, (countByDate.get(row._id) || 0) + row.count);
  }
  const dailyReports = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = dateFmt.format(d);
    dailyReports.push({ date: key, count: countByDate.get(key) || 0 });
  }

  res.json({
    kpis: {
      totalUsers,
      verifiedUsers,
      normalUsers: Math.max(0, totalUsers - adminUsers),
      adminUsers,
      totalHazards,
      activeHazards,
      resolvedHazards,
      pendingReports,
      approvedReports,
      rejectedReports,
      totalDetectionSessions,
      totalDetections,
      pendingResolutionRequests,
      totalPosts,
      pendingPosts,
      avgConfidence: detectionStats[0]?.avgConfidence || 0,
      flaggedDetections: detectionStats[0]?.flaggedCount || 0,
    },
    charts: {
      hazardsByType,
      hazardsBySeverity,
      reportsByStatus,
      postsByStatus,
      monthlyReports,
      monthlyUsers,
      dailyReports,
    },
  });
}));

// GET /api/admin/users
router.get('/users', asyncHandler(async (req, res) => {
  const { search = '', role = '', status = '', page = 1, limit = 20 } = req.query;
  const query = {};
  if (role && role !== 'all') query.role = role;
  if (status && status !== 'All') query.accountStatus = status.toLowerCase();
  if (search) {
    query.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { username: { $regex: search, $options: 'i' } },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [users, total] = await Promise.all([
    User.find(query)
      .select('-password -__v')
      .sort({ registrationDate: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    User.countDocuments(query),
  ]);

  res.json({ users, total, page: pageNum, limit: limitNum });
}));

// POST /api/admin/users - Protected admin user creation (supports role: 'user' | 'admin')
router.post('/users', asyncHandler(async (req, res) => {
  const data = pick(req.body, [
    'username',
    'password',
    'email',
    'phoneNumber',
    'fullName',
    'dateOfBirth',
    'role',
    'profileImage',
  ]);
  const role = oneOf(data.role || 'user', C.ROLES, 'role');
  const user = await User.create({ ...data, role });
  res.status(201).json({ user });
}));

// PATCH /api/admin/users/:id
router.patch('/users/:id', asyncHandler(async (req, res) => {
  const id = requireId(req.params.id);
  const existing = await User.findById(id);
  if (!existing) throw httpError(404, 'User not found');

  const updates = pick(req.body, ['fullName', 'role', 'accountStatus', 'phoneNumber']);
  if (updates.role) oneOf(updates.role, C.ROLES, 'role');
  if (updates.accountStatus) oneOf(updates.accountStatus, C.ACCOUNT_STATUS, 'accountStatus');
  if (updates.phoneNumber === existing.phoneNumber) delete updates.phoneNumber;

  // Protect the last active admin from accidental demotion or deactivation
  const isRemovingAdmin =
    existing.role === 'admin' &&
    ((updates.role && updates.role !== 'admin') ||
      (updates.accountStatus && updates.accountStatus !== 'active'));
  if (isRemovingAdmin) {
    const activeAdmins = await User.countDocuments({ role: 'admin', accountStatus: 'active' });
    if (activeAdmins <= 1) {
      throw httpError(409, 'Cannot demote or deactivate the last active admin');
    }
  }

  const updated = await User.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true }
  ).select('-password -__v');
  res.json({ user: updated });
}));

// GET /api/admin/hazards
router.get('/hazards', asyncHandler(async (req, res) => {
  const { search = '', type = '', severity = '', status = '', page = 1, limit = 50 } = req.query;
  const query = {};
  if (type && type !== 'All') query.hazardType = type;
  if (severity && severity !== 'All') query.severityLevel = severity.toLowerCase();
  if (status && status !== 'All') query.hazardStatus = status.toLowerCase();
  if (search) {
    query.$or = [
      { hazardType: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
      { address: { $regex: search, $options: 'i' } },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [hazards, total] = await Promise.all([
    Hazard.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Hazard.countDocuments(query),
  ]);

  res.json({ hazards, total, page: pageNum, limit: limitNum });
}));

// POST /api/admin/hazards
router.post('/hazards', asyncHandler(async (req, res) => {
  const data = pick(req.body, [
    'hazardType',
    'severityLevel',
    'hazardStatus',
    'description',
    'address',
    'latitude',
    'longitude',
  ]);
  const hazard = await Hazard.create({
    hazardType: data.hazardType || 'pothole',
    severityLevel: (data.severityLevel || 'medium').toLowerCase(),
    hazardStatus: (data.hazardStatus || 'active').toLowerCase(),
    description: data.description || '',
    address: data.address || '',
    latitude: Number(data.latitude),
    longitude: Number(data.longitude),
  });
  res.status(201).json({ hazard });
}));

// PATCH /api/admin/hazards/:id (supports updating coordinates, address, description, severityLevel, hazardStatus)
router.patch('/hazards/:id', asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(requireId(req.params.id));
  if (!hazard) throw httpError(404, 'Hazard not found');
  const updates = pick(req.body, [
    'hazardType',
    'severityLevel',
    'hazardStatus',
    'description',
    'address',
    'latitude',
    'longitude',
  ]);
  hazard.set(updates);
  await hazard.save();
  res.json({ hazard });
}));

// GET /api/admin/reports
router.get('/reports', asyncHandler(async (req, res) => {
  const { status = 'all', limit = 50 } = req.query;
  const query = {};
  if (status && status !== 'all') {
    query.reportStatus = oneOf(status, C.REVIEW_STATUS, 'status');
  }
  const reports = await HazardReport.find(query)
    .sort({ createdAt: -1 })
    .limit(Math.min(100, Number(limit) || 50))
    .populate('user', 'fullName username email reputationScore')
    .populate('hazard', 'hazardType hazardStatus severityLevel latitude longitude address')
    .lean();
  res.json({ reports });
}));

// GET /api/admin/resolutions
router.get('/resolutions', asyncHandler(async (req, res) => {
  const { status = 'all', limit = 50 } = req.query;
  const query = {};
  if (status && status !== 'all') {
    query.status = oneOf(status, C.REVIEW_STATUS, 'status');
  }
  const requests = await ResolutionRequest.find(query)
    .sort({ requestDate: -1 })
    .limit(Math.min(100, Number(limit) || 50))
    .populate('user', 'fullName username email')
    .populate('hazard', 'hazardType severityLevel hazardStatus latitude longitude address')
    .populate('reviewedBy', 'fullName email')
    .lean();
  res.json({ requests });
}));

// GET /api/admin/detections
router.get('/detections', asyncHandler(async (req, res) => {
  const [detections, sessions] = await Promise.all([
    Detection.find().sort({ detectedAt: -1 }).limit(50).lean(),
    DetectionSession.find().sort({ startTime: -1 }).limit(20).populate('user', 'fullName email').lean(),
  ]);
  res.json({ detections, sessions });
}));

// GET /api/admin/user-routes
router.get('/user-routes', asyncHandler(async (req, res) => {
  const routes = await UserRoute.find()
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('user', 'fullName email')
    .populate('hazards', 'hazardType severityLevel hazardStatus')
    .lean();
  res.json({ routes });
}));

module.exports = router;
