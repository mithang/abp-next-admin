import { useState } from 'react';
import { View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  GradientButton,
  QueryState,
  Screen,
  Segmented,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Icon } from '../components/design/Icon';
import { Mascot } from '../components/design/Mascot';
import { getWrongAnswers, practiceWrongAnswers, submitAttempt } from '../features/learning/api';
import { QuizPlayer } from '../features/learning/QuizPlayer';
import { questionKind } from '../features/learning/answers';
import { asArray, formatDate, idOf, pickBool, pickNum, pickStr } from '../lib/normalize';
import { localized } from '../lib/model';

type Filter = 'all' | 'due';

/** Sổ câu làm sai: lọc đến hạn, luyện lại qua attempt thật. */
export default function WrongAnswersScreen() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>('all');
  const [practicing, setPracticing] = useState(false);
  const query = useQuery({
    queryKey: ['ec', 'wrong-answers', filter],
    queryFn: () => getWrongAnswers(filter === 'due'),
  });
  const practice = useMutation({ mutationFn: () => practiceWrongAnswers(10) });
  const items = asArray(query.data, 'items', 'questions');
  const dueCount = items.filter((i) => pickBool(i, ['isDueForReview'])).length;
  const practiceQuestions = asArray(practice.data, 'questions', 'items');
  const attemptId = pickStr(practice.data ?? {}, ['attemptId', 'id']);

  if (practicing && practiceQuestions.length) {
    return (
      <QuizPlayer
        key={attemptId}
        questions={practiceQuestions}
        attemptId={attemptId || undefined}
        hearts={pickNum(practice.data ?? {}, ['hearts'], 5)}
        unlimitedHearts={pickBool(practice.data ?? {}, ['unlimitedHearts'])}
        onSubmit={(answers) => submitAttempt(attemptId, answers)}
        onExit={() => setPracticing(false)}
        onFinish={() => {
          setPracticing(false);
          void qc.invalidateQueries({ queryKey: ['ec'] });
        }}
      />
    );
  }

  return (
    <Screen
      title={t('study.wrongAnswers')}
      subtitle={dueCount ? `${dueCount} ${t('home.wrongDue')}` : t('study.practiceWrong')}
      showBack
      testID="wrong-answers-screen"
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <FadeIn>
        <Card gradient="coral" style={{ padding: 17 }}>
          <View style={{ flexDirection: 'row', gap: 13, alignItems: 'center' }}>
            <Mascot size={72} mood="think" variant="pink" float />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 17 }}>
                {t('home.wrongDueTitle')}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13.5, lineHeight: 19 }}>
                {items.length} · {dueCount} {t('study.wrongDue').toLowerCase()}
              </Text>
            </View>
          </View>
          <GradientButton
            title={t('study.practiceWrong')}
            icon="bolt"
            gradient="amber"
            loading={practice.isPending}
            disabled={!items.length}
            onPress={() => practice.mutate(undefined, { onSuccess: () => setPracticing(true) })}
            testID="practice-wrong"
          />
          {practice.isError ? (
            <Text style={{ color: '#FECDD3', fontWeight: '700' }}>{t('common.failed')}</Text>
          ) : null}
        </Card>
      </FadeIn>

      <Segmented<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: t('study.filterAll'), icon: 'notebook' },
          { value: 'due', label: t('study.filterDue'), icon: 'clock' },
        ]}
      />

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!items.length}
        emptyMessage={t('study.wrongEmpty')}
        emptyMood="cheer"
        onRetry={() => void query.refetch()}
      >
        <View style={{ gap: 11 }}>
          {items.map((item, i) => {
            const due = pickBool(item, ['isDueForReview']);
            const resolved = pickBool(item, ['isResolved']);
            return (
              <FadeIn key={idOf(item) || i} delay={i * 35}>
                <Card accent={due ? 'rgba(255,90,118,0.55)' : undefined}>
                  <View style={{ flexDirection: 'row', gap: 11, alignItems: 'flex-start' }}>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: resolved ? colors.greenDark : colors.coralDark,
                      }}
                    >
                      <Icon name={resolved ? 'check' : 'x'} size={18} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1, gap: 5 }}>
                      <Text style={textStyles.h3}>
                        {localized(item, i18n.language, `#${i + 1}`)}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                        <Chip label={questionKind(item)} icon="layers" color={colors.violet} />
                        {pickStr(item, ['skillTag', 'skill']) ? (
                          <Chip label={pickStr(item, ['skillTag', 'skill'])} color={colors.primary} />
                        ) : null}
                        <Chip
                          label={`${t('study.wrongCount')}: ${pickNum(item, ['wrongCount'])}`}
                          icon="alert"
                          color={colors.coral}
                        />
                        {due ? (
                          <Chip label={t('study.wrongDue')} icon="clock" color={colors.coral} filled />
                        ) : resolved ? (
                          <Chip label={t('study.wrongResolved')} icon="check" color={colors.green} filled />
                        ) : null}
                      </View>
                      {pickStr(item, ['nextReviewAt']) ? (
                        <Text style={textStyles.small}>
                          {t('study.nextReview')}: {formatDate(pickStr(item, ['nextReviewAt']), i18n.language)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </Card>
              </FadeIn>
            );
          })}
        </View>
      </QueryState>
    </Screen>
  );
}
