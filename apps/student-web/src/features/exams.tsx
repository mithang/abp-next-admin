'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowLeft,
  ArrowRight,
  ClipboardCheck,
  Clock3,
  FileQuestion,
  Loader2,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Progress } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { Mascot } from '@/components/gamification/mascot';
import { IconTile, SectionTitle } from '@/components/gamification/widgets';
import {
  QuestionCard,
  selectionComplete,
  selectionDisplay,
  type AnswerSelection,
} from '@/components/learning/question-runner';
import { endpoints } from '@/lib/api/endpoints';
import {
  asList,
  asRecord,
  bool,
  idOf,
  num,
  str,
  titleOf,
  type ApiRecord,
} from '@/lib/api/types';
import { cn } from '@/lib/utils';

const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** Chuẩn hóa QuestionDto core (content/optionsJson/type string) về dạng runner. */
function normalizePlacementQuestion(raw: ApiRecord): ApiRecord {
  let options: unknown = raw['options'];
  if (!Array.isArray(options) && typeof raw['optionsJson'] === 'string') {
    try {
      const parsed = JSON.parse(raw['optionsJson']) as unknown;
      options = Array.isArray(parsed)
        ? parsed.map((item, index) =>
            typeof item === 'string'
              ? { id: String.fromCharCode(97 + index), textEn: item, textVi: item }
              : item,
          )
        : [];
    } catch {
      options = [];
    }
  }
  const extra = asRecord(raw['extraProperties']);
  return {
    ...raw,
    promptVi: str(raw, 'promptVi', 'content') ?? '',
    promptEn: str(raw, 'promptEn') ?? str(extra, 'PromptEn') ?? str(raw, 'content') ?? '',
    passage: str(raw, 'passage') ?? str(extra, 'Passage'),
    audioText: str(raw, 'audioText') ?? str(extra, 'AudioText'),
    skillTag: str(raw, 'skillTag', 'skill'),
    options: Array.isArray(options) ? options : [],
  };
}

function CefrLadder({ current }: { current?: string }) {
  const activeIndex = CEFR_LEVELS.indexOf((current ?? 'A2').toUpperCase());
  return (
    <ol className="flex items-end gap-1.5" aria-label={current}>
      {CEFR_LEVELS.map((level, index) => (
        <li
          key={level}
          aria-current={index === activeIndex ? 'step' : undefined}
          className={cn(
            'grid flex-1 place-items-center rounded-t-2xl border px-1 py-2 text-xs font-black transition-all sm:text-sm',
            index === activeIndex
              ? 'border-gem-400 bg-gradient-to-b from-gem-400 to-purple-700 text-white shadow-[0_10px_28px_rgb(139_92_246/0.5)]'
              : index < activeIndex
                ? 'border-mint-400/50 bg-mint-500/20 text-mint-300'
                : 'border-night-600 bg-night-800 text-ink-400',
          )}
          style={{ height: `${2.6 + index * 0.55}rem` }}
        >
          {level}
        </li>
      ))}
    </ol>
  );
}

/**
 * Placement thích ứng đúng contract: POST placement/start trả 1 câu,
 * POST placement/{attemptId}/answer {questionId, answer} trả câu tiếp theo
 * hoặc finished + cefrResult/score/recommendedCourseName (tối đa 10 câu).
 * Exam thường: danh sách exams (backend chưa cấp câu hỏi exam cho học viên
 * qua API riêng nên mở exam hiện empty state rõ ràng thay vì mock).
 */
export function ExamsFeature() {
  const t = useTranslations('exams');
  const tc = useTranslations('common');
  const locale = useLocale();
  const [placement, setPlacement] = useState<ApiRecord | null>(null);
  const [selection, setSelection] = useState<AnswerSelection>({});
  const [activeExam, setActiveExam] = useState<ApiRecord | null>(null);

  const exams = useQuery({ queryKey: ['exams'], queryFn: endpoints.exams });
  const startPlacement = useMutation({
    mutationFn: endpoints.placementStart,
    onSuccess: (data) => {
      setSelection({});
      setPlacement(asRecord(data));
    },
  });
  const answerPlacement = useMutation({
    mutationFn: ({ attemptId, questionId, answer }: { attemptId: string; questionId: string; answer: string }) =>
      endpoints.placementAnswer(attemptId, { questionId, answer }),
    onSuccess: (data) => {
      setSelection({});
      setPlacement(asRecord(data));
    },
  });

  const header = (
    <PageHeader
      title={t('title')}
      subtitle={t('subtitle')}
      icon={ClipboardCheck}
      tone="violet"
      action={
        placement || activeExam ? (
          <Button
            variant="ghost"
            onClick={() => {
              setPlacement(null);
              setActiveExam(null);
            }}
          >
            <ArrowLeft aria-hidden /> {t('title')}
          </Button>
        ) : undefined
      }
    />
  );

  /* ----- Kết quả placement ----- */
  if (placement && bool(placement, 'finished')) {
    const cefr = str(placement, 'cefrResult', 'currentLevel', 'level');
    const score = num(placement, 'score', 'totalScore');
    const course = str(placement, 'recommendedCourseName', 'recommendedStage', 'stageName');
    return (
      <div>
        {header}
        <Card className="ec-pop relative overflow-hidden border-gem-400/40">
          <span
            aria-hidden
            className="pointer-events-none absolute -top-24 left-1/2 size-80 -translate-x-1/2 rounded-full bg-gem-500/25 blur-3xl"
          />
          <CardContent className="relative flex flex-col items-center gap-3 py-10 text-center">
            <Mascot mood="cheer" variant="violet" className="ec-float size-32" />
            <h2 className="text-3xl font-black tracking-tight">{t('placementResult')}</h2>
            {cefr ? (
              <p className="rounded-full bg-gradient-to-b from-gem-400 to-purple-700 px-6 py-2 text-2xl font-black text-white shadow-[0_10px_30px_rgb(139_92_246/0.5)]">
                {cefr}
              </p>
            ) : null}
            <div className="w-full max-w-md">
              <CefrLadder current={cefr} />
            </div>
            {course ? (
              <p className="text-lg">
                {t('recommendedStage')}:{' '}
                <span className="font-extrabold text-brand-300">{course}</span>
              </p>
            ) : null}
            {score != null ? (
              <Badge variant="star" className="px-3.5 py-1.5 text-sm">
                <Trophy className="size-4" aria-hidden /> {tc('score')}: {score}
              </Badge>
            ) : null}
            <Button size="lg" variant="secondary" onClick={() => setPlacement(null)}>
              {t('title')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ----- Làm placement từng câu ----- */
  if (placement) {
    const rawQuestion = asRecord(placement['question']);
    const question = normalizePlacementQuestion(rawQuestion);
    const attemptId = str(placement, 'attemptId', 'id') ?? '';
    const answered = num(placement, 'answeredCount') ?? 0;
    const currentLevel = str(placement, 'currentLevel');
    const canSubmit = selectionComplete(question, selection);
    return (
      <div className="mx-auto grid w-full max-w-3xl gap-4">
        {header}
        <Card className="overflow-hidden border-gem-400/30">
          <CardContent className="grid gap-3 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-black">
                <Sparkles className="size-5 text-gem-300" aria-hidden />
                {t('placementTitle')} · {t('adaptive')}
              </p>
              <Badge variant="gem">
                {t('answered', { count: answered })}
                {currentLevel ? ` · ${t('currentLevel')}: ${currentLevel}` : ''}
              </Badge>
            </div>
            <Progress value={(answered / 10) * 100} label={t('placementTitle')} barClassName="bg-[linear-gradient(90deg,#8b5cf6,#ec4899)]" />
            <CefrLadder current={currentLevel} />
          </CardContent>
        </Card>

        {Object.keys(rawQuestion).length === 0 ? (
          <EmptyState message={t('examEmpty')} />
        ) : (
          <>
            <Card key={idOf(question)} className="ec-pop">
              <CardContent className="pt-5 sm:pt-6">
                <QuestionCard
                  question={question}
                  selection={selection}
                  onChange={setSelection}
                  locked={answerPlacement.isPending}
                />
              </CardContent>
            </Card>
            {answerPlacement.isError ? (
              <p role="alert" className="rounded-3xl border border-heart-500/40 bg-heart-500/10 px-4 py-3 font-semibold text-heart-400">
                {answerPlacement.error instanceof Error
                  ? answerPlacement.error.message
                  : tc('errorGeneric')}
              </p>
            ) : null}
            <Button
              size="xl"
              className="justify-self-end bg-[linear-gradient(180deg,#a78bfa,#7c3aed)] shadow-[0_5px_0_#4c1d95] sm:min-w-56"
              disabled={!canSubmit || answerPlacement.isPending || !attemptId}
              onClick={() =>
                answerPlacement.mutate({
                  attemptId,
                  questionId: idOf(question),
                  answer:
                    selectionDisplay(question, selection, 'en') ||
                    selectionDisplay(question, selection, locale),
                })
              }
            >
              {answerPlacement.isPending ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : (
                <>
                  {tc('continue')} <ArrowRight aria-hidden />
                </>
              )}
            </Button>
          </>
        )}
      </div>
    );
  }

  if (activeExam) {
    return (
      <div>
        {header}
        <EmptyState
          message={t('examEmpty')}
          action={
            <Button variant="secondary" onClick={() => setActiveExam(null)}>
              {t('title')}
            </Button>
          }
        />
      </div>
    );
  }

  const examItems = asList(exams.data);

  return (
    <div>
      {header}
      <Card className="relative mb-8 overflow-hidden border-gem-400/40 bg-gradient-to-r from-gem-500/20 via-night-900 to-brand-500/10">
        <Mascot
          variant="violet"
          mood="think"
          className="ec-float absolute -bottom-5 right-2 hidden size-36 sm:block"
        />
        <CardHeader className="relative">
          <IconTile icon={ClipboardCheck} tone="violet" className="size-14 !rounded-3xl" iconClassName="size-7" />
          <CardTitle className="text-2xl">{t('placementTitle')}</CardTitle>
          <CardDescription className="max-w-lg text-base">{t('placementDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="relative">
          {startPlacement.isError ? (
            <p role="alert" className="mb-3 font-semibold text-heart-400">
              {startPlacement.error instanceof Error ? startPlacement.error.message : ''}
            </p>
          ) : null}
          <Button
            size="xl"
            className="bg-[linear-gradient(180deg,#a78bfa,#7c3aed)] shadow-[0_5px_0_#4c1d95]"
            disabled={startPlacement.isPending}
            onClick={() => startPlacement.mutate()}
          >
            {startPlacement.isPending ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Sparkles aria-hidden />
            )}
            {t('startPlacement')}
          </Button>
        </CardContent>
      </Card>

      <SectionTitle icon={FileQuestion} tone="gold">
        {t('title')}
      </SectionTitle>
      {exams.isPending ? (
        <LoadingState rows={2} />
      ) : exams.isError ? (
        <ErrorState error={exams.error} onRetry={() => void exams.refetch()} />
      ) : examItems.length === 0 ? (
        <EmptyState message={t('empty')} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {examItems.map((exam, index) => {
            const duration = num(exam, 'durationMinutes', 'duration');
            const totalScore = num(exam, 'totalScore', 'maxScore');
            const type = str(exam, 'type', 'status', 'state');
            let questionCount = num(exam, 'questionCount', 'totalQuestions');
            if (questionCount == null && typeof exam['questionIdsJson'] === 'string') {
              try {
                const parsed = JSON.parse(exam['questionIdsJson']) as unknown;
                if (Array.isArray(parsed)) questionCount = parsed.length;
              } catch {
                questionCount = undefined;
              }
            }
            return (
              <li key={idOf(exam) || index}>
                <Card className="flex h-full flex-col transition hover:-translate-y-0.5 hover:border-star-400/50">
                  <CardHeader>
                    <IconTile icon={FileQuestion} tone="gold" />
                    <CardTitle>{titleOf(exam)}</CardTitle>
                    {str(exam, 'description') ? (
                      <CardDescription>{str(exam, 'description')}</CardDescription>
                    ) : null}
                  </CardHeader>
                  <CardContent className="mt-auto grid gap-3">
                    <div className="flex flex-wrap gap-2">
                      {type ? <Badge variant="gem">{type}</Badge> : null}
                      {duration != null ? (
                        <Badge>
                          <Clock3 className="size-3.5" aria-hidden /> {duration}{' '}
                          {tc('minutesShort')}
                        </Badge>
                      ) : null}
                      {questionCount != null ? (
                        <Badge variant="brand">{t('examQuestions', { count: questionCount })}</Badge>
                      ) : null}
                      {totalScore != null ? (
                        <Badge variant="star">
                          {tc('score')}: {totalScore}
                        </Badge>
                      ) : null}
                    </div>
                    <Button variant="secondary" size="lg" onClick={() => setActiveExam(exam)}>
                      {tc('start')} <ArrowRight aria-hidden />
                    </Button>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
