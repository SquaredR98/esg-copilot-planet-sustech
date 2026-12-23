/**
 * Admin module: the Admin overview (usage) and the activity log.
 * Other code uses ONLY these exports.
 *
 * Where to look:
 *   admin.routes.ts                 the URLs (all admin only)
 *   admin.controller.ts             HTTP in/out
 *   overview.service.ts             the overview reply, in one place
 *   activity.service.ts             a page of the log + next page id
 *   answers.service.ts              a page of chat answers with traces
 *   usage.repository.ts             SQL: answers per day/status, speed,
 *                                   feedback (read only)
 *   models-summary.repository.ts    SQL: training jobs, live model
 *   activity.repository.ts          SQL: audit_log page
 *   answers.repository.ts           SQL: answers + question + user
 * Who WRITES the activity log: modules/audit (recordEvent), called by
 * each module's service.
 */
export { adminRouter } from './admin.routes.js';
