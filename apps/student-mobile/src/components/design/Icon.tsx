import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from './theme';

/**
 * Bộ icon SVG nhất quán (stroke 2, bo tròn) thay emoji rời rạc.
 * Vẽ tay theo lưới 24x24, không dùng asset/brand bên ngoài.
 */
export type IconName =
  | 'home' | 'map' | 'gamepad' | 'calendar' | 'user' | 'heart' | 'flame' | 'gem'
  | 'star' | 'bolt' | 'lock' | 'check' | 'x' | 'chevronRight' | 'chevronLeft'
  | 'bell' | 'book' | 'mic' | 'pen' | 'trophy' | 'users' | 'swords' | 'headphones'
  | 'puzzle' | 'link' | 'crown' | 'wallet' | 'sparkles' | 'clock' | 'target'
  | 'play' | 'volume' | 'refresh' | 'wifiOff' | 'shield' | 'graduation' | 'gift'
  | 'apple' | 'notebook' | 'cards' | 'chart' | 'flag' | 'message' | 'send'
  | 'logout' | 'globe' | 'qr' | 'plus' | 'minus' | 'eye' | 'timer' | 'medal'
  | 'paw' | 'rocket' | 'swordsAlt' | 'layers' | 'sun' | 'moon' | 'alert'
  | 'share' | 'copy';

const PATHS: Record<IconName, string[]> = {
  home: ['M4 11.5 12 4l8 7.5', 'M6 10v9h12v-9', 'M10 19v-5h4v5'],
  map: ['M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z', 'M9 4v14', 'M15 6v14'],
  gamepad: [
    'M7 8h10a5 5 0 0 1 5 5v1a3.5 3.5 0 0 1-6.2 2.2L14.5 15h-5l-1.3 1.2A3.5 3.5 0 0 1 2 14v-1a5 5 0 0 1 5-5Z',
    'M7.5 11v4M5.5 13h4', 'M16.5 11.5h.01M18.5 14h.01',
  ],
  calendar: ['M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z', 'M4 10h16', 'M8 3v4M16 3v4'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M4.5 20.5a7.5 7.5 0 0 1 15 0'],
  heart: ['M12 20.5S3.5 15.5 3.5 9.3A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 8.5 2.7c0 6.2-8.5 11.2-8.5 11.2Z'],
  flame: ['M12 3c1 3-2 4.5-2 7a2.5 2.5 0 0 0 5 0c0-1-.5-2-1-3 2.5 1.5 4 4 4 6.5A6 6 0 0 1 6 13.5C6 8.5 11 6.5 12 3Z'],
  gem: ['M7 4h10l3.5 5L12 20 3.5 9 7 4Z', 'M3.5 9h17', 'M9.5 4 12 20 14.5 4'],
  star: ['m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z'],
  bolt: ['M13 2.5 4.5 13.5H11L9.5 21.5 19 10h-6.5L13 2.5Z'],
  lock: ['M7 11V8a5 5 0 0 1 10 0v3', 'M5.5 11h13v9.5h-13z', 'M12 15.5v2'],
  check: ['m4.5 12.5 5 5 10-11'],
  x: ['M6 6l12 12M18 6 6 18'],
  chevronRight: ['m9 5 7 7-7 7'],
  chevronLeft: ['m15 5-7 7 7 7'],
  bell: ['M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15L6 16Z', 'M10 21a2.2 2.2 0 0 0 4 0'],
  book: ['M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5v-15Z', 'M5 18V4.5', 'M19 18H6.5A1.5 1.5 0 0 0 5 19.5 1.5 1.5 0 0 0 6.5 21H19v-3Z'],
  mic: ['M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z', 'M5.5 11a6.5 6.5 0 0 0 13 0', 'M12 17.5V21'],
  pen: ['M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z', 'm14.5 6.5 3 3'],
  trophy: ['M8 4h8v5a4 4 0 0 1-8 0V4Z', 'M8 5H4.5a3.5 3.5 0 0 0 3.6 3.5M16 5h3.5a3.5 3.5 0 0 1-3.6 3.5', 'M12 13v3', 'M8.5 20h7M10 16h4l.7 4H9.3L10 16Z'],
  users: ['M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M2.5 20a6.5 6.5 0 0 1 13 0', 'M16 4.6a3.5 3.5 0 0 1 0 6.3', 'M17.5 14.2a6.5 6.5 0 0 1 4 5.8'],
  swords: ['M5 4l9.5 9.5M19 4l-9.5 9.5', 'M5 4l-1 4 3-1M19 4l1 4-3-1', 'M14.5 13.5 19 18M9.5 13.5 5 18', 'M17 15.5 20.5 19M7 15.5 3.5 19'],
  swordsAlt: ['M5 4l9.5 9.5M19 4l-9.5 9.5'],
  headphones: ['M4.5 15v-2.5a7.5 7.5 0 0 1 15 0V15', 'M4.5 14H7v6H4.5zM17 14h2.5v6H17z', 'M19.5 20a3 3 0 0 1-3 1.5H13'],
  puzzle: ['M10 4a2 2 0 1 1 4 0h4v5a2 2 0 1 0 0 4v5h-5a2 2 0 1 1-4 0H5v-5a2 2 0 1 0 0-4V4h5Z'],
  link: ['M10 14a4 4 0 0 0 6 0l3-3a4 4 0 1 0-6-6l-1.5 1.5', 'M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 1 0 6 6L12.5 17.5'],
  crown: ['m3.5 18-1-10 5.5 4L12 5l4 7 5.5-4-1 10h-17Z', 'M4 21h16'],
  wallet: ['M4 7a2 2 0 0 1 2-2h13v3', 'M4 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H6a2 2 0 0 1-2-2Z', 'M16.5 15h.01'],
  sparkles: ['M12 4l1.7 4.3L18 10l-4.3 1.7L12 16l-1.7-4.3L6 10l4.3-1.7L12 4Z', 'M19 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7v5l3.5 2'],
  target: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z', 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z'],
  play: ['M7 4.5v15l13-7.5-13-7.5Z'],
  volume: ['M4 9.5v5h3.5L12 19V5L7.5 9.5H4Z', 'M15.5 9.5a4 4 0 0 1 0 5', 'M18 7a7.5 7.5 0 0 1 0 10'],
  refresh: ['M20 12a8 8 0 1 1-2.3-5.6', 'M20 3.5v4h-4'],
  wifiOff: ['M3 3l18 18', 'M8.5 16.5a5 5 0 0 1 7 0', 'M5 13a10 10 0 0 1 3.2-2.2M12 10c2.7 0 5.2 1 7 3', 'M12 20h.01'],
  shield: ['M12 3 5 5.5v5.5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V5.5L12 3Z', 'm9 11.5 2.2 2.2L15.5 9.5'],
  graduation: ['m12 4 10 4.5-10 4.5L2 8.5 12 4Z', 'M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5', 'M22 8.5V15'],
  gift: ['M4 11h16v9.5H4z', 'M3 7.5h18V11H3z', 'M12 7.5V20.5', 'M12 7.5S8 7.5 7.5 5A2.3 2.3 0 0 1 12 4.5a2.3 2.3 0 0 1 4.5.5C16 7.5 12 7.5 12 7.5Z'],
  apple: ['M12 7.5c-1-2.5.5-4.5 3-5 .3 2.5-1.2 4.5-3 5Z', 'M12 8c-4-2.5-8 .5-7.5 5 .4 4 3.5 8 5.5 8 1 0 1.2-.5 2-.5s1 .5 2 .5c2 0 5.1-4 5.5-8C20 8.5 16 5.5 12 8Z'],
  notebook: ['M6 3.5h13v17H6z', 'M6 3.5A1.5 1.5 0 0 0 4.5 5v14A1.5 1.5 0 0 0 6 20.5', 'M9.5 8h6M9.5 12h6'],
  cards: ['M8 7h11v13H8z', 'M5 4h11v3M5 4v13h3'],
  chart: ['M4 4v16h16', 'M8 16v-5M12 16V8M16 16v-8'],
  flag: ['M5 21V4', 'M5 4.5h12l-2.5 3.5L17 11.5H5'],
  message: ['M4 5h16v11H9l-5 4V5Z', 'M8 9.5h8M8 12.5h5'],
  send: ['m21 3-9.5 9.5', 'M21 3 14 21l-2.5-8.5L3 10 21 3Z'],
  logout: ['M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3', 'm16 17 5-5-5-5', 'M21 12H9'],
  globe: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M3 12h18', 'M12 3c2.5 2.5 3.8 5.5 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3Z'],
  qr: ['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z', 'M14 14h2.5v2.5H14zM20 14v.01M14 20h.01M17.5 17.5H20V20h-2.5z'],
  plus: ['M12 5v14M5 12h14'],
  minus: ['M5 12h14'],
  eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'],
  timer: ['M10 2.5h4', 'M12 6v.01', 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M12 10v3.5l2.5 1.5'],
  medal: ['M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z', 'm8.5 13-2 8 5.5-3 5.5 3-2-8', 'm12 6 .9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2L9.1 8.1l2-.3L12 6Z'],
  paw: ['M12 13.5c3 0 5.5 2.2 5.5 4.7 0 1.7-1.3 2.8-3 2.8-1 0-1.6-.4-2.5-.4s-1.5.4-2.5.4c-1.7 0-3-1.1-3-2.8 0-2.5 2.5-4.7 5.5-4.7Z', 'M5.5 10.5c1 0 1.8 1 1.8 2.2s-.8 2.1-1.8 2.1-1.8-1-1.8-2.1.8-2.2 1.8-2.2ZM18.5 10.5c1 0 1.8 1 1.8 2.2s-.8 2.1-1.8 2.1-1.8-1-1.8-2.1.8-2.2 1.8-2.2ZM9 6.5c1.1 0 2 1.1 2 2.5S10.1 11.5 9 11.5 7 10.4 7 9s.9-2.5 2-2.5ZM15 6.5c1.1 0 2 1.1 2 2.5s-.9 2.5-2 2.5-2-1.1-2-2.5.9-2.5 2-2.5Z'],
  rocket: ['M12 15c5-3.5 7-8.5 7-12-3.5 0-8.5 2-12 7l-2 6 6-2 .9.9Z', 'M5 15c-1.5.5-2.5 2-2.5 4.5C5 19.5 6.5 18.5 7 17', 'M14.5 9.5h.01'],
  layers: ['m12 3.5 9 4.5-9 4.5-9-4.5 9-4.5Z', 'm3.5 12.5 8.5 4.2 8.5-4.2', 'm3.5 16.5 8.5 4.2 8.5-4.2'],
  sun: ['M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z', 'M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19'],
  moon: ['M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z'],
  alert: ['M12 4 2.8 20h18.4L12 4Z', 'M12 10v4.5M12 17.5h.01'],
  share: [
    'M12 15V4', 'm7.5 8 4.5-4.5L16.5 8',
    'M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5',
  ],
  copy: ['M9 9h10.5V20H9z', 'M5 15H4.5V4.5H15V6'],
};

/** Icon đầy (filled) cho tim/sao/lửa/linh thạch trong thanh chỉ số. */
const FILLED: Partial<Record<IconName, string>> = {
  heart: PATHS.heart[0],
  star: PATHS.star[0],
  flame: PATHS.flame[0],
  gem: PATHS.gem[0],
  bolt: PATHS.bolt[0],
  play: PATHS.play[0],
};

export function Icon({
  name,
  size = 22,
  color = colors.text,
  filled = false,
  strokeWidth = 2,
}: {
  name: IconName;
  size?: number;
  color?: string;
  filled?: boolean;
  strokeWidth?: number;
}) {
  const fillPath = filled ? FILLED[name] : undefined;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      {fillPath ? (
        <Path d={fillPath} fill={color} stroke={color} strokeWidth={1} strokeLinejoin="round" />
      ) : (
        PATHS[name].map((d, i) => (
          <Path
            key={i}
            d={d}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))
      )}
    </Svg>
  );
}

export { Circle, Rect };
