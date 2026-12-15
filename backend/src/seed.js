require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const M = require('./models');
const { submitVerification } = require('./services/hazard.service');

async function run() {
  await connectDB();
  await Promise.all(Object.values(M).map((m) => m.deleteMany({})));

  const [admin, ahmed, mona] = await M.User.create([
    { username: 'admin_rs', password: 'Passw0rd!123', email: 'roadsafety.admin@gmail.com', phoneNumber: '01012345678',
      fullName: 'Road Safety Admin', dateOfBirth: new Date('1990-03-10'), role: 'admin' },
    { username: 'ahmed_h', password: 'Passw0rd!123', email: 'ahmed.hassan98@gmail.com', phoneNumber: '01112345679',
      fullName: 'Ahmed Hassan', dateOfBirth: new Date('1998-05-14') },
    { username: 'mona_i', password: 'Passw0rd!123', email: 'mona.ibrahim95@gmail.com', phoneNumber: '+201212345680',
      fullName: 'Mona Ibrahim', dateOfBirth: new Date('1995-11-02') },
  ]);

  const [h1, h2] = await M.Hazard.create([
    { hazardType: 'pothole', description: 'Large pothole in the right lane', latitude: 24.0889, longitude: 32.8998,
      address: 'Corniche El Nile, Aswan', severityLevel: 'high' },
    { hazardType: 'debris', description: 'Rocks on the road', latitude: 24.0934, longitude: 32.9012,
      address: 'Aswan', severityLevel: 'medium' },
  ]);

  // community votes -> hazard 1 becomes "active" after 3 confirmations
  for (const u of [admin, ahmed, mona]) {
    await submitVerification({ userId: u._id, hazardId: h1._id, choice: 'confirm' });
  }

  await M.HazardReport.create({
    user: ahmed._id, hazard: h2._id, description: 'Rocks fell from the hill', latitude: 24.0934, longitude: 32.9012,
    reportedHazardType: 'debris', severityLevel: 'medium', evidenceImageUrl: 'https://example.com/img/rocks.jpg',
  });

  await M.UserRoute.create({
    user: mona._id, originLatitude: 24.0877, originLongitude: 32.898, destinationLatitude: 24.0969,
    destinationLongitude: 32.9066, routeDistance: 1900, estimatedDuration: 420, hazards: [h1._id, h2._id],
  });

  await M.ResolutionRequest.create([
    { user: ahmed._id, hazard: h1._id, description: 'The pothole was repaired today' },
    { user: mona._id, hazard: h2._id, description: 'Rocks were removed', status: 'approved',
      reviewedBy: admin._id, reviewDate: new Date(), adminComment: 'Confirmed by the municipality' },
  ]);
  await M.Hazard.updateOne({ _id: h2._id }, { hazardStatus: 'resolved' });

  const session = await M.DetectionSession.create({ user: ahmed._id, deviceName: 'Dashcam-01' });
  await M.Detection.create({
    session: session._id, hazard: h1._id, latitude: 24.0889, longitude: 32.8998, detectedHazardType: 'pothole',
    confidenceScore: 0.92, estimatedSeverity: 'high', distanceFromVehicle: 35, modelName: 'yolov8-road-v1',
  });

  const post = await M.Post.create({
    user: mona._id, content: 'Be careful near the Corniche, big pothole!', postType: 'hazard_alert',
    location: 'Aswan Corniche', status: 'approved', reviewedBy: admin._id, reviewedAt: new Date(),
  });
  await M.Reaction.create({ user: ahmed._id, post: post._id, reactionType: 'helpful' });

  const note = await M.Notification.create({
    type: 'proximity_alert', title: 'Hazard ahead', message: 'Pothole 300m ahead on your route',
  });
  await M.Receive.create({ user: mona._id, notification: note._id });

  console.log('Seed finished');
  await mongoose.disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
