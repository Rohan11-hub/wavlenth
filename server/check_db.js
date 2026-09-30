const mongoose = require('mongoose');
require('dotenv').config();

const { getExerciseContent } = require('./controllers/syllabusController');

async function test() {
  await mongoose.connect(process.env.MONGO_URI);
  
  const req = {
    params: { subject: '0620', topic: 'chem-1', exercise: '1.1' },
    user: { completedObjectives: [], completedContent: [] }
  };

  const res = {
    status: (code) => {
      console.log('Status code:', code);
      return {
        json: (data) => console.log('Response JSON:', data)
      };
    }
  };

  const next = (err) => {
    console.log('Next called with error:', err);
  };

  await getExerciseContent(req, res, next);
  
  process.exit(0);
}
test();
