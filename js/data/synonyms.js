// Search synonyms. Each row is a group of words that mean roughly the same thing to staff.
// Searching ANY word in a group also finds links tagged with ANY other word in the group.
// Add rows freely: this is the easiest way to make search smarter without touching code.
export const SYNONYM_GROUPS = [
  ['pet', 'pets', 'animal', 'animals', 'cat', 'cats', 'dog', 'dogs', 'puppy', 'kitten', 'service animal'],
  ['cheer', 'cheerleading', 'cheerleader', 'pom', 'dance', 'spirit'],
  ['sports', 'athletics', 'athletic', 'game', 'games', 'team', 'coach', 'coaching'],
  ['pay', 'payment', 'payments', 'paid', 'payroll', 'salary', 'wages', 'paycheck', 'compensation', 'stipend', 'direct deposit', 'w-2', 'income', 'reimbursement', 'reimburse', 'mileage'],
  ['fee', 'fees', 'cost', 'costs', 'tuition', 'invoice', 'bill', 'billing', 'price', 'charge'],
  ['sick', 'leave', 'fmla', 'time off', 'vacation', 'absence', 'pto', 'personal day'],
  ['job', 'jobs', 'career', 'careers', 'hiring', 'openings', 'positions', 'apply'],
  ['computer', 'laptop', 'chromebook', 'device', 'ipad', 'tech', 'technology'],
  ['password', 'login', 'sign in', 'locked out', 'reset'],
  ['bus', 'transportation', 'route', 'field trip'],
  ['lunch', 'breakfast', 'meal', 'meals', 'food', 'cafeteria', 'menu'],
  ['calendar', 'schedule', 'dates', 'holiday', 'holidays', 'no school', 'break'],
  ['snow', 'weather', 'storm', 'closing', 'cancel', 'delay'],
  ['form', 'forms', 'paperwork', 'document', 'documents', 'request'],
  ['health', 'nurse', 'medication', 'immunization', 'illness', 'vaccine'],
  ['safety', 'safe', 'emergency', 'drill', 'security', 'report'],
  ['special education', 'sped', 'iep', 'disability', 'disabilities'],
  ['ell', 'esl', 'translation', 'translate', 'interpreter', 'spanish', 'language'],
  ['training', 'pd', 'workshop', 'course', 'class', 'learning', 'professional development'],
  ['grades', 'gradebook', 'synergy', 'parentvue', 'studentvue', 'attendance'],
  ['board', 'policy', 'policies', 'minutes', 'agenda', 'meeting'],
  ['enroll', 'enrollment', 'register', 'registration', 'transfer'],
];
