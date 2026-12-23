/**
 * What: loads the list of model versions this org can see.
 * Used by: ModelsCard.
 * Calls: models.api.ts (fetchModels).
 */
import { useQuery } from '@tanstack/react-query';
import { fetchModels } from '../models.api';

export const useModels = () =>
  useQuery({ queryKey: ['models'], queryFn: fetchModels });
