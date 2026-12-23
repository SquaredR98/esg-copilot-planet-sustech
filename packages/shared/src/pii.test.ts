import { describe, expect, it } from 'vitest';
import { maskPii } from './pii.js';

describe('pii masking', () => {
  it('masks email and phone', () => {
    const r = maskPii(
      'Contact Ramesh at ramesh.k@vendor.com or +91 98765 43210.',
    );
    expect(r.text).not.toContain('ramesh.k@vendor.com');
    expect(r.text).not.toContain('98765');
    expect(r.counts).toEqual({ EMAIL: 1, PHONE: 1 });
  });
  it('leaves years and amounts alone', () => {
    const r = maskPii('In FY2025-26 we used 120,000 kWh; factor 0.71 (2025).');
    expect(r.text).toContain('120,000');
    expect(r.counts).toEqual({});
  });
  // real false positive from GRI_BRSR_Linkage.pdf page 17
  it('leaves GRI disclosure codes alone', () => {
    const s =
      'GRI 413: Local Communities 2016 413-1-a-viii; ' +
      'GRI 2: General Disclosures 2021 Disclosure 2-25-b';
    expect(maskPii(s)).toEqual({ text: s, counts: {} });
  });
  it('leaves other number runs alone', () => {
    const s =
      'Reporting years 2024 2025 1200 45; ' +
      'disclosures 305-1, 305-2; total 1,98,76,543 kWh.';
    expect(maskPii(s)).toEqual({ text: s, counts: {} });
  });
  // real case from GRI_BRSR_Linkage.pdf page 123
  it('masks an international number', () => {
    const r = maskPii('Telephone: +31(0) 20 531 00 00 Email: info@example.org');
    expect(r.text).toBe('Telephone: [PHONE] Email: [EMAIL]');
    expect(r.counts).toEqual({ PHONE: 1, EMAIL: 1 });
  });
  it('masks a labelled number without +, keeping the label', () => {
    expect(maskPii('Ph: 022 2659 8100').text).toBe('Ph: [PHONE]');
    expect(maskPii('Mobile No. - 98765 43210').text).toBe(
      'Mobile No. - [PHONE]',
    );
  });
  it('masks a bare 10-digit Indian mobile', () => {
    expect(maskPii('Call 9876543210 or 98765-43210 today').text).toBe(
      'Call [PHONE] or [PHONE] today',
    );
  });
  // real text, Vendor_Guidelines.pdf page 3 (starter folder)
  const VENDOR_P3 =
    'Chennai Plant   Karthik Raman, Facility\nManager\n' +
    '+91 90000 12345   karthik.raman@northwind.example\n' +
    'Pune Plant   Meera Kulkarni, Facility\nManager\n' +
    '+91 90000 67890   meera.kulkarni@northwind.example';
  it('masks names from emails and "Name, Job title"', () => {
    const r = maskPii(VENDOR_P3);
    expect(r.text).not.toMatch(/Karthik|Raman|Meera|Kulkarni/i);
    expect(r.text).toContain('Chennai Plant   [NAME], Facility');
    expect(r.counts).toEqual({ NAME: 2, PHONE: 2, EMAIL: 2 });
  });
  it('masks a known name on a page without its email', () => {
    const r = maskPii('Visits are hosted by Meera Kulkarni.', [
      'Meera Kulkarni',
    ]);
    expect(r.text).toBe('Visits are hosted by [NAME].');
  });
  it('leaves place and document names alone', () => {
    const s = 'Pune Plant, Chennai Plant and the Data Owner, Site Reviewer.';
    expect(maskPii(s)).toEqual({ text: s, counts: {} });
  });
});
