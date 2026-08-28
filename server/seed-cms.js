require('dotenv').config();
const connectDB = require('./config/database');
const Subject = require('./models/Subject');
const Topic = require('./models/Topic');
const Exercise = require('./models/Exercise');

async function seed() {
  await connectDB();

  let subject = await Subject.findOne({ code: 'chemistry' });
  if (!subject) {
    subject = await Subject.create({ name: 'Chemistry', code: 'chemistry', color: '#E11D74', icon: '🧪', status: 'published', order: 1 });
  }

  let topic = await Topic.findOne({ subjectId: subject._id, topicCode: 'states-of-matter' });
  if (!topic) {
    topic = await Topic.create({ subjectId: subject._id, topicCode: 'states-of-matter', title: 'States of Matter', status: 'published', order: 1 });
  }

  let exercise = await Exercise.findOne({ topicId: topic._id, exerciseCode: '1.1' });
  if (!exercise) {
    exercise = await Exercise.create({ subjectId: subject._id, topicId: topic._id, exerciseCode: '1.1', title: 'Solids, Liquids and Gases', status: 'published', order: 1 });
  }

  console.log('CMS seed complete (Subject → Topic → Exercise structure).');
  process.exit(0);
}

seed().catch((err) => { console.error(err); process.exit(1); });
