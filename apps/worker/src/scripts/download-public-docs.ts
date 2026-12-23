/**
 * Download the public ESG documents (assignment Appendix B) into data/public
 * and print sha256 checksums for KNOWLEDGE_BASE.md. Some publishers put the
 * file behind a landing page — those are listed for manual download; re-run
 * afterwards to hash them.
 *
 *   pnpm --filter @esg/worker download-docs
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const OUT = path.resolve(import.meta.dirname, '../../../../data/public');

const DIRECT: Record<string, string> = {
  'BRSR_Annexure_I_Format.pdf':
    'https://www.sebi.gov.in/sebi_data/commondocs/may-2021/Business%20responsibility%20and%20sustainability%20reporting%20by%20listed%20entitiesAnnexure1_p.PDF',
  'BRSR_Annexure_II_Guidance.pdf':
    'https://www.sebi.gov.in/sebi_data/commondocs/may-2021/Business%20responsibility%20and%20sustainability%20reporting%20by%20listed%20entitiesAnnexure2_p.PDF',
  'BRSR_Core_Format_2023.pdf':
    'https://www.sebi.gov.in/sebi_data/commondocs/jul-2023/Annexure_I-Format-of-BRSR-Core_p.pdf',
  'GRI_BRSR_Linkage.pdf':
    'https://globalreporting.org/media/ioqnxtmx/sebi_brsb_gri_linkage_doc.pdf',
  // links below checked on 23 Dec 2026 (each returned a real PDF / xlsx)
  'GHG_Protocol_Corporate_Standard.pdf':
    'https://ghgprotocol.org/sites/default/files/standards/ghg-protocol-revised.pdf',
  'GHG_Protocol_Scope2_Guidance.pdf':
    'https://ghgprotocol.org/sites/default/files/2023-03/Scope%202%20Guidance.pdf',
  'GRI_305_Emissions_2016.pdf': 'https://globalreporting.org/pdf.ashx?id=12510',
  // CEA's own page lists this as "User Guide – Version 22.0" (Aug 2026)
  'CEA_CO2_Baseline_User_Guide_v22.pdf':
    'https://cea.nic.in/api/cdm-report-version/view-pdf/en/82',
  'UK_GHG_Conversion_Factors_2025_Condensed.xlsx':
    'https://assets.publishing.service.gov.uk/media/6846a4e6d25e6f6afd4c0180/ghg-conversion-factors-2025-condensed-set.xlsx',
};

const MANUAL: Record<string, string> = {
  'EPA_Emission_Factors_Hub.xlsx':
    'https://www.epa.gov/climateleadership/ghg-emission-factors-hub',
};

await mkdir(OUT, { recursive: true });
for (const [name, url] of Object.entries(DIRECT)) {
  const dest = path.join(OUT, name);
  if (existsSync(dest)) continue;
  console.log(`downloading ${name} ...`);
  const res = await fetch(url, {
    headers: { 'User-Agent': 'esg-copilot-kb-builder' },
  });
  if (!res.ok) {
    console.error(`  failed: ${res.status}`);
    continue;
  }
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
}

console.log('\nDownload these manually into data/public/:');
for (const [name, url] of Object.entries(MANUAL))
  console.log(`  ${name.padEnd(40)} ${url}`);

console.log('\n| File | sha256 | size |\n|---|---|---|');
for (const name of (await readdir(OUT)).sort()) {
  if (name === '.gitkeep') continue;
  const full = path.join(OUT, name);
  const sha = createHash('sha256')
    .update(await readFile(full))
    .digest('hex');
  const kb = Math.round((await stat(full)).size / 1024);
  console.log(`| ${name} | \`${sha.slice(0, 16)}\` | ${kb} KB |`);
}
