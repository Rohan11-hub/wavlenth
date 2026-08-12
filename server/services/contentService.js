const CONTENT_ITEMS = [
  {
    contentId: 'phy-unit1-1.5-1.5.1',
    subject: { code: 'phy', name: 'Physics' },
    unit: { code: '1', name: 'Unit 1' },
    exercise: { code: '1.5', name: 'Forces continued' },
    subtopic: { code: '1.5.1', name: 'Effects of forces continued' },
  },
];

const getContentById = (contentId) => CONTENT_ITEMS.find((item) => item.contentId === contentId);

const getSubjects = () => {
  const subjects = new Map();
  CONTENT_ITEMS.forEach((item) => {
    if (!subjects.has(item.subject.code)) {
      subjects.set(item.subject.code, { code: item.subject.code, name: item.subject.name });
    }
  });
  return Array.from(subjects.values());
};

const getUnitsBySubject = (subjectCode) => {
  const units = new Map();
  CONTENT_ITEMS.filter((item) => item.subject.code === subjectCode).forEach((item) => {
    const unitKey = `${item.unit.code}`;
    if (!units.has(unitKey)) {
      units.set(unitKey, { code: item.unit.code, name: item.unit.name });
    }
  });
  return Array.from(units.values());
};

const getExercisesByUnit = (subjectCode, unitCode) => {
  const exercises = new Map();
  CONTENT_ITEMS.filter((item) => item.subject.code === subjectCode && item.unit.code === unitCode).forEach((item) => {
    const exerciseKey = `${item.exercise.code}`;
    if (!exercises.has(exerciseKey)) {
      exercises.set(exerciseKey, { code: item.exercise.code, name: item.exercise.name });
    }
  });
  return Array.from(exercises.values());
};

const buildAcademicContext = (content) => {
  if (!content) return null;
  return {
    contentId: content.contentId,
    subject: content.subject,
    unit: content.unit,
    exercise: content.exercise,
    subtopic: content.subtopic,
  };
};

module.exports = {
  getContentById,
  getSubjects,
  getUnitsBySubject,
  getExercisesByUnit,
  buildAcademicContext,
};
