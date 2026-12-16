const router = require('express').Router();
const { Post, Reaction } = require('../models');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { asyncHandler, httpError, pick, parsePage, requireId, oneOf } = require('../utils/http');
const C = require('../config/constants');
const { notifyUsers } = require('../services/notification.service');

const visibleTo = (user) => ({ $or: [{ status: 'approved', visibility: 'public' }, { user: user._id }] });

// POST /api/posts   (starts as "pending" until an admin approves it)
router.post('/', authenticate, asyncHandler(async (req, res) => {
  const data = pick(req.body, ['content', 'postType', 'mediaUrl', 'mediaType', 'location', 'visibility']);
  const post = await Post.create({ ...data, user: req.user._id, status: 'pending' });
  res.status(201).json({ post });
}));

// GET /api/posts   community feed: approved public posts + my own, with reaction counts
router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { limit, skip } = parsePage(req.query);
  const posts = await Post.find(visibleTo(req.user)).sort({ createdAt: -1 }).skip(skip).limit(limit)
    .populate('user', 'fullName username profileImage').lean();
  const ids = posts.map((p) => p._id);

  const [counts, mine] = await Promise.all([
    Reaction.aggregate([
      { $match: { post: { $in: ids } } },
      { $group: { _id: { post: '$post', type: '$reactionType' }, count: { $sum: 1 } } },
    ]),
    Reaction.find({ user: req.user._id, post: { $in: ids } }).lean(),
  ]);
  const countMap = {};
  counts.forEach((c) => { (countMap[c._id.post] ||= {})[c._id.type] = c.count; });
  const mineMap = Object.fromEntries(mine.map((r) => [r.post, r.reactionType]));

  res.json({
    posts: posts.map((p) => ({ ...p, reactions: countMap[p._id] || {}, myReaction: mineMap[p._id] || null })),
  });
}));

// GET /api/posts/admin?status=all|pending|approved|rejected  (admin moderation queue)
router.get('/admin', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const rawStatus = req.query.status || 'all';
  const query = rawStatus === 'all' ? {} : { status: oneOf(rawStatus, C.REVIEW_STATUS, 'status') };
  const { limit, skip } = parsePage(req.query);
  const posts = await Post.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit)
    .populate('user', 'fullName username');
  res.json({ posts });
}));

// PATCH /api/posts/:id/review  { decision }  (admin can approve, reject, or move back to pending)
router.patch('/:id/review', authenticate, requireAdmin, asyncHandler(async (req, res) => {
  const decision = oneOf(req.body.decision, ['approved', 'rejected', 'pending'], 'decision');
  const post = await Post.findById(requireId(req.params.id));
  if (!post) throw httpError(404, 'Post not found');
  post.status = decision;
  post.reviewedBy = req.user._id;
  post.reviewedAt = new Date();
  await post.save();
  if (decision === 'approved' || decision === 'rejected') {
    const approved = decision === 'approved';
    await notifyUsers([post.user], {
      type: approved ? 'report_approved' : 'report_rejected',
      title: approved ? 'Post approved' : 'Post rejected',
      message: approved ? 'Your post is now visible to the community.' : 'Your post was reviewed and rejected.',
    });
  }
  res.json({ post });
}));

// DELETE /api/posts/:id  (owner or admin)
router.delete('/:id', authenticate, asyncHandler(async (req, res) => {
  const post = await Post.findById(requireId(req.params.id));
  if (!post || (String(post.user) !== String(req.user._id) && req.user.role !== 'admin')) throw httpError(404, 'Post not found');
  await Reaction.deleteMany({ post: post._id });
  await post.deleteOne();
  res.json({ deleted: true });
}));

// PUT /api/posts/:id/reaction  { reactionType }   one reaction per user, changing replaces it
router.put('/:id/reaction', authenticate, asyncHandler(async (req, res) => {
  const reactionType = oneOf(req.body.reactionType, C.REACTION_TYPES, 'reactionType');
  const post = await Post.findOne({ _id: requireId(req.params.id), ...visibleTo(req.user) });
  if (!post) throw httpError(404, 'Post not found');
  const reaction = await Reaction.findOneAndUpdate(
    { user: req.user._id, post: post._id },
    { reactionType, reactionDate: new Date() },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
  );
  res.json({ reaction });
}));

router.delete('/:id/reaction', authenticate, asyncHandler(async (req, res) => {
  await Reaction.deleteOne({ user: req.user._id, post: requireId(req.params.id) });
  res.json({ deleted: true });
}));

module.exports = router;
