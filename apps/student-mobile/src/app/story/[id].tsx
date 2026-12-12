import { useLocalSearchParams } from 'expo-router';
import { StoryPlayer } from '../../features/stories/StoryPlayer';

/** Đọc một truyện tương tác; id='daily' là truyện hôm nay (B12). */
export default function StoryScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  return <StoryPlayer storyId={String(params.id ?? '')} />;
}
