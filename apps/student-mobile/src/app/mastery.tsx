import { View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  MenuRow,
  ProgressBar,
  ProgressRing,
  QueryState,
  Screen,
  SectionHeader,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Mascot } from '../components/design/Mascot';
import { getLearningHistory } from '../features/home/api';
import { getWeakness } from '../features/learning/api';
import { questionKind } from '../features/learning/answers';
import { asArray, asRecord, pickBool, pickNum, pickStr } from '../lib/normalize';
import { localized } from '../lib/model';

/** Năng lực & điểm yếu: độ chính xác, kỹ năng yếu, heatmap lịch sử, gợi ý luyện. */
export default function MasteryScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const weaknessQ = useQuery({ queryKey: ['ec', 'weakness'], queryFn: getWeakness });
  const historyQ = useQuery({ queryKey: ['ec', 'history'], queryFn: getLearningHistory });
  const weakness = asRecord(weaknessQ.data);
  const accuracy = pickNum(weakness, ['overallAccuracyPercent']);
  const weakest = asArray(weakness, 'weakestSkills');
  const byType = asArray(weakness, 'byQuestionType');
  const suggested = asArray(weakness, 'suggestedTasks');
  const history = asRecord(historyQ.data);
  const days = asArray(history, 'days');

  const skillRow = (row: (typeof weakest)[number], i: number) => {
    const acc = pickNum(row, ['accuracyPercent']);
    const label =
      pickStr(row, ['skillTag', 'skill']) ||
      (row.questionType !== undefined ? questionKind({ type: row.questionType }) : `#${i + 1}`);
    return (
      <View key={i} style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
          <Text style={[textStyles.body, { fontWeight: '800', flex: 1 }]}>{label}</Text>
          <Text style={{ color: acc >= 70 ? colors.green : acc >= 45 ? colors.amber : colors.coral, fontWeight: '900' }}>
            {acc}% · {pickNum(row, ['correctCount'])}/{pickNum(row, ['totalAnswered'])}
          </Text>
        </View>
        <ProgressBar
          percent={acc}
          height={10}
          gradient={acc >= 70 ? 'green' : acc >= 45 ? 'amber' : 'coral'}
        />
      </View>
    );
  };

  return (
    <Screen
      title={t('study.masteryTitle')}
      showBack
      testID="mastery-screen"
      refreshing={weaknessQ.isRefetching}
      onRefresh={() => {
        void weaknessQ.refetch();
        void historyQ.refetch();
      }}
    >
      <QueryState
        isLoading={weaknessQ.isLoading}
        isError={weaknessQ.isError}
        error={weaknessQ.error}
        onRetry={() => void weaknessQ.refetch()}
      >
        <FadeIn>
          <Card gradient="hero" style={{ padding: 18 }}>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <ProgressRing percent={accuracy} size={96} stroke={11} color={colors.amber}>
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 21 }}>{accuracy}%</Text>
              </ProgressRing>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 17 }}>
                  {t('study.masteryOverall')}
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13.5 }}>
                  {t('study.masteryAnswered')}: {pickNum(weakness, ['totalAnswered'])}
                </Text>
                {pickNum(weakness, ['wrongAnswersDue']) > 0 ? (
                  <Chip
                    label={`${pickNum(weakness, ['wrongAnswersDue'])} ${t('home.wrongDue')}`}
                    icon="notebook"
                    color={colors.coral}
                    filled
                  />
                ) : null}
              </View>
              <Mascot size={72} mood={accuracy >= 70 ? 'cheer' : 'think'} float />
            </View>
          </Card>
        </FadeIn>

        {weakest.length ? (
          <>
            <SectionHeader title={t('study.weakestSkills')} icon="target" />
            <Card>
              <View style={{ gap: 14 }}>{weakest.slice(0, 6).map(skillRow)}</View>
            </Card>
          </>
        ) : null}

        {byType.length ? (
          <>
            <SectionHeader title={t('study.byType')} icon="layers" />
            <Card>
              <View style={{ gap: 14 }}>{byType.slice(0, 10).map(skillRow)}</View>
            </Card>
          </>
        ) : null}

        {suggested.length ? (
          <>
            <SectionHeader title={t('study.suggestedTasks')} icon="sparkles" />
            {suggested.map((task, i) => {
              const kind = pickStr(task, ['kind']);
              return (
                <MenuRow
                  key={i}
                  icon={kind === 'game' ? 'gamepad' : kind === 'wrong-answers' ? 'notebook' : kind === 'check-in' ? 'gift' : 'map'}
                  gradient={kind === 'game' ? 'violet' : kind === 'wrong-answers' ? 'coral' : 'primary'}
                  title={localized(task, i18n.language, `${t('study.suggestedTasks')} ${i + 1}`)}
                  onPress={() => {
                    if (kind === 'chapter' && pickStr(task, ['referenceId'])) {
                      router.push({
                        pathname: '/chapter/[id]',
                        params: { id: pickStr(task, ['referenceId']) },
                      } as never);
                    } else if (kind === 'game') router.push('/(tabs)/games' as never);
                    else if (kind === 'wrong-answers') router.push('/wrong-answers' as never);
                    else router.push('/(tabs)/path' as never);
                  }}
                />
              );
            })}
          </>
        ) : null}
      </QueryState>

      <SectionHeader title={t('study.heatmap')} icon="chart" />
      <QueryState
        isLoading={historyQ.isLoading}
        isError={historyQ.isError}
        error={historyQ.error}
        isEmpty={!days.length}
        emptyMessage={t('study.historyEmpty')}
        emptyMood="sleep"
        onRetry={() => void historyQ.refetch()}
      >
        <Card>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Chip label={`${t('study.activeDays')}: ${pickNum(history, ['activeDays'])}`} icon="flame" color={colors.flame} />
            <Chip label={`${t('study.totalQuestions')}: ${pickNum(history, ['totalQuestions'])}`} icon="target" color={colors.primary} />
            <Chip label={`${t('quiz.correct')}: ${pickNum(history, ['totalCorrect'])}`} icon="check" color={colors.green} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {days.slice(-70).map((day, i) => {
              const answered = pickNum(day, ['questionsAnswered']);
              const intensity = answered === 0 ? 0 : answered < 5 ? 1 : answered < 12 ? 2 : 3;
              const bg = ['rgba(148,163,255,0.14)', 'rgba(46,213,115,0.35)', 'rgba(46,213,115,0.65)', colors.green][intensity];
              return (
                <View
                  key={i}
                  accessibilityLabel={`${pickStr(day, ['date'])}: ${answered}`}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 8,
                    backgroundColor: bg,
                    borderWidth: pickBool(day, ['checkedIn']) ? 1.5 : 0,
                    borderColor: colors.amber,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {answered ? (
                    <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>{answered}</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
          {days.slice(-7).reverse().map((day, i) => (
            <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={textStyles.muted}>{pickStr(day, ['date'])}</Text>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                {pickNum(day, ['correctCount'])}/{pickNum(day, ['questionsAnswered'])} ·{' '}
                {pickNum(day, ['starsEarned'])} {t('home.stars')}
                {pickBool(day, ['checkedIn']) ? ` · ${t('home.checkedIn')}` : ''}
              </Text>
            </View>
          ))}
        </Card>
      </QueryState>
    </Screen>
  );
}
