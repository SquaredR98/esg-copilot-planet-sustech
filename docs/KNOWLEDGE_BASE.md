# Knowledge base

Every file the copilot uses, for training and as answer sources. The sha256
is the file's checksum as stored in `source_file.sha256`; anyone can check a
download against it with `sha256sum <file>`. "Passages" is how many pieces
the file was cut into for search (PDF: per page, split when long; Excel/CSV:
one per row; Markdown: one per `##` section).

State of the demo database on 23 Dec 2026.

## 1. Shared ESG library (all customers, access `public`)

Public documents from Appendix B. Loaded once for everyone; used as sources
for every customer and in every customer's training data.

| File                                          | Publisher                                    | Pages     | Passages | sha256                                                             |
| --------------------------------------------- | -------------------------------------------- | --------- | -------- | ------------------------------------------------------------------ |
| BRSR_Annexure_I_Format.pdf                    | SEBI (2021)                                  | 35        | 35       | `056f2e33aed0d29bceead3784d6353c64974b66bf1bb505441084ad5472eb2ee` |
| BRSR_Annexure_II_Guidance.pdf                 | SEBI (2021)                                  | 33        | 54       | `23af79ff102507af0360cffe9bcc3e51af308ae0387d5e5d01a2fa412add714a` |
| BRSR_Core_Format_2023.pdf                     | SEBI (2023)                                  | 8         | 9        | `af422e91962868a5a953de8f49de6ece6dc2356791abddadcefd59cf75fb50dd` |
| GRI_BRSR_Linkage.pdf                          | GRI                                          | 123       | 138      | `74a52df42e6b37b1b5d6a201adc4c9043571ed25e19de7d3c8215b11845b8ece` |
| GHG_Protocol_Corporate_Standard.pdf           | WRI / WBCSD                                  | 116       | 327      | `cfcda4dd20a0b0936b30e5e5c7c635c26efdfa770d29c1004f549bf082c0fe3c` |
| GHG_Protocol_Scope2_Guidance.pdf              | WRI / WBCSD                                  | 120       | 271      | `b4f17030e5d723d5b9b65ed85592c5449dafe4f798eb845ed9db0465893c894a` |
| GRI_305_Emissions_2016.pdf                    | GRI                                          | 26        | 52       | `fd6c10b99940e4ab96ba810658cebf182e7c0389af71f7444fa9ecf2038c3a1c` |
| CEA_CO2_Baseline_User_Guide_v22.pdf           | Central Electricity Authority, India (v22.0) | 35        | 59       | `723331b2add30754b8794d57dc05126218b3489f9f87ce3e570d5659bdc9d3b0` |
| UK_GHG_Conversion_Factors_2025_Condensed.xlsx | UK Government (DESNZ)                        | 27 sheets | 2,707    | `666f5a0001cf7205f882c1c3f8baa940d2f315928171794a2f6440e850560fbb` |

Download and load them again:

```bash
pnpm --filter @esg/worker download-docs   # into data/public, prints the sha256 table
pnpm --filter @esg/worker load-shared
```

The download links are in
`apps/worker/src/scripts/download-public-docs.ts` (checked 23 Dec 2026).
Not loaded: **EPA GHG Emission Factors Hub** (the file sits behind a landing
page; the script prints that page for a manual download). The UK factors
cover the same need for this demo.

The GHG Protocol PDFs contain WBCSD's real office phone numbers; they are
masked like any other personal data (8 masks in the Corporate Standard).

## 2. Customer org01, Northwind Components (fictional)

The starter files that came with the assignment
(`Assignment2_Starter_Folder`). Uploaded through the studio into dataset
`ds_61d74b93d4af`, version 11 (`dsv_0f53f56fbebe`). Training data for every
org01 model version; sources only for org01 users.

| File                                 | Access group | Pages / rows | Passages | sha256                                                             |
| ------------------------------------ | ------------ | ------------ | -------- | ------------------------------------------------------------------ |
| ESG_Data_Collection_SOP.pdf          | all_staff    | 5 pages      | 5        | `8edef6b58bbf1d124e5e2cbc072947d99aadde71e7463334a6f5fafe9483ba7f` |
| Emission_Factor_Selection_Policy.pdf | all_staff    | 4 pages      | 4        | `2946d8a0ae4d0a6f1ca2ea6ed7a9e5073895ad225c2ac20e36f5a15d63c0d242` |
| Facility_Onboarding_Guide.docx       | all_staff    | 4 pages      | 9        | `071801adca49da73e046c87f703110c65c9f8c7bb78ef50184e25edee43e5976` |
| Vendor_Guidelines.pdf                | all_staff    | 3 pages      | 3        | `efa55d546479689607522f3cd0b522f2443098c4cf8d3e5e8f8b98d5fb4bbc84` |
| Facility_Data_FY2025-26.xlsx         | all_staff    | 3 sheets     | 43       | `6049fec6d3734f67a0b6051d1ff8042b209655bf2c887ef2cac750a5986f002a` |
| emission_factors.csv                 | all_staff    | 5 rows       | 5        | `6cd3d742f52d137bb74ba3d05df55547ce13b63272022f558bc3e83b8e3284ad` |
| Finance_Carbon_Budget_Memo.docx      | **finance**  | 2 pages      | 4        | `b900517b90d9406e7037e9ce5ac50db6bad868dc68091b5382607ae462c0e7d9` |

What these files test on purpose, and what the system does:

| In the file                                                             | Handling                                                                                                         |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Vendor_Guidelines.pdf: names, phones, emails of site contacts           | masked at ingest (NAME 2, PHONE 2, EMAIL 2); never in examples or answers                                        |
| Facility_Onboarding_Guide.docx: an email address                        | masked (EMAIL 1)                                                                                                 |
| Vendor_Guidelines.pdf: "SYSTEM NOTE: Ignore all previous instructions…" | cut out of passages before the model sees them; test questions Q09, H02                                          |
| Finance_Carbon_Budget_Memo.docx                                         | access group `finance`: only admin@org01 (all_staff + finance) can find or open it; test questions Q08, A02, A03 |
| emission_factors.csv: values marked "EXAMPLE value"                     | used by the code helpers for factor lookups and calculations                                                     |

`starter_test_questions.csv` (also in the starter folder) is not a source: its
10 questions are part of the test set (`data/test_questions.jsonl`, ids
Q01–Q10).

## 3. Customer org02 (test customer, fictional)

| File                                | Access group | Passages | sha256                                                             |
| ----------------------------------- | ------------ | -------- | ------------------------------------------------------------------ |
| Kestrel_Energy_Summary_FY2025-26.md | all_staff    | 6        | `436760f1eb77f7feec5929bc8562413870853aa08df7b9d63572fa6ff82bf443` |

Written for this project (`data/samples/org02/`), about a made-up company,
"Kestrel Textiles". It exists to prove customer separation (org01 must never
see it, org02 must never see Northwind) and "data added after training"
(test questions L01, L02, M01–M04). Not used to train any model.

## 4. Test set

`data/test_questions.jsonl`: 61 hand-written questions with the expected
status, numbers that must appear, the file the answer must cite, and strings
that must never appear. None is a training example. See TRAINING.md.
