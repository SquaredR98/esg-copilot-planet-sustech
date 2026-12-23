/**
 * Audit module: the activity log. Other modules use ONLY what is exported
 * here (never the repository directly).
 *   audit.service.ts     recordEvent: write one event
 *   audit.repository.ts  the SQL (insert only)
 */
export { recordEvent, type AuditEvent } from './audit.service.js';
