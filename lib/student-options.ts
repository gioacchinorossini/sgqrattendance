export const courses = ['BSA', 'BSAIS', 'BSBA-MM', 'BSIT', 'BSTMG', 'BSHM', 'BSPsych',
  'BEEd', 'BSEd', 'BCAEd', 'BPEd', 'TCP', 'BSCE', 'BSCHE', 'BSME', 'BSN', 'BSMT', 'BSP'];
export const years = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Graduate'];

export function studentOption(value: unknown, options: readonly string[]) {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().replace(/\s+/g, ' ').toLowerCase();
  return options.find(option => option.toLowerCase() === normalized);
}
