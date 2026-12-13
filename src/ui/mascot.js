/**
 * [INPUT]: 无外部依赖；动画类名 dudu-* 由 styles.css 提供
 * [OUTPUT]: 导出 mascotSVG(mood, size) 与 MASCOT_LINES 台词表
 * [POS]: ui 层吉祥物"嘟嘟"的唯一渲染器。首页、学习页、答题反馈、结算弹窗与引导调用它。assets/icons/icon.svg 是它 happy 表情的静态副本。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const BODY = '#FF4F17';
const BODY_LIGHT = '#FF8A5C';
const GLASS = '#1A1F29';

// 眼睛位于挡风玻璃内：左眼 (49,31)，右眼 (71,31)
const EYES = {
  happy: `
    <g class="dudu-eyes">
      <ellipse cx="49" cy="31" rx="7" ry="8" fill="#fff"/><ellipse cx="71" cy="31" rx="7" ry="8" fill="#fff"/>
      <circle cx="50" cy="32" r="4" fill="${GLASS}"/><circle cx="72" cy="32" r="4" fill="${GLASS}"/>
      <circle cx="51.5" cy="30" r="1.5" fill="#fff"/><circle cx="73.5" cy="30" r="1.5" fill="#fff"/>
    </g>`,
  cheer: `
    <g class="dudu-eyes" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round">
      <path d="M43 34 Q49 25 55 34"/><path d="M65 34 Q71 25 77 34"/>
    </g>`,
  oops: `
    <g class="dudu-eyes">
      <ellipse cx="49" cy="32" rx="7" ry="8" fill="#fff"/><ellipse cx="71" cy="32" rx="7" ry="8" fill="#fff"/>
      <circle cx="48" cy="29" r="4" fill="${GLASS}"/><circle cx="70" cy="29" r="4" fill="${GLASS}"/>
      <path d="M42 21 L55 24 M78 21 L65 24" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
    </g>`
};

const MOUTHS = {
  happy: `<path d="M50 72 Q60 81 70 72" fill="none" stroke="${GLASS}" stroke-width="3.6" stroke-linecap="round"/>`,
  cheer: `<path d="M47 70 Q60 88 73 70 Z" fill="${GLASS}"/><path d="M53 78 Q60 84 67 78 Q60 74 53 78Z" fill="#FF8FA3"/>`,
  oops: `<path d="M53 77 Q60 72 67 77" fill="none" stroke="${GLASS}" stroke-width="3.4" stroke-linecap="round"/>`
};

export function mascotSVG(mood = 'happy', size = 96) {
  const m = EYES[mood] ? mood : 'happy';
  return `
<svg class="dudu dudu-${m}" width="${size}" height="${Math.round(size * 0.92)}" viewBox="0 0 120 110" aria-hidden="true">
  <ellipse cx="60" cy="104" rx="42" ry="5" fill="#000" opacity="0.14"/>
  <g class="dudu-bob">
    <rect x="18" y="80" width="18" height="21" rx="6" fill="${GLASS}"/>
    <rect x="84" y="80" width="18" height="21" rx="6" fill="${GLASS}"/>
    <path d="M14 62 Q14 48 26 46 L34 22 Q37 12 48 12 L72 12 Q83 12 86 22 L94 46 Q106 48 106 62 L106 84 Q106 92 98 92 L22 92 Q14 92 14 84 Z" fill="${BODY}"/>
    <path d="M22 50 Q60 44 98 50 L98 56 Q60 50 22 56 Z" fill="${BODY_LIGHT}" opacity="0.55"/>
    <path d="M38 20 Q40 16 46 16 L74 16 Q80 16 82 20 L88 44 L32 44 Z" fill="${GLASS}"/>
    <path d="M42 19 L52 19 L44 40 L37 40 Z" fill="#fff" opacity="0.12"/>
    ${EYES[m]}
    <circle cx="28" cy="63" r="7.5" fill="#FFF3C4" stroke="#fff" stroke-width="2"/>
    <circle cx="92" cy="63" r="7.5" fill="#FFF3C4" stroke="#fff" stroke-width="2"/>
    <ellipse cx="38" cy="74" rx="5" ry="3" fill="#FF8FA3" opacity="0.7"/>
    <ellipse cx="82" cy="74" rx="5" ry="3" fill="#FF8FA3" opacity="0.7"/>
    ${MOUTHS[m]}
    <circle cx="60" cy="55" r="5" fill="#F59E0B" stroke="#fff" stroke-width="1.6"/>
  </g>
</svg>`;
}

export const MASCOT_LINES = {
  welcome: ['嘟嘟来啦！今天认识新车标吧！', '小车手你好，我们出发吧！'],
  cheer: ['太棒啦！', '答对啦！', '小车神！'],
  oops: ['再看看哦', '差一点点！'],
  reveal: ['嘟嘟告诉你，是这个！']
};
