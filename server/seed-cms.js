const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const connectDB = require('./config/database');

const Subject = require('./models/Subject');
const Unit = require('./models/Unit');
const Topic = require('./models/Topic');

async function seedCMS() {
  try {
    await connectDB();
    
    // 1. Create Subject
    let subject = await Subject.findOne({ code: 'chemistry' });
    if (!subject) {
      subject = await Subject.create({
        name: 'Chemistry Extended',
        code: 'chemistry',
        description: 'Atoms, reactions and the periodic table.',
        color: '#00674F',
        status: 'published'
      });
    }

    // 2. Create Unit
    let unit = await Unit.findOne({ subjectId: subject._id, unitNumber: 1 });
    if (!unit) {
      unit = await Unit.create({
        subjectId: subject._id,
        unitNumber: 1,
        title: 'States of matter',
        status: 'published'
      });
    }

    // 3. Create Topic
    let topic = await Topic.findOne({ unitId: unit._id, topicCode: 'chem-1-1-1' });
    if (!topic) {
      topic = await Topic.create({
        unitId: unit._id,
        topicCode: 'chem-1-1-1',
        title: 'Solids, liquids and gases',
        status: 'published'
      });
    }

    console.log('Successfully seeded CMS hierarchy for Chemistry -> Unit 1 -> chem-1-1-1');
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

seedCMS();
