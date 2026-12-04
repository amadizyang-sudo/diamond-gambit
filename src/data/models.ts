import { SabermetricModel } from '../types/game';
import sabermetricModelsData from './sabermetric_models.json';

/**
 * 數據分析模型（小丑牌）列表（唯一資料來源：src/data/sabermetric_models.json）
 */
export const SABERMETRIC_MODELS: SabermetricModel[] =
  sabermetricModelsData as SabermetricModel[];

export const MODEL_MAP: Record<string, SabermetricModel> = Object.fromEntries(
  SABERMETRIC_MODELS.map((m) => [m.id, m])
);
