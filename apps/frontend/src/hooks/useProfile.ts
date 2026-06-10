import { Profile, profile, Interest, interests } from '@/data/profile'

export interface UseProfileReturn {
  profile: Profile | null
  interests: Interest[]
  isLoading: boolean
  error: string | null
}

// Profile 是站点静态配置（见 src/data/profile.ts），保留 hook 形状以便未来切换为 API
export const useProfile = (): UseProfileReturn => {
  return { profile, interests, isLoading: false, error: null }
}
