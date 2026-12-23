/**
 * What: the known starting data of the test database (esg_test). Tests
 *   refer to these ids instead of ids of the real demo data.
 * Inserted by: test/seed-test-db.ts, before every run, into an empty
 *   database, so every run starts from exactly this.
 *
 *   org01 (Northwind Components): admin + analyst, one dataset with version 1:
 *     one file (energy-note.md, one passage) and 26 examples:
 *     22 qa (EXAMPLE_APPROVED is one; 2 are in the test split),
 *     2 not_found, 2 refuse  -> 24 usable for training
 *   org02 (Org Two): one admin, no data
 *   shared: the 'base' model and one library file
 */
export const PASSWORD = 'test-password-123'; // test database only

export const USERS = {
  org01Admin: {
    id: 'u_t_org01_admin',
    email: 'admin@org01.test',
    customerId: 'org01',
    role: 'admin',
    accessGroups: ['all_staff', 'finance'],
  },
  org01Analyst: {
    id: 'u_t_org01_analyst',
    email: 'analyst@org01.test',
    customerId: 'org01',
    role: 'analyst',
    accessGroups: ['all_staff'],
  },
  org02Admin: {
    id: 'u_t_org02_admin',
    email: 'admin@org02.test',
    customerId: 'org02',
    role: 'admin',
    accessGroups: ['all_staff'],
  },
} as const;

export const ORG01_DATASET = 'ds_t_org01';
export const ORG01_VERSION = 'dsv_t_org01_v1';
export const ORG01_FILE = 'f_t_org01_note';
export const ORG01_PASSAGE = 'p_t_org01_1';
export const LIBRARY_FILE = 'f_t_library';
export const EXAMPLE_APPROVED = 'ex_t_qa01';

export const NOTE_TEXT =
  'Plant A used 41,500 litres of diesel in FY2025-26. ' +
  'Total electricity consumed across both plants was 12,480 MWh.';
export const NOTE_QUOTE = 'Plant A used 41,500 litres of diesel in FY2025-26';

export const EXAMPLE_COUNTS = { qa: 22, not_found: 2, refuse: 2 };
export const QA_IN_TEST_SPLIT = 2;
export const TOTAL_EXAMPLES = 26;
export const TRAINABLE_EXAMPLES = TOTAL_EXAMPLES - QA_IN_TEST_SPLIT; // 24

// Finance-only (access group 'finance'), see seed-finance.ts.
export const FINANCE_FILE = 'f_t_org01_finance';
export const FINANCE_PASSAGE = 'p_t_org01_finance';
export const FINANCE_TEXT = 'The FY2026-27 carbon budget is 9,100 tCO2e.';

// A version only the pair-upload tests write to (see seed-pairs.ts).
export const PAIRS_VERSION = 'dsv_t_org01_pairs';
