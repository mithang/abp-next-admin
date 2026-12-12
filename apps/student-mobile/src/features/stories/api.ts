import { apiPath, apiRequest } from '../../lib/api-client';
import { ecPath } from '../../lib/config';
import type { StoryStage } from './stories';

export const STORIES_QUERY_KEY = ['ec', 'stories'] as const;
export const DAILY_STORY_QUERY_KEY = ['ec', 'stories', 'daily'] as const;
export const storyQueryKey = (id: string) => ['ec', 'stories', id] as const;

/** GET stories?stage=&skipCount=&maxResultCount= -> { totalCount, items } (B12). */
export const getStories = (stage: StoryStage | null, skipCount = 0, maxResultCount = 20) =>
  apiRequest<unknown>(ecPath('stories'), {
    params: { stage: stage ?? undefined, skipCount, maxResultCount },
  });

/** GET stories/daily -> truyện của hôm nay (detail đầy đủ). */
export const getDailyStory = () => apiRequest<unknown>(ecPath('stories/daily'));

/** GET stories/{id} -> detail + script/vocabulary/questions. */
export const getStory = (id: string) => apiRequest<unknown>(apiPath(ecPath('stories'), id));

/** POST stories/{id}/complete { answers } -> điểm + XP/linh thạch thưởng. */
export const completeStory = (id: string, answers: number[]) =>
  apiRequest<unknown>(apiPath(ecPath('stories'), id, 'complete'), {
    method: 'POST',
    body: { answers },
  });
