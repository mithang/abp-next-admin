'use client';

import { useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Mic, PenLine, Send, Sparkles, Square, Zap } from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { XpRing } from '@/components/gamification/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Input, Label, Textarea } from '@/components/ui/primitives';
import { PageHeader } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { asRecord, num, str, type ApiRecord } from '@/lib/api/types';
import { cn } from '@/lib/utils';

/** Kết quả AI hiển thị thân thiện; lỗi AiNotConfigured có thông báo riêng. */
function AiResult({ result, error }: { result?: ApiRecord; error?: unknown }) {
  const t = useTranslations('ai');
  if (error) {
    const notConfigured = error instanceof ApiError && error.isAiNotConfigured;
    return (
      <p
        role="alert"
        className="flex items-center gap-3 rounded-[var(--radius-card)] border border-star-400/40 bg-star-400/10 px-4 py-3 font-semibold text-star-300"
      >
        {notConfigured
          ? t('notConfigured')
          : error instanceof Error
            ? error.message
            : t('notConfigured')}
      </p>
    );
  }
  if (!result) return null;
  const score = num(result, 'score', 'overallScore', 'pronunciationScore');
  const feedback = str(result, 'feedback', 'comment', 'result', 'message', 'explanation');
  const corrected = str(result, 'correctedText', 'correction', 'suggestion');
  const transcript = str(result, 'transcript', 'recognizedText', 'text');
  return (
    <div role="status" className="ec-pop grid gap-3 rounded-[var(--radius-card)] border border-brand-400/40 bg-gradient-to-br from-brand-500/15 to-gem-500/10 p-5">
      <div className="flex items-center gap-4">
        <Mascot mood="cheer" variant="violet" className="ec-bob size-16 shrink-0" />
        <p className="flex items-center gap-2 text-lg font-black text-brand-300">
          <Sparkles className="size-5" aria-hidden /> {t('result')}
        </p>
        {score != null ? (
          <span className="ml-auto">
            <XpRing percent={Math.min(100, score)} size={76} stroke={8} label={t('scoreLabel')}>
              <span className="text-xl font-black">{Math.round(score)}</span>
            </XpRing>
          </span>
        ) : null}
      </div>
      {transcript ? <p className="text-ink-300">“{transcript}”</p> : null}
      {feedback ? <p className="whitespace-pre-line text-ink-100">{feedback}</p> : null}
      {corrected ? <p className="whitespace-pre-line text-ink-300">{corrected}</p> : null}
      {!feedback && !corrected && !transcript ? (
        <p className="text-ink-300">{JSON.stringify(result)}</p>
      ) : null}
    </div>
  );
}

function SpeakingPanel() {
  const t = useTranslations('ai');
  const [prompt, setPrompt] = useState('');
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioBlobRef = useRef<Blob | null>(null);

  const pronunciation = useMutation({
    mutationFn: async () => {
      if (audioBlobRef.current) {
        const formData = new FormData();
        formData.append('audio', audioBlobRef.current, 'recording.webm');
        if (prompt.trim()) formData.append('text', prompt.trim());
        if (prompt.trim()) formData.append('prompt', prompt.trim());
        return asRecord(await endpoints.aiPronunciationAudio(formData));
      }
      return asRecord(
        await endpoints.aiPronunciationText({ text: prompt.trim(), prompt: prompt.trim() }),
      );
    },
  });

  const startRecording = async () => {
    setMicError(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        audioBlobRef.current = blob;
        setAudioUrl(URL.createObjectURL(blob));
        setRecording(false);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setMicError(true);
    }
  };

  const stopRecording = () => recorderRef.current?.stop();

  return (
    <div className="grid gap-4">
      <div>
        <Label htmlFor="ai-prompt">{t('promptLabel')}</Label>
        <Input
          id="ai-prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={t('promptPlaceholder')}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {recording ? (
          <Button variant="danger" size="xl" onClick={stopRecording} className="ec-pulse-ring !rounded-full">
            <Square aria-hidden /> {t('stopRecord')}
          </Button>
        ) : (
          <Button variant="coral" size="xl" onClick={() => void startRecording()} className="!rounded-full">
            <Mic aria-hidden /> {t('record')}
          </Button>
        )}
        {recording ? (
          <span role="status" aria-label={t('waveform')} className="flex items-center gap-3 rounded-full border border-heart-400/40 bg-heart-500/10 px-4 py-2 font-bold text-heart-400">
            <span className="size-3 animate-pulse rounded-full bg-heart-500" aria-hidden />
            {t('recording')}
            <span className="flex h-7 items-center gap-1" aria-hidden>
              {[0.5, 0.95, 0.65, 1, 0.7, 0.9, 0.55, 0.85, 0.6, 1].map((h, i) => (
                <span
                  key={i}
                  className="w-1.5 origin-center animate-[ec-wave_0.65s_ease-in-out_infinite] rounded-full bg-heart-400"
                  style={{ height: `${h * 100}%`, animationDelay: `${i * 65}ms` }}
                />
              ))}
            </span>
          </span>
        ) : null}
        {audioUrl && !recording ? (
          // eslint-disable-next-line jsx-a11y/media-has-caption -- bản ghi của chính học viên
          <audio controls src={audioUrl} />
        ) : null}
      </div>
      {micError ? (
        <p role="alert" className="text-sm font-semibold text-heart-400">
          {t('micDenied')}
        </p>
      ) : null}

      <p className="text-sm font-semibold text-ink-400">{t('orType')}</p>
      <Button
        size="lg"
        className="justify-self-start"
        disabled={pronunciation.isPending || recording || (!audioUrl && !prompt.trim())}
        onClick={() => pronunciation.mutate()}
      >
        <Send aria-hidden /> {audioUrl ? t('sendAudio') : t('sendText')}
      </Button>
      <AiResult result={pronunciation.data} error={pronunciation.error ?? undefined} />
    </div>
  );
}

function WritingPanel() {
  const t = useTranslations('ai');
  const [prompt, setPrompt] = useState('');
  const [text, setText] = useState('');
  const writing = useMutation({
    mutationFn: async () =>
      asRecord(
        await endpoints.aiWriting({
          text: text.trim(),
          content: text.trim(),
          prompt: prompt.trim() || undefined,
          topic: prompt.trim() || undefined,
        }),
      ),
  });

  return (
    <div className="grid gap-4">
      <div>
        <Label htmlFor="ai-writing-prompt">{t('promptLabel')}</Label>
        <Input
          id="ai-writing-prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={t('promptPlaceholder')}
        />
      </div>
      <div>
        <Label htmlFor="ai-writing-text">{t('writing')}</Label>
        <Textarea
          id="ai-writing-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t('writingPlaceholder')}
          className="min-h-40"
        />
      </div>
      <p className="text-sm font-bold text-ink-400">
        {t('wordCount', { count: text.trim() ? text.trim().split(/\s+/).length : 0 })}
      </p>
      <Button
        size="lg"
        variant="mint"
        className="justify-self-start"
        disabled={writing.isPending || text.trim().length < 10}
        onClick={() => writing.mutate()}
      >
        <Send aria-hidden /> {t('sendWriting')}
      </Button>
      <AiResult result={writing.data} error={writing.error ?? undefined} />
    </div>
  );
}

export function AiFeature() {
  const t = useTranslations('ai');
  const [tab, setTab] = useState<'speaking' | 'writing'>('speaking');
  const quota = useQuery({ queryKey: ['ai-quota'], queryFn: endpoints.aiQuota, retry: false });
  const quotaRecord = asRecord(quota.data);
  const remaining = num(quotaRecord, 'remaining', 'remainingTurns', 'quotaRemaining', 'left');

  return (
    <div>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        icon={Sparkles}
        tone="violet"
        action={
          remaining != null ? (
            <Badge variant="gem" className="px-3.5 py-2 text-sm">
              <Zap className="size-4" aria-hidden /> {t('quotaLeft', { count: remaining })}
            </Badge>
          ) : undefined
        }
      />
      <div role="tablist" aria-label={t('title')} className="mb-5 flex gap-2">
        {(
          [
            { key: 'speaking', label: t('speaking'), icon: Mic },
            { key: 'writing', label: t('writing'), icon: PenLine },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={cn(
              'flex items-center gap-2 rounded-full px-5 py-2.5 font-extrabold transition',
              tab === item.key
                ? 'bg-[linear-gradient(180deg,#a78bfa,#7c3aed)] text-white shadow-[0_4px_0_#4c1d95]'
                : 'border border-night-600 bg-night-800 text-ink-300 hover:text-ink-100',
            )}
          >
            <item.icon className="size-4" aria-hidden /> {item.label}
          </button>
        ))}
      </div>
      <Card className="relative overflow-hidden border-gem-400/30">
        <span aria-hidden className="pointer-events-none absolute -top-24 right-0 size-64 rounded-full bg-gem-500/20 blur-3xl" />
        <CardContent className="relative pt-5">
          {tab === 'speaking' ? <SpeakingPanel /> : <WritingPanel />}
        </CardContent>
      </Card>
    </div>
  );
}
