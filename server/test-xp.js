require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const XPTransaction = require('./models/XPTransaction');
const { 
  awardAcademicXP, 
  getXPBySubject, 
  getXPBySubjectUnits,
  getXPByExercise,
  getXPForContent,
  calculateLevel
} = require('./services/xpService');

async function runTests() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  // Find or create test user
  let user = await User.findOne({ username: 'testuser' });
  if (!user) {
    user = await User.create({
      username: 'testuser',
      email: 'testuser@example.com',
      passwordHash: 'dummy',
    });
  }

  // Clear existing XP for this user
  await XPTransaction.deleteMany({ user: user._id });
  user.xp = 0;
  user.level = 1;
  await user.save();
  
  console.log('\n--- 1. User completes the exercise ---');
  let result = await awardAcademicXP(user._id, 'phy-unit1-1.5-1.5.1', 'EXERCISE_COMPLETED', { completed: true });
  console.log('Result:', result);
  
  console.log('\n--- 2. User gets 100% on the exercise ---');
  result = await awardAcademicXP(user._id, 'phy-unit1-1.5-1.5.1', 'PERFECT_EXERCISE', { score: 100 });
  console.log('Result:', result);
  
  console.log('\n--- 3. Try completing the same exercise again (duplicate) ---');
  result = await awardAcademicXP(user._id, 'phy-unit1-1.5-1.5.1', 'EXERCISE_COMPLETED', { completed: true });
  console.log('Result:', result);

  console.log('\n--- 4. Complete the subtopic ---');
  result = await awardAcademicXP(user._id, 'phy-unit1-1.5-1.5.1', 'SUBTOPIC_COMPLETED', { completed: true });
  console.log('Result:', result);

  console.log('\n--- 5. Check Subject XP ---');
  const subjects = await getXPBySubject(user._id);
  console.log('Subjects:', subjects);

  console.log('\n--- 6. Check Unit XP ---');
  const units = await getXPBySubjectUnits(user._id, 'phy');
  console.log('Units:', units);

  console.log('\n--- 7. Check Exercise XP ---');
  const exercises = await getXPByExercise(user._id, 'phy', '1');
  console.log('Exercises:', exercises);

  console.log('\n--- 8. Check Content XP ---');
  const content = await getXPForContent(user._id, 'phy-unit1-1.5-1.5.1');
  console.log('Content:', content);

  const updatedUser = await User.findById(user._id);
  console.log('\n--- Final User XP ---');
  console.log('XP:', updatedUser.xp, 'Level:', updatedUser.level);

  mongoose.connection.close();
}

runTests().catch(console.error);
