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
  IconBadge,
  QueryState,
  Screen,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { Icon } from '../components/design/Icon';
import { Field } from '../components/design/Field';
import { getHomeworks, submitHomework } from '../features/study/api';
import { asArray, formatDate, idOf, pickNum, pickStr, titleOf } from '../lib/normalize';

/** Bài tập về nhà: hạn nộp, điểm tối đa, nộp bài trực tiếp. */
export default function HomeworkScreen() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['ec', 'homeworks'], queryFn: getHomeworks });
  const submit = useMutation({
    mutationFn: ({ id, answer }: { id: string; answer: string }) => submitHomework(id, answer),
    onSuccess: (_data, vars) => {
      setSubmittedId(vars.id);
      void qc.invalidateQueries({ queryKey: ['ec', 'homeworks'] });
    },
  });
  const items = asArray(query.data, 'items', 'homeworks');
  const [now] = useState(() => Date.now());

  return (
    <Screen
      title={t('study.homework')}
      showBack
      testID="homework-screen"
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!items.length}
        emptyMessage={t('study.homeworkEmpty')}
        emptyMood="cheer"
        onRetry={() => void query.refetch()}
      >
        <View style={{ gap: 13 }}>
          {items.map((hw, i) => {
            const id = idOf(hw);
            const due = pickStr(hw, ['dueAt', 'dueDate', 'deadline']);
            const overdue = due ? new Date(due).getTime() < now : false;
            const status = pickStr(hw, ['status', 'submissionStatus']);
            const score = pickStr(hw, ['score', 'grade']);
            return (
              <FadeIn key={id || i} delay={i * 45}>
                <Card accent={overdue ? 'rgba(255,90,118,0.5)' : undefined}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                    <IconBadge icon="notebook" gradient={overdue ? 'coral' : 'orange'} size={48} />
                    <View style={{ flex: 1, gap: 5 }}>
                      <Text style={textStyles.h3}>{titleOf(hw, `${t('study.homework')} ${i + 1}`)}</Text>
                      {pickStr(hw, ['description', 'content', 'instruction']) ? (
                        <Text style={textStyles.muted}>
                          {pickStr(hw, ['description', 'content', 'instruction'])}
                        </Text>
                      ) : null}
                      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                        {due ? (
                          <Chip
                            label={`${t('study.homeworkDue')}: ${formatDate(due, i18n.language)}`}
                            icon="clock"
                            color={overdue ? colors.coral : colors.amber}
                            filled={overdue}
                          />
                        ) : null}
                        {pickNum(hw, ['maxScore']) ? (
                          <Chip label={`${t('quiz.score')} ≤ ${pickNum(hw, ['maxScore'])}`} icon="star" color={colors.star} />
                        ) : null}
                        {status ? <Chip label={status} icon="flag" color={colors.primary} /> : null}
                        {score ? (
                          <Chip label={`${t('quiz.score')}: ${score}`} icon="trophy" color={colors.green} filled />
                        ) : null}
                      </View>
                    </View>
                  </View>
                  <Field
                    label={t('quiz.yourAnswer')}
                    value={answers[id] ?? pickStr(hw, ['myAnswer', 'submittedAnswer'])}
                    onChangeText={(v) => setAnswers((a) => ({ ...a, [id]: v }))}
                    placeholder={t('study.answerPlaceholder')}
                    multiline
                  />
                  {submittedId === id ? (
                    <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}>
                      <Icon name="check" size={18} color={colors.green} />
                      <Text style={{ color: colors.green, fontWeight: '900' }}>
                        {t('study.homeworkSubmitted')} · {t('common.success')}
                      </Text>
                    </View>
                  ) : null}
                  <GradientButton
                    title={t('study.submitHomework')}
                    icon="send"
                    gradient="orange"
                    loading={submit.isPending}
                    disabled={!(answers[id] ?? '').trim()}
                    onPress={() => submit.mutate({ id, answer: answers[id] ?? '' })}
                  />
                </Card>
              </FadeIn>
            );
          })}
          {submit.isError ? (
            <Text style={{ color: colors.coral, fontWeight: '800', textAlign: 'center' }}>
              {t('common.failed')}
            </Text>
          ) : null}
        </View>
      </QueryState>
    </Screen>
  );
}
