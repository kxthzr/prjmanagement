// Order here = order of the bubbles on the dashboard.
// Hand-made bubbles live in this folder; generated additions live in ./generated/ (see tools/build_school_bubbles.py).
import calendars_hours from './calendars-hours.js';
import calendars_hours_extra from './generated/calendars-hours.js';
import human_resources from './human-resources.js';
import human_resources_extra from './generated/human-resources.js';
import board_policies from './board-policies.js';
import board_policies_extra from './generated/board-policies.js';
import student_services from './student-services.js';
import student_services_extra from './generated/student-services.js';
import activities_athletics from './activities-athletics.js';
import activities_athletics_extra from './generated/activities-athletics.js';
import technology from './technology.js';
import technology_extra from './generated/technology.js';
import professional_development from './professional-development.js';
import professional_development_extra from './generated/professional-development.js';
import staff_resources from './staff-resources.js';
import staff_resources_extra from './generated/staff-resources.js';
import schools from './generated/schools.js';
import budget_finance from './generated/budget-finance.js';

// Adds generated folders to a hand-made bubble. If "wrap" is set, the hand-made links are tucked into one folder first.
const merge = (orig, x) => ({ ...orig, c: x.wrap ? [{ t: x.wrap, c: orig.c }, ...x.add] : [...orig.c, ...x.add] });

export const BUBBLES = [
  merge(calendars_hours, calendars_hours_extra),
  schools,
  merge(human_resources, human_resources_extra),
  budget_finance,
  merge(board_policies, board_policies_extra),
  merge(student_services, student_services_extra),
  merge(activities_athletics, activities_athletics_extra),
  merge(technology, technology_extra),
  merge(professional_development, professional_development_extra),
  merge(staff_resources, staff_resources_extra),
];
export const BASE = 'https://www.mpsomaha.org';
