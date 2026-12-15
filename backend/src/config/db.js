const mongoose = require('mongoose');

module.exports = async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/road_safety';
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { family: 4, serverSelectionTimeoutMS: 30000 });
  console.log('MongoDB connected');
  // build all indexes (unique, 2dsphere, ...) defined in the models
  Promise.all(Object.values(mongoose.models).map((m) => m.init())).catch((e) =>
    console.warn('Index init warning:', e.message)
  );
  return mongoose.connection;
};
