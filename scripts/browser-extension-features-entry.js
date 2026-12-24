// Desktop feature logic reused by the browser extension: the clean-up reminder's timing rule and wording, the
// "Update coming soon" view model, stage rules and wording, the quick entry wording, and the greyed-out control
// explainer. Everything is bundled into one local module so the extension pages load no remote code.
export { createCleanMessReminder, ACTIONS as CLEAN_MESS_ACTIONS, INTERVAL_OPTIONS, MIN_INTERVAL_HOURS, STORAGE_KEY as CLEAN_MESS_STORAGE_KEY } from '../src/renderer/features/clean-mess-reminder/reminder.js';
export { CLEAN_MESS_COPY, REMINDER_TITLE, REMINDER_REASON } from '../src/renderer/features/clean-mess-reminder/copy.js';
export { createComingModel, formatClock24 } from '../src/renderer/features/update-coming-soon/model.js';
export { COMING_COPY } from '../src/renderer/features/update-coming-soon/copy.js';
export { BUILD_WORKFLOW_NAME, HEX40, commitSubject, stagesFromJobs, workflowRuns, buildEstimate } from '../src/shared/update/build-stages.js';
export { QUICK_ADD_COPY } from '../src/renderer/features/settings-quick-add/copy.js';
export { createReasonRegistry, installDisabledExplainer, isGreyedOut } from '../src/renderer/features/shell/disabled-explainer.js';
import { SHELL_COPY } from '../src/renderer/features/shell/copy.js';

/** The explainer card's own wording, taken from the desktop shell so both say exactly the same thing. */
export const EXPLAINER_COPY = Object.freeze(Object.fromEntries(['Why {name} is greyed out', 'this control', '1 thing blocks it right now', '{count} things block it right now',
  'No reason is recorded for this control yet.', 'Each step ticks off as you do it. This card closes by itself when the control turns on. Press Esc to close it now.']
  .map(key => [key, SHELL_COPY[key] || key])));
