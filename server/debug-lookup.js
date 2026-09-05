require('dotenv').config();
const mongoose = require('mongoose');
mongoose.connect(process.env.MONGO_URI).then(async () => {
  const Subject = require('./models/Subject');
  const Topic = require('./models/Topic');
  const Exercise = require('./models/Exercise');

  const subDoc = await Subject.findOne({ code: '0620', status: 'published' });
  console.log('Subject:', subDoc ? subDoc._id : 'NOT FOUND');

  const topicDoc = await Topic.findOne({ subjectId: subDoc?._id, topicCode: 'chem-1', status: 'published' });
  console.log('Topic:', topicDoc ? topicDoc._id : 'NOT FOUND');

  const exerciseDoc = await Exercise.findOne({ topicId: topicDoc?._id, exerciseCode: '1.1', status: 'published' });
  console.log('Exercise 1.1:', exerciseDoc ? exerciseDoc._id : 'NOT FOUND');

  const allExercises = await Exercise.find({}).lean();
  console.log('All exercises:', allExercises.map(e => ({ code: e.exerciseCode, topicId: String(e.topicId), status: e.status })));
  
  process.exit(0);
}).catch(e => { console.error(e.message); process.exit(1); });
