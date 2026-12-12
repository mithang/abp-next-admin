import { cn } from '@/lib/utils';

/**
 * Mascot "Kiko" — cáo nhỏ cam ấm, khăn quàng xanh sky, tai to, mắt đen to,
 * má hồng (spec UIUX-STUDENT-REDESIGN.md §4.1), vẽ bằng SVG thuần.
 * Dùng ở home, lesson feedback, empty/error, login, kết quả.
 * mood: happy | cheer | sad | sleep | think
 *
 * NGUỒN SỰ THẬT PATH DATA DÙNG CHUNG: apps/student-mobile/src/components/design/Mascot.tsx
 * (viewBox 0 0 120 120). Web và mobile copy cùng path data, không shared package —
 * sửa hình Kiko thì sửa cả hai file, giữ nguyên chuỗi `d` khớp nhau.
 * Khác biệt có chủ đích phía web: (1) thêm khăn quàng sky (2 path cuối phần thân)
 * vì mobile chưa có khăn; (2) palette mặc định là cáo cam ấm + khăn sky theo spec
 * (mobile mặc định teal, chưa đúng spec — vòng sau nên đồng bộ phía mobile);
 * (3) không port accessory crown/leaf/headphones và mood love vì API web không có.
 */
export type MascotMood = 'happy' | 'cheer' | 'sad' | 'sleep' | 'think';

// [sáng, đậm, tai trong, khăn sáng, khăn đậm] — map variant web sang palette mobile gần nhất:
// aqua→blue, mint→teal, violet→violet, rose→pink, gold→amber;
// coral giữ cam ấm web cũ làm màu mặc định Kiko theo spec (mobile không có variant cam).
const BODY: Record<string, [string, string, string, string, string]> = {
  aqua: ['#7DD3FC', '#2563EB', '#BAE6FD', '#FB923C', '#EA580C'],
  mint: ['#5EEAD4', '#14B8A6', '#99F6E4', '#38BDF8', '#0284C7'],
  violet: ['#C4B5FD', '#8B5CF6', '#DDD6FE', '#38BDF8', '#0284C7'],
  coral: ['#FB923C', '#EA580C', '#FED7AA', '#38BDF8', '#0284C7'],
  rose: ['#F9A8D4', '#EC4899', '#FBCFE8', '#38BDF8', '#0284C7'],
  gold: ['#FCD34D', '#F59E0B', '#FDE68A', '#38BDF8', '#0284C7'],
};

export function Mascot({
  mood = 'happy',
  variant = 'coral',
  className,
  title,
}: {
  mood?: MascotMood;
  variant?: keyof typeof BODY;
  className?: string;
  title?: string;
}) {
  const [light, deep, inner, scarf, scarfDeep] =
    BODY[variant] ?? (['#FB923C', '#EA580C', '#FED7AA', '#38BDF8', '#0284C7'] as const);
  const uid = `${variant}-${mood}`;
  return (
    <svg
      viewBox="0 0 120 120"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn('shrink-0 select-none', className)}
    >
      <defs>
        <linearGradient id={`body-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={light} />
          <stop offset="100%" stopColor={deep} />
        </linearGradient>
      </defs>

      {/* đuôi cong */}
      <path d="M92 92q22-4 18-26-14 12-24 10 8 8 6 16Z" fill={deep} opacity="0.85" />
      <path d="M104 74q6-3 6-8-6 4-10 4 3 2 4 4Z" fill="#FFF7E6" />
      {/* tai */}
      <path d="M30 38 24 10l26 14Z" fill={`url(#body-${uid})`} />
      <path d="M90 38l6-28-26 14Z" fill={`url(#body-${uid})`} />
      <path d="M32 31 29 17l14 8Z" fill={inner} />
      <path d="M88 31l3-14-14 8Z" fill={inner} />
      {/* thân tròn */}
      <ellipse cx="60" cy="66" rx="38" ry="40" fill={`url(#body-${uid})`} />
      {/* bụng/mõm kem */}
      <ellipse cx="60" cy="84" rx="22" ry="19" fill="#FFF7E6" />
      <ellipse cx="60" cy="70" rx="17" ry="12" fill="#FFF7E6" opacity="0.9" />
      {/* má hồng */}
      <ellipse cx="33" cy="70" rx="7" ry="4.5" fill="#FDA4AF" opacity="0.85" />
      <ellipse cx="87" cy="70" rx="7" ry="4.5" fill="#FDA4AF" opacity="0.85" />
      {/* mắt theo mood */}
      {mood === 'cheer' ? (
        <>
          <path d="M38 58q6-7 12 0" stroke="#0B2233" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M70 58q6-7 12 0" stroke="#0B2233" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      ) : mood === 'sad' ? (
        <>
          <circle cx="44" cy="60" r="4.5" fill="#0B2233" />
          <circle cx="76" cy="60" r="4.5" fill="#0B2233" />
          <path d="M36 50l14 4M84 50l-14 4" stroke="#0B2233" strokeWidth="3.5" strokeLinecap="round" />
        </>
      ) : mood === 'sleep' ? (
        <>
          <path d="M37 59q7 5 14 0" stroke="#0B2233" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M69 59q7 5 14 0" stroke="#0B2233" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M88 30h9l-9 9h9" stroke="#9AA8CF" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : mood === 'think' ? (
        <>
          <circle cx="46" cy="58" r="5" fill="#0B2233" />
          <circle cx="78" cy="58" r="5" fill="#0B2233" />
          <circle cx="47.8" cy="56.2" r="1.7" fill="#FFFFFF" />
          <circle cx="79.8" cy="56.2" r="1.7" fill="#FFFFFF" />
          <path d="M36 49q8-4 15-1M69 48q8-3 15 1" stroke="#0B2233" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="44" cy="58" r="5.5" fill="#0B2233" />
          <circle cx="76" cy="58" r="5.5" fill="#0B2233" />
          <circle cx="46" cy="56" r="1.9" fill="#FFFFFF" />
          <circle cx="78" cy="56" r="1.9" fill="#FFFFFF" />
        </>
      )}
      {/* mũi */}
      <path d="M56.5 66h7l-3.5 4Z" fill="#0B2233" />
      {/* miệng theo mood */}
      {mood === 'cheer' ? (
        <path d="M50 72q10 10 20 0q-2 10-10 10t-10-10Z" fill="#0B2233" />
      ) : mood === 'sad' ? (
        <path d="M51 79q9-6 18 0" stroke="#0B2233" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      ) : mood === 'sleep' ? (
        <circle cx="60" cy="75" r="3.4" fill="#0B2233" />
      ) : mood === 'think' ? (
        <path d="M53 76h14" stroke="#0B2233" strokeWidth="3.5" strokeLinecap="round" />
      ) : (
        <path d="M50 71q10 9 20 0" stroke="#0B2233" strokeWidth="4" fill="none" strokeLinecap="round" />
      )}
      {/* khăn quàng sky theo spec §4.1 (web bổ sung, mobile chưa có) */}
      <path d="M28 92q32 12 64 0l0 8q-32 12-64 0Z" fill={scarf} />
      <path d="M78 98l10 0-2 16-10-2Z" fill={scarfDeep} />
      {/* tay */}
      <ellipse cx="24" cy="82" rx="7" ry="10" fill={deep} transform="rotate(18 24 82)" />
      <ellipse cx="96" cy="82" rx="7" ry="10" fill={deep} transform="rotate(-18 96 82)" />
      {/* chân */}
      <ellipse cx="44" cy="107" rx="10" ry="5.5" fill={deep} />
      <ellipse cx="76" cy="107" rx="10" ry="5.5" fill={deep} />
      {/* sao nhỏ trên đầu (accessory mặc định phía mobile) */}
      <path
        d="M60 14l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7L60 14Z"
        fill="#FFC531"
        stroke="#B45309"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Bong bóng thoại của mascot. */
export function MascotBubble({
  mood = 'happy',
  variant = 'coral',
  children,
  mascotClassName = 'size-20',
  className,
}: {
  mood?: MascotMood;
  variant?: keyof typeof BODY;
  children: React.ReactNode;
  mascotClassName?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex items-end gap-3', className)}>
      <Mascot mood={mood} variant={variant} className={cn('ec-bob', mascotClassName)} />
      <div className="relative mb-3 max-w-md rounded-3xl rounded-bl-md border border-night-600 bg-night-800/95 px-4 py-3 shadow-[var(--shadow-pop)]">
        {children}
      </div>
    </div>
  );
}

/** Chọn màu thú cưng theo mã/loại từ API để mỗi pet có nhận diện riêng. */
export function petVariant(seed: string | undefined): keyof typeof BODY {
  const keys = Object.keys(BODY) as (keyof typeof BODY)[];
  if (!seed) return 'coral';
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return keys[hash % keys.length] ?? 'coral';
}
