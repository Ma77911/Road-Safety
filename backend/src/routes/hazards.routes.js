const router = require('express').Router();
const { Hazard, HazardReport, Verification, UserRoute, Detection } = require('../models');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { asyncHandler, httpError, pick, requireId, oneOf } = require('../utils/http');
const C = require('../config/constants');
const { submitVerification, findNearbyHazards } = require('../services/hazard.service');
const { notifyUsers } = require('../services/notification.service');

// GET /api/hazards/nearby?lat=&lng=&radius=500   (Map screen / proximity alerts)
router.get('/nearby', authenticate, asyncHandler(async (req, res) => {
  const latitude = Number(req.query.lat);
  const longitude = Number(req.query.lng);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw httpError(400, 'lat must be between -90 and 90');
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw httpError(400, 'lng must be between -180 and 180');
  const meters = Math.min(Number(req.query.radius) || C.NEARBY.defaultMeters, C.NEARBY.maxMeters);
  const hazards = await findNearbyHazards({ latitude, longitude, meters }).limit(100);
  res.json({ count: hazards.length, hazards });
}));

router.get('/:id', authenticate, asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(requireId(req.params.id));
  if (!hazard) throw httpError(404, 'Hazard not found');
  res.json({ hazard });
}));

// POST /api/hazards/:id/verify  { choice: "confirm" | "reject" }
router.post('/:id/verify', authenticate, asyncHandler(async (req, res) => {
  const choice = oneOf(req.body.choice, C.VERIFICATION_CHOICES, 'choice');
  const hazard = await submitVerification({ userId: req.user._id, hazardId: requireId(req.params.id), choice });
  res.status(201).json({ hazard });
}));

// ---- admin ----
// PATCH /api/hazards/:id  { severityLevel?, hazardStatus?, description? }
router.patch('/:id', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(requireId(req.params.id));
  if (!hazard) throw httpError(404, 'Hazard not found');
  const wasResolved = hazard.hazardStatus === 'resolved';
  hazard.set(pick(req.body, ['severityLevel', 'hazardStatus', 'description']));
  await hazard.save();

  if (!wasResolved && hazard.hazardStatus === 'resolved') {
    const [voters, reporters] = await Promise.all([
      Verification.distinct('user', { hazard: hazard._id }),
      HazardReport.distinct('user', { hazard: hazard._id }),
    ]);
    await notifyUsers([...voters, ...reporters], {
      type: 'hazard_resolved', title: 'Hazard resolved', message: `A ${hazard.hazardType} you helped report has been resolved.`,
    });
  }
  res.json({ hazard });
}));

// DELETE /api/hazards/:id   (only resolved hazards can be removed)
router.delete('/:id', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(requireId(req.params.id));
  if (!hazard) throw httpError(404, 'Hazard not found');
  if (hazard.hazardStatus !== 'resolved') throw httpError(409, 'Only resolved hazards can be removed');
  await Promise.all([
    Verification.deleteMany({ hazard: hazard._id }),
    UserRoute.updateMany({ hazards: hazard._id }, { $pull: { hazards: hazard._id } }),
    HazardReport.updateMany({ hazard: hazard._id }, { $unset: { hazard: 1 } }),
    Detection.updateMany({ hazard: hazard._id }, { $unset: { hazard: 1 } }),
  ]);
  await hazard.deleteOne();
  res.json({ deleted: true });
}));

module.exports = router;
