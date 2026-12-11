'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Crown, Swords, Trophy, UserPlus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Input, Label } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { endpoints } from '@/lib/api/endpoints';
import { asList, asRecord, idOf, num, str, titleOf, type ApiRecord } from '@/lib/api/types';
import { formatMoney, formatNumber, cn } from '@/lib/utils';

function Leaderboard() {
  const t = useTranslations('membership');
  const locale = useLocale();
  const [type, setType] = useState<'stars' | 'days' | 'friends'>('stars');
  const query = useQuery({
    queryKey: ['leaderboard', type],
    queryFn: () => endpoints.leaderboard(type),
    retry: false,
  });
  const items = asList(query.data);

  return (
    <section aria-labelledby="leaderboard-heading">
      <h2 id="leaderboard-heading" className="mb-3 flex items-center gap-2 text-xl font-extrabold">
        <Trophy className="size-5 text-star-400" aria-hidden /> {t('leaderboardTitle')}
      </h2>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t('leaderboardTitle')}>
        {(
          [
            { key: 'stars', label: t('byStars') },
            { key: 'days', label: t('byDays') },
            { key: 'friends', label: t('byFriends') },
          ] as const
        ).map((option) => (
          <button
            key={option.key}
            type="button"
            aria-pressed={type === option.key}
            onClick={() => setType(option.key)}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-sm font-bold transition',
              type === option.key ? 'bg-star-400 text-night-950' : 'bg-night-800 text-ink-300',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {query.isPending ? (
        <LoadingState rows={2} />
      ) : query.isError || items.length === 0 ? (
        <EmptyState message={t('leaderboardEmpty')} />
      ) : (
        <ol className="grid gap-2.5">
          {items.map((item, index) => {
            const rank = num(item, 'rank', 'position') ?? index + 1;
            const score = num(item, 'stars', 'score', 'days', 'streakDays', 'points');
            return (
              <li key={String(item['id'] ?? index)}>
                <Card className={rank <= 3 ? 'border-star-400/50' : undefined}>
                  <CardContent className="flex items-center gap-4 pt-4">
                    <span
                      className={cn(
                        'grid size-10 shrink-0 place-items-center rounded-full font-black',
                        rank === 1
                          ? 'bg-star-400 text-night-950'
                          : rank <= 3
                            ? 'bg-star-400/25 text-star-300'
                            : 'bg-night-700 text-ink-300',
                      )}
                    >
                      {rank}
                    </span>
                    <p className="min-w-0 flex-1 truncate font-extrabold">
                      {str(item, 'studentName', 'name', 'displayName', 'username') ?? titleOf(item)}
                    </p>
                    {score != null ? (
                      <Badge variant="star">{formatNumber(score, locale)}</Badge>
                    ) : null}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function Battle() {
  const t = useTranslations('membership');
  const [joinCode, setJoinCode] = useState('');
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => endpoints.createBattle({}),
    onSuccess: (data) => {
      const record = asRecord(data);
      setCreatedCode(str(record, 'inviteCode', 'code', 'battleCode') ?? idOf(record) ?? null);
      setMessage(null);
    },
    onError: (error) => setMessage(error instanceof Error ? error.message : null),
  });
  const join = useMutation({
    mutationFn: () =>
      endpoints.joinBattle({ inviteCode: joinCode.trim(), code: joinCode.trim() }),
    onSuccess: (data) => {
      const record = asRecord(data);
      setMessage(str(record, 'message') ?? t('battleTitle'));
    },
    onError: (error) => setMessage(error instanceof Error ? error.message : null),
  });

  return (
    <section aria-labelledby="battle-heading">
      <h2 id="battle-heading" className="mb-3 flex items-center gap-2 text-xl font-extrabold">
        <Swords className="size-5 text-heart-400" aria-hidden /> {t('battleTitle')}
      </h2>
      <Card>
        <CardContent className="grid gap-4 pt-5">
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={create.isPending} onClick={() => create.mutate()}>
              <Swords aria-hidden /> {t('createBattle')}
            </Button>
            {createdCode ? (
              <p role="status" className="font-bold">
                {t('yourCode')}:{' '}
                <span className="rounded-xl bg-night-800 px-3 py-1 font-mono text-lg tracking-widest text-star-300">
                  {createdCode}
                </span>
              </p>
            ) : null}
          </div>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (joinCode.trim()) join.mutate();
            }}
          >
            <div className="min-w-52 flex-1">
              <Label htmlFor="battle-code">{t('inviteCode')}</Label>
              <Input
                id="battle-code"
                value={joinCode}
                onChange={(event) => setJoinCode(event.target.value)}
                autoComplete="off"
              />
            </div>
            <Button type="submit" variant="secondary" disabled={join.isPending || !joinCode.trim()}>
              {t('joinBattle')}
            </Button>
          </form>
          {message ? (
            <p role="status" className="text-sm font-semibold text-ink-300">
              {message}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}

function FamilyGroups() {
  const t = useTranslations('membership');
  const queryClient = useQueryClient();
  const [groupName, setGroupName] = useState('');
  const [inviteTarget, setInviteTarget] = useState<Record<string, string>>({});
  const query = useQuery({ queryKey: ['family-groups'], queryFn: endpoints.familyGroups, retry: false });

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ['family-groups'] });
  const create = useMutation({
    mutationFn: () => endpoints.createFamilyGroup({ name: groupName.trim() }),
    onSuccess: () => {
      setGroupName('');
      invalidate();
    },
  });
  const invite = useMutation({
    mutationFn: ({ id, target }: { id: string; target: string }) =>
      endpoints.inviteFamily(id, { email: target, username: target, invitee: target }),
    onSuccess: invalidate,
  });

  const groups = asList(query.data);

  return (
    <section aria-labelledby="family-heading">
      <h2 id="family-heading" className="mb-3 flex items-center gap-2 text-xl font-extrabold">
        <Users className="size-5 text-brand-400" aria-hidden /> {t('familyTitle')}
      </h2>
      {query.isPending ? (
        <LoadingState rows={1} />
      ) : query.isError || groups.length === 0 ? (
        <EmptyState message={t('familyEmpty')} />
      ) : (
        <ul className="mb-4 grid gap-3">
          {groups.map((group, index) => {
            const groupId = idOf(group);
            const members = asList(group['members']);
            return (
              <li key={groupId || index}>
                <Card>
                  <CardContent className="grid gap-3 pt-4">
                    <p className="font-extrabold">{titleOf(group)}</p>
                    {members.length > 0 ? (
                      <ul className="flex flex-wrap gap-2">
                        {members.map((member, memberIndex) => (
                          <li key={memberIndex}>
                            <Badge>
                              {str(member, 'name', 'displayName', 'username', 'email') ??
                                titleOf(member)}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <form
                      className="flex flex-wrap items-end gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const target = inviteTarget[groupId]?.trim();
                        if (groupId && target) invite.mutate({ id: groupId, target });
                      }}
                    >
                      <div className="min-w-52 flex-1">
                        <Label htmlFor={`invite-${groupId}`}>{t('invite')}</Label>
                        <Input
                          id={`invite-${groupId}`}
                          value={inviteTarget[groupId] ?? ''}
                          onChange={(event) =>
                            setInviteTarget({ ...inviteTarget, [groupId]: event.target.value })
                          }
                          placeholder={t('invitePlaceholder')}
                        />
                      </div>
                      <Button type="submit" variant="secondary" disabled={invite.isPending}>
                        <UserPlus aria-hidden /> {t('invite')}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (groupName.trim()) create.mutate();
        }}
      >
        <div className="min-w-52 flex-1">
          <Label htmlFor="family-name">{t('familyName')}</Label>
          <Input
            id="family-name"
            value={groupName}
            onChange={(event) => setGroupName(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={create.isPending || !groupName.trim()}>
          {t('createFamily')}
        </Button>
      </form>
      {create.isError || invite.isError ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-heart-400">
          {(create.error ?? invite.error) instanceof Error
            ? ((create.error ?? invite.error) as Error).message
            : ''}
        </p>
      ) : null}
    </section>
  );
}

/** Hội viên (cá nhân/gia đình) + nhóm gia đình + bảng xếp hạng + battle mã mời. */
export function MembershipFeature() {
  const t = useTranslations('membership');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const memberships = useQuery({
    queryKey: ['memberships'],
    queryFn: endpoints.memberships,
    retry: false,
  });
  const purchase = useMutation({
    mutationFn: (item: ApiRecord) =>
      endpoints.purchaseMembership({ membershipId: idOf(item), packageId: idOf(item) }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['memberships'] }),
  });

  const header = <PageHeader title={t('title')} subtitle={t('subtitle')} />;
  const packages = asList(memberships.data);

  return (
    <div className="grid gap-10">
      {header}

      <section aria-labelledby="packages-heading">
        <h2 id="packages-heading" className="mb-3 flex items-center gap-2 text-xl font-extrabold">
          <Crown className="size-5 text-star-400" aria-hidden /> {t('packagesTitle')}
        </h2>
        {memberships.isPending ? (
          <LoadingState rows={1} />
        ) : memberships.isError ? (
          <ErrorState error={memberships.error} onRetry={() => void memberships.refetch()} />
        ) : packages.length === 0 ? (
          <EmptyState message={t('packagesEmpty')} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((item, index) => {
              const price = num(item, 'price', 'amount', 'fee');
              const status = str(item, 'status', 'state');
              return (
                <Card key={idOf(item) || index} className="flex h-full flex-col">
                  <CardHeader>
                    <CardTitle>{titleOf(item)}</CardTitle>
                    {str(item, 'description') ? (
                      <CardDescription>{str(item, 'description')}</CardDescription>
                    ) : null}
                  </CardHeader>
                  <CardContent className="mt-auto grid gap-3">
                    <div className="flex flex-wrap gap-2">
                      {price != null ? (
                        <Badge variant="star">{formatMoney(price, locale)}</Badge>
                      ) : null}
                      {status ? <Badge>{status}</Badge> : null}
                      {str(item, 'type', 'kind') ? (
                        <Badge variant="gem">{str(item, 'type', 'kind')}</Badge>
                      ) : null}
                    </div>
                    <Button
                      disabled={purchase.isPending}
                      onClick={() => purchase.mutate(item)}
                    >
                      {t('buy')}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
        {purchase.isError ? (
          <p role="alert" className="mt-3 text-sm font-semibold text-heart-400">
            {purchase.error instanceof Error ? purchase.error.message : ''}
          </p>
        ) : null}
      </section>

      <FamilyGroups />
      <Leaderboard />
      <Battle />
    </div>
  );
}
