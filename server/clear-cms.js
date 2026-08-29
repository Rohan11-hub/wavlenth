require('dotenv').config();
const mongoose = require('mongoose');

const Subject = require('./models/Subject');
const Topic = require('./models/Topic');
const Exercise = require('./models/Exercise');
const SyllabusObjective = require('./models/SyllabusObjective');
const SyllabusNote = require('./models/SyllabusNote');
const SyllabusVideo = require('./models/SyllabusVideo');
const SyllabusFlashcard = require('./models/SyllabusFlashcard');
const SyllabusExercise = require('./models/SyllabusExercise');

async function clearDB() {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('Connected to DB');

    await Subject.deleteMany({});
    await Topic.deleteMany({});
    await Exercise.deleteMany({});
    await SyllabusObjective.deleteMany({});
    await SyllabusNote.deleteMany({});
    await SyllabusVideo.deleteMany({});
    await SyllabusFlashcard.deleteMany({});
    await SyllabusExercise.deleteMany({});

    console.log('Successfully deleted all CMS content.');
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

clearDB();
