const programs = {
  CABECS: {
    BSA: 'Accountancy', BSAIS: 'Accounting Information System', 'BSBA-MM': 'Business Administration – Marketing Management',
    BSIT: 'Information Technology', BSTM: 'Tourism Management', BSHM: 'Hospitality Management',
  },
  CLASE: {
    BSChem: 'Chemistry', 'AB PolSci': 'Political Science', 'BS Math': 'Mathematics', 'BS Psych': 'Psychology',
    BEEd: 'Elementary Education', BSEd: 'Secondary Education', 'BSEd-English': 'Secondary Education – English',
    'BSEd-Mathematics': 'Secondary Education – Mathematics', 'BSEd-Filipino': 'Secondary Education – Filipino',
    BCAEd: 'Culture and Arts Education', BPEd: 'Physical Education', TCP: 'Teacher Certificate Program',
  },
  CHAP: { BSM: 'Midwifery', BSN: 'Nursing', BSMT: 'Medical Technology', BSPharm: 'Pharmacy' },
  COE: { BSCE: 'Civil Engineering', BSCHE: 'Chemical Engineering', BSME: 'Mechanical Engineering' },
};

export const departments = ['BED', ...Object.keys(programs)];
export const years = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
export const empires = [
  'Martha Rogers',
  'Dorothy Johnson',
  'Madeleine Leinenger',
  'Jean Watson',
] as const;

const catalog = Object.entries(programs).flatMap(([department, entries]) =>
  Object.entries(entries).map(([code, title]) => ({ code, title, department })));

export const courseOptions = catalog.map(({ code, title }) => ({ value: code, text: `${code} — ${title}` }));
export const courses = catalog.map(({ code }) => code);

function courseKey(value: string) {
  return value.toLowerCase().replace(/[\s\-–—]+/g, '');
}

const courseCodes = new Map(courses.map(course => [courseKey(course), course]));
courseCodes.set('bstmg', 'BSTM');
courseCodes.set('bsp', 'BSPharm');
courseCodes.set('bsedmath', 'BSEd-Mathematics');
const programDepartments = new Map(catalog.map(({ code, department }) => [code, department]));

export function normalizeCourse(value: unknown) {
  return typeof value === 'string' ? courseCodes.get(courseKey(value)) : undefined;
}

export function matchesCourse(target: unknown, value: unknown) {
  if (typeof target !== 'string' || typeof value !== 'string') return false;
  const expected = normalizeCourse(target) ?? target.trim();
  const actual = normalizeCourse(value) ?? value.trim();
  return expected.toLowerCase() === actual.toLowerCase() || (expected === 'BSEd' && actual.startsWith('BSEd-'));
}

export function departmentForCourse(value: unknown) {
  const course = normalizeCourse(value);
  return course ? programDepartments.get(course) : undefined;
}

export function normalizeDepartment(value: unknown) {
  if (typeof value !== 'string') return undefined;
  const department = value.trim();
  if (department.toUpperCase() === 'CASE') return 'CLASE';
  return studentOption(department, departments) ?? (department || undefined);
}

export function studentOption(value: unknown, options: readonly string[]) {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().replace(/\s+/g, ' ').toLowerCase();
  return options.find(option => option.toLowerCase() === normalized);
}
