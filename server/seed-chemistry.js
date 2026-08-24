/**
 * seed-chemistry.js
 * Seeds the full CIE IGCSE Chemistry structure from chemistry.json into MongoDB.
 * Idempotent: safe to run multiple times - skips already-existing records.
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const connectDB = require('./config/database');
const Subject = require('./models/Subject');
const Unit = require('./models/Unit');
const Topic = require('./models/Topic');

const chemData = require(path.join(__dirname, '..', 'client', 'data', 'chemistry.json'));

async function seed() {
  try {
    await connectDB();

    // 1. Upsert Subject
    let subject = await Subject.findOne({ code: 'chemistry' });
    if (!subject) {
      subject = await Subject.create({
        name: 'Chemistry Extended',
        code: 'chemistry',
        description: chemData.description,
        color: '#00674F',
        icon: '🧪',
        status: 'published',
        order: 1,
      });
      console.log(`✅ Created subject: ${subject.name}`);
    } else {
      console.log(`⏩ Subject already exists: ${subject.name}`);
    }

    let unitsCreated = 0;
    let topicsCreated = 0;

    for (const [unitIdx, unitData] of chemData.units.entries()) {
      // 2. Upsert Unit
      let unit = await Unit.findOne({ subjectId: subject._id, unitNumber: parseInt(unitData.code) });
      if (!unit) {
        unit = await Unit.create({
          subjectId: subject._id,
          unitNumber: parseInt(unitData.code),
          title: unitData.title,
          description: '',
          order: unitIdx + 1,
          status: 'published',
        });
        unitsCreated++;
        console.log(`  ✅ Created unit ${unitData.code}: ${unitData.title}`);
      } else {
        console.log(`  ⏩ Unit already exists: ${unitData.code} ${unitData.title}`);
      }

      // 3. Upsert Topics (exercises in the JSON = topics)
      for (const [exIdx, exercise] of (unitData.exercises || []).entries()) {
        // Each exercise has subtopics — we create both the exercise (as a topic)
        // and its subtopics as separate topics if desired. 
        // Here we create one topic per exercise (e.g. 1.1 Solids, Liquids and Gases)
        let topic = await Topic.findOne({ unitId: unit._id, topicCode: exercise.id });
        if (!topic) {
          topic = await Topic.create({
            unitId: unit._id,
            topicCode: exercise.id,
            title: exercise.title,
            description: `Topic ${exercise.code}: ${exercise.title}`,
            order: exIdx + 1,
            status: 'published',
          });
          topicsCreated++;
          console.log(`    ✅ Created topic ${exercise.code}: ${exercise.title}`);
        } else {
          console.log(`    ⏩ Topic already exists: ${exercise.code} ${exercise.title}`);
        }
      }
    }

    console.log('\n🎉 Seeding complete!');
    console.log(`   Units created: ${unitsCreated}`);
    console.log(`   Topics created: ${topicsCreated}`);
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  }
}

seed();
