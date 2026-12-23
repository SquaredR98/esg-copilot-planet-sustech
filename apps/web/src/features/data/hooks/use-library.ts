/**
 * What: loads the shared ESG library list.
 * Used by: LibraryCard.
 * Calls: data.api.ts (fetchLibrary).
 *
 * Example (real): [{ fileName: 'BRSR_Annexure_I_Format.pdf', passages: 35 },
 *   { fileName: 'BRSR_Annexure_II_Guidance.pdf', passages: 54 },
 *   { fileName: 'BRSR_Core_Format_2023.pdf', passages: 9 },
 *   { fileName: 'GRI_BRSR_Linkage.pdf', passages: 138 }]
 */
import { useQuery } from '@tanstack/react-query';
import { fetchLibrary } from '../data.api';

export const useLibrary = () =>
  useQuery({ queryKey: ['library'], queryFn: fetchLibrary });
