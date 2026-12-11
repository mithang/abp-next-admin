import { cn } from '@/lib/utils';

/**
 * Mascot "Miu Miu" — sinh vật biển đêm sao vẽ bằng SVG thuần (không asset ngoài).
 * Dùng ở home, lesson feedback, empty/error, login, kết quả.
 * mood: happy | cheer | sad | sleep | think
 */
export type MascotMood = 'happy' | 'cheer' | 'sad' | 'sleep' | 'think';

const BODY: Record<string, [string, string]> = {
  aqua: ['#38bdf8', '#0ea5e9'],
  mint: ['#34d399', '#059669'],
  violet: ['#a78bfa', '#7c3aed'],
  coral: ['#fb923c', '#ea580c'],
  rose: ['#fb7185', '#e11d48'],
  gold: ['#fcd34d', '#d97706'],
};

export function Mascot({
  mood = 'happy',
  variant = 'aqua',
  className,
  title,
}: {
  mood?: MascotMood;
  variant?: keyof typeof BODY;
  className?: string;
  title?: string;
}) {
  const [light, deep] = BODY[variant] ?? ['#38bdf8', '#0ea5e9'];
  const uid = `${variant}-${mood}`;
  return (
    <svg
      viewBox="0 0 200 190"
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
        <radialGradient id={`belly-${uid}`} cx="0.5" cy="0.35" r="0.8">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#dbeafe" stopOpacity="0.85" />
        </radialGradient>
      </defs>

      {/* vây / tai */}
      <path d="M38 78 Q8 62 14 34 Q40 38 52 62 Z" fill={deep} opacity="0.9" />
      <path d="M162 78 Q192 62 186 34 Q160 38 148 62 Z" fill={deep} opacity="0.9" />
      {/* ăng-ten sao */}
      <path d="M100 34 Q100 16 112 10" stroke={deep} strokeWidth="6" fill="none" strokeLinecap="round" />
      <path
        d="M118 2 l3.2 7.4 8 .8 -6 5.4 1.8 7.8 -7 -4.2 -7 4.2 1.8-7.8 -6-5.4 8-.8 Z"
        fill="#fcd34d"
        stroke="#d97706"
        strokeWidth="1.5"
      />
      {/* thân */}
      <path
        d="M100 30 C142 30 168 62 168 104 C168 148 140 176 100 176 C60 176 32 148 32 104 C32 62 58 30 100 30 Z"
        fill={`url(#body-${uid})`}
      />
      {/* đốm sáng */}
      <circle cx="58" cy="72" r="5" fill="#fff" opacity="0.35" />
      <circle cx="146" cy="88" r="4" fill="#fff" opacity="0.3" />
      <circle cx="132" cy="52" r="3" fill="#fff" opacity="0.4" />
      {/* bụng */}
      <ellipse cx="100" cy="140" rx="40" ry="32" fill={`url(#belly-${uid})`} />
      {/* tay */}
      {mood === 'cheer' ? (
        <>
          <path d="M36 118 Q14 104 16 82" stroke={deep} strokeWidth="13" fill="none" strokeLinecap="round" />
          <path d="M164 118 Q186 104 184 82" stroke={deep} strokeWidth="13" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M36 122 Q20 132 24 148" stroke={deep} strokeWidth="13" fill="none" strokeLinecap="round" />
          <path d="M164 122 Q180 132 176 148" stroke={deep} strokeWidth="13" fill="none" strokeLinecap="round" />
        </>
      )}
      {/* má hồng */}
      <ellipse cx="56" cy="112" rx="11" ry="7" fill="#fda4af" opacity="0.75" />
      <ellipse cx="144" cy="112" rx="11" ry="7" fill="#fda4af" opacity="0.75" />
      {/* mắt theo mood */}
      {mood === 'sleep' ? (
        <>
          <path d="M58 96 Q70 104 82 96" stroke="#0b1020" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M118 96 Q130 104 142 96" stroke="#0b1020" strokeWidth="5" fill="none" strokeLinecap="round" />
          <text x="152" y="52" fontSize="26" fontWeight="900" fill="#93a3d4">z</text>
          <text x="166" y="34" fontSize="19" fontWeight="900" fill="#93a3d4">z</text>
        </>
      ) : mood === 'cheer' ? (
        <>
          <path d="M56 100 Q70 84 84 100" stroke="#0b1020" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M116 100 Q130 84 144 100" stroke="#0b1020" strokeWidth="6" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="70" cy="94" rx="10" ry={mood === 'sad' ? 9 : 13} fill="#0b1020" />
          <ellipse cx="130" cy="94" rx="10" ry={mood === 'sad' ? 9 : 13} fill="#0b1020" />
          <circle cx="74" cy="88" r="3.6" fill="#fff" />
          <circle cx="134" cy="88" r="3.6" fill="#fff" />
          {mood === 'sad' ? (
            <>
              <path d="M56 74 L82 82" stroke="#0b1020" strokeWidth="5" strokeLinecap="round" />
              <path d="M144 74 L118 82" stroke="#0b1020" strokeWidth="5" strokeLinecap="round" />
            </>
          ) : null}
          {mood === 'think' ? (
            <path d="M56 76 Q70 68 84 76" stroke="#0b1020" strokeWidth="5" fill="none" strokeLinecap="round" />
          ) : null}
        </>
      )}
      {/* miệng */}
      {mood === 'cheer' ? (
        <path d="M82 116 Q100 140 118 116 Q100 126 82 116 Z" fill="#7f1d1d" />
      ) : mood === 'sad' ? (
        <path d="M86 128 Q100 116 114 128" stroke="#0b1020" strokeWidth="5" fill="none" strokeLinecap="round" />
      ) : mood === 'sleep' ? (
        <circle cx="100" cy="120" r="6" fill="#0b1020" opacity="0.8" />
      ) : mood === 'think' ? (
        <path d="M88 122 Q100 118 112 122" stroke="#0b1020" strokeWidth="5" fill="none" strokeLinecap="round" />
      ) : (
        <path d="M84 114 Q100 130 116 114" stroke="#0b1020" strokeWidth="5.5" fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
}

/** Bong bóng thoại của mascot. */
export function MascotBubble({
  mood = 'happy',
  variant = 'aqua',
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
  if (!seed) return 'aqua';
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return keys[hash % keys.length] ?? 'aqua';
}
