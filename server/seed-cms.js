// seed-cms.js — minimal CMS seed for Subject → Topic structure
require('dotenv').config();
const connectDB = require('./config/database');
const Subject = require('./models/Subject');
const Topic = require('./models/Topic');

async function seed() {
  await connectDB();

  let subject = await Subject.findOne({ code: 'chemistry' });
  if (!subject) {
    subject = await Subject.create({
      name: 'Chemistry',
      code: 'chemistry',
      description: 'Cambridge IGCSE Chemistry',
      color: '#E11D74',
      icon: '🧪',
      status: 'published',
      order: 1,
    });
    console.log('Created subject: Chemistry');
  }

  let topic = await Topic.findOne({ subjectId: subject._id, topicCode: 'states-of-matter' });
  if (!topic) {
    topic = await Topic.create({
      subjectId: subject._id,
      topicCode: 'states-of-matter',
      title: 'States of Matter',
      description: 'Particle theory and changes of state',
      status: 'published',
      order: 1,
    });
    console.log('Created topic: States of Matter');
  }

  console.log('CMS seed complete.');
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
