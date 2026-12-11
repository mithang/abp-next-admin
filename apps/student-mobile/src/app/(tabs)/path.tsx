import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { Heading } from '@/components/ui/heading';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, ProgressBar, QueryState } from '../../components/game-ui';
import { getLearningPath } from '../../features/learning/api';
import { asArray, asRecord, idOf, pickBool, pickNum, titleOf, type AnyRecord } from '../../lib/normalize';

const STAGE_ICONS = ['🌱', '🌿', '🌳', '🏔️'];

/** Lộ trình bản đồ học: học đoạn → unit → chương (nút tròn so le như bản đồ). */
export default function PathScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const query = useQuery({ queryKey: ['ec', 'path'], queryFn: getLearningPath });
  const stages = asArray(query.data, 'stages', 'courseStages');
  // Backend có thể trả phẳng units/chapters: bọc thành 1 học đoạn.
  const normalized: AnyRecord[] = stages.length
    ? stages
    : asArray(query.data, 'units').length
      ? [{ name: t('path.stage'), units: asArray(query.data, 'units') }]
      : [];

  return (
    <GameScreen title={`🗺️ ${t('path.title')}`} testID="path-screen">
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!normalized.length}
        onRetry={() => void query.refetch()}
      >
        <VStack space="lg">
          {normalized.map((stage, si) => (
            <VStack key={idOf(stage) || si} space="md">
              <GameCard accent="#8B5CF6">
                <Heading size="md">
                  {STAGE_ICONS[si % STAGE_ICONS.length]} {titleOf(stage, `${t('path.stage')} ${si + 1}`)}
                </Heading>
                {pickNum(stage, ['progressPercent', 'progress']) > 0 ? (
                  <ProgressBar percent={pickNum(stage, ['progressPercent', 'progress'])} />
                ) : null}
              </GameCard>
              {asArray(stage, 'units').map((unit, ui) => (
                <VStack key={idOf(unit) || ui} space="sm">
                  <Text className="text-base font-bold">
                    📦 {titleOf(unit, `${t('path.unit')} ${ui + 1}`)}
                  </Text>
                  {asArray(unit, 'chapters', 'lessons').map((chapter, ci) => {
                    const locked = pickBool(chapter, ['isLocked', 'locked']);
                    const done = pickBool(chapter, ['isCompleted', 'completed']);
                    const stars = pickNum(chapter, ['stars', 'earnedStars', 'starCount']);
                    return (
                      <View
                        key={idOf(chapter) || ci}
                        style={{ marginLeft: (ci % 3) * 36, marginRight: ((ci + 1) % 3) * 12 }}
                      >
                        <GameCard
                          accent={done ? '#22C55E' : locked ? undefined : '#F59E0B'}
                          onPress={
                            locked
                              ? undefined
                              : () =>
                                  router.push({
                                    pathname: '/chapter/[id]',
                                    params: { id: idOf(chapter), title: titleOf(chapter) },
                                  } as never)
                          }
                        >
                          <View className="flex-row items-center gap-3">
                            <Text className="text-3xl">{locked ? '🔒' : done ? '✅' : '⭐'}</Text>
                            <View className="flex-1">
                              <Text className="text-base font-bold">
                                {titleOf(chapter, `${t('path.chapter')} ${ci + 1}`)}
                              </Text>
                              <Text className="text-sm text-muted-foreground">
                                {locked ? t('path.locked') : done ? t('path.completed') : t('common.start')}
                                {stars ? ` • ${'⭐'.repeat(Math.min(3, stars))}` : ''}
                              </Text>
                            </View>
                          </View>
                        </GameCard>
                      </View>
                    );
                  })}
                  {/* Unit không có chapters lồng: chính unit là nút học */}
                  {!asArray(unit, 'chapters', 'lessons').length && idOf(unit) ? (
                    <GameCard
                      onPress={() =>
                        router.push({
                          pathname: '/chapter/[id]',
                          params: { id: idOf(unit), title: titleOf(unit) },
                        } as never)
                      }
                    >
                      <Text className="font-bold">⭐ {t('common.start')}</Text>
                    </GameCard>
                  ) : null}
                </VStack>
              ))}
              {/* Stage trả chapters trực tiếp */}
              {!asArray(stage, 'units').length
                ? asArray(stage, 'chapters').map((chapter, ci) => (
                    <GameCard
                      key={idOf(chapter) || ci}
                      onPress={() =>
                        router.push({
                          pathname: '/chapter/[id]',
                          params: { id: idOf(chapter), title: titleOf(chapter) },
                        } as never)
                      }
                    >
                      <Text className="font-bold">⭐ {titleOf(chapter, `${t('path.chapter')} ${ci + 1}`)}</Text>
                    </GameCard>
                  ))
                : null}
            </VStack>
          ))}
        </VStack>
      </QueryState>
      {/* giữ asRecord được dùng khi backend trả object đơn */}
      <Text className="hidden">{Object.keys(asRecord(query.data)).length ? '' : ''}</Text>
    </GameScreen>
  );
}
