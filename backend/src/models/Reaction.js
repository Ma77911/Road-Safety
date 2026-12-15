const mongoose = require('mongoose');
const C = require('../config/constants');

const { ObjectId } = mongoose.Schema.Types;

const reactionSchema = new mongoose.Schema({
  user: { type: ObjectId, ref: 'User', required: true },
  post: { type: ObjectId, ref: 'Post', required: true },
  reactionType: { type: String, enum: C.REACTION_TYPES, required: true },
  reactionDate: { type: Date, default: Date.now },
});

// one reaction per user per post
reactionSchema.index({ user: 1, post: 1 }, { unique: true });
reactionSchema.index({ post: 1 });

module.exports = mongoose.model('Reaction', reactionSchema);
