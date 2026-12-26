/* ============================================================
 * honors.js — 等级徽章与荣誉墙
 * 负责：徽章图形 / 点亮条件 / 点亮记录与新徽章检测
 * 所有徽章都由学习记录推算，不需要额外打点
 * ============================================================ */

/* ---------------- 徽章图标（24 网格，只写路径） ---------------- */
const BADGE_ICONS = {
  sprout: '<path d="M12 20.5v-9"/><path d="M12 15c-4.6 0-7.2-2.4-7.2-7 4.6 0 7.2 2.4 7.2 7z"/><path d="M12 11.5c0-4.6 2.6-7 7.2-7 0 4.6-2.6 7-7.2 7z"/>',
  book: '<path d="M12 6.5C10 5 7.2 4.4 3.5 4.5v13.8c3.7-.1 6.5.5 8.5 2 2-1.5 4.8-2.1 8.5-2V4.5C16.8 4.4 14 5 12 6.5z"/><path d="M12 6.5v13.8"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  peak: '<path d="M2.5 20 10 8.5l4 6 2-2.8L21.5 20z"/><path d="M10 8.5V2.8l4.2 1.7L10 6.3"/>',
  crown: '<path d="M3.5 8.5 7.8 12 12 5l4.2 7 4.3-3.5L18.8 18H5.2z"/><path d="M5.5 21h13"/>',
  flag: '<path d="M6 21V4"/><path d="M6 4.5c4-2 7.5 2 12.5 0v9c-5 2-8.5-2-12.5 0"/>',
  flame: '<path d="M12 2.8c.6 3.6 6 5.8 6 11.2a6 6 0 0 1-12 0c0-2.4 1.1-4 2.4-5.4.2 1.7.9 2.7 2 3.2C10 8.6 10.3 5.5 12 2.8z"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  repair: '<path d="M20.5 12A8.5 8.5 0 1 1 12 3.5c2.4 0 4.6 1 6.3 2.6l2.2 2.2"/><path d="M20.5 4.3v4h-4"/><path d="m8.3 12.7 2.1 2.1 3.6-4"/>',
  pen: '<path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z"/><path d="m14.5 6 3.5 3.5"/>',
  route: '<circle cx="6" cy="18" r="2.4"/><circle cx="18" cy="6" r="2.4"/><path d="M8.4 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.6"/>'
};

/* ---------------- 等级徽章：外形、颜色、图标、星数逐级变化 ---------------- */
const LEVEL_BADGES = {
  L1: { shape: 'circle',  color: '#74808c', icon: 'sprout', stars: 1 },
  L2: { shape: 'shield',  color: '#9c6237', icon: 'book',   stars: 2 },
  L3: { shape: 'hexagon', color: '#1a1a1a', icon: 'wrench', stars: 3 },
  L4: { shape: 'laurel',  color: '#454f8e', icon: 'peak',   stars: 4 },
  L5: { shape: 'rosette', color: '#a97b26', icon: 'crown',  stars: 5 }
};

const BADGE_OFF = { fill: '#f3f3f6', line: '#cfd0d8' };

function polar(cx, cy, r, deg) {
  const a = deg * Math.PI / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

/* 以 (48,48) 为中心、按比例 k 生成外形路径 */
function badgeOutline(shape, k) {
  const p = (x, y) => `${(48 + (x - 48) * k).toFixed(1)} ${(48 + (y - 48) * k).toFixed(1)}`;
  const circle = r => `M${p(48 - r, 48)}A${r * k} ${r * k} 0 1 1 ${p(48 + r, 48)}A${r * k} ${r * k} 0 1 1 ${p(48 - r, 48)}Z`;
  if (shape === 'shield') return `M${p(48, 7)}C${p(58, 14)} ${p(70, 17)} ${p(83, 17)}V${(48 + 0 * k).toFixed(1)}C${p(83, 68)} ${p(68, 82)} ${p(48, 90)}C${p(28, 82)} ${p(13, 68)} ${p(13, 48)}V${(48 - 31 * k).toFixed(1)}C${p(26, 17)} ${p(38, 14)} ${p(48, 7)}Z`;
  if (shape === 'hexagon') return `M${p(48, 6)}L${p(84, 27)}V${(48 + 21 * k).toFixed(1)}L${p(48, 90)}L${p(12, 69)}V${(48 - 21 * k).toFixed(1)}Z`;
  if (shape === 'laurel') {
    return `M${Array.from({ length: 8 }, (_, i) => p(...polar(48, 48, 32, 22.5 + i * 45))).join('L')}Z`;
  }
  if (shape === 'rosette') {
    const pts = [];
    for (let i = 0; i < 32; i++) {
      const [x, y] = polar(48, 44, i % 2 ? 36.5 : 41, i * 360 / 32 - 90);
      pts.push(p(x, y));
    }
    return `M${pts.join('L')}Z`;
  }
  if (shape === 'tile') return `M${p(26, 12)}H${(48 + 22 * k).toFixed(1)}Q${p(84, 12)} ${p(84, 26)}V${(48 + 22 * k).toFixed(1)}Q${p(84, 84)} ${p(70, 84)}H${(48 - 22 * k).toFixed(1)}Q${p(12, 84)} ${p(12, 70)}V${(48 - 22 * k).toFixed(1)}Q${p(12, 12)} ${p(26, 12)}Z`;
  return circle(shape === 'medal' ? 36 : 41);
}

/* 桂枝：左右各一根弧形枝条，叶片成对长在枝条上，末端一片 */
function laurelLeaves(color) {
  const R = 38.5;
  const at = d => polar(48, 48, R, d).map(v => v.toFixed(1));
  const leaf = (deg, rot, k) => `<path d="M0 0C3-3.6 8.5-3.6 12 0 8.5 3.6 3 3.6 0 0Z" transform="translate(${at(deg).join(' ')}) rotate(${rot}) scale(${k})"/>`;
  let half = `<path d="M${at(96).join(' ')}A${R} ${R} 0 0 1 ${at(226).join(' ')}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>`;
  [108, 132, 156, 180, 204].forEach(d => { half += leaf(d, d + 58, 1) + leaf(d + 6, d + 126, .62); });
  half += leaf(224, 224 + 84, .95);
  return `<g fill="${color}">${half}<g transform="matrix(-1 0 0 1 96 0)">${half}</g></g>`;
}

/* 生成徽章 SVG。小尺寸（<44）去掉星星和内圈，只留外形、颜色、图标 */
function badgeSvg(b, { size = 64, lit = true, pct = 0 } = {}) {
  const small = size < 44;
  const color = lit ? b.color : BADGE_OFF.fill;
  const line = lit ? b.color : BADGE_OFF.line;
  const mark = lit ? '#fff' : b.color;
  const cy = b.shape === 'rosette' ? 44 : 48;
  const stars = !small && b.stars ? b.stars : 0;
  const icon = b.iconSvg || BADGE_ICONS[b.icon] || '';
  const num = small ? 0 : b.num;
  const is = small ? 46 : b.shape === 'laurel' ? 28 : num ? 32 : b.shape === 'circle' ? 40 : stars ? 34 : 42;
  const iy = cy - is / 2 - (b.shape === 'laurel' && stars ? 7 : num ? 9 : stars ? 7 : 0);

  let behind = '';
  if (b.shape === 'laurel') behind = laurelLeaves(lit ? '#8f97c9' : BADGE_OFF.line);
  if (b.shape === 'rosette') {
    const rb = lit ? '#7d5a1a' : BADGE_OFF.line;
    behind = `<path d="M29 70 22 94l11-4 7 6 6-22zM67 70l7 24-11-4-7 6-6-22z" fill="${rb}"/>`;
  }
  if (b.shape === 'medal' && !lit && pct > 0) {
    const c = 2 * Math.PI * 43;
    behind = `<circle cx="48" cy="48" r="43" fill="none" stroke="#e2e3e9" stroke-width="4"/>
      <circle cx="48" cy="48" r="43" fill="none" stroke="${b.color}" stroke-width="4" stroke-linecap="round"
        stroke-dasharray="${(c * pct / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 48 48)"/>`;
  }
  if (b.shape === 'medal' && lit) behind = `<circle cx="48" cy="48" r="43" fill="none" stroke="${b.color}" stroke-width="3" stroke-opacity=".45"/>`;

  const starPath = 'M0-4.6 1.35-1.5 4.6-1.2 2.15 1 2.9 4.3 0 2.55-2.9 4.3-2.15 1-4.6-1.2-1.35-1.5Z';
  const sy = { laurel: 63, rosette: 64, shield: 67 }[b.shape] || 69;
  const gap = { laurel: 8, rosette: 8.2 }[b.shape] || 11;
  const starRow = Array.from({ length: stars }, (_, i) =>
    `<path d="${starPath}" transform="translate(${48 + (i - (stars - 1) / 2) * gap} ${sy}) scale(${stars > 3 ? .78 : 1})" fill="${lit ? '#ffe3a0' : BADGE_OFF.line}"/>`).join('');

  return `<svg class="badge-svg" width="${size}" height="${size}" viewBox="0 0 96 96" aria-hidden="true">
    ${behind}
    <path d="${badgeOutline(b.shape, 1)}" fill="${color}" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/>
    ${small ? '' : `<path d="${badgeOutline(b.shape, .87)}" fill="none" stroke="${lit ? '#fff' : BADGE_OFF.line}" stroke-opacity="${lit ? .42 : 1}" stroke-width="1.3" stroke-linejoin="round"${b.shape === 'rosette' ? ' transform="translate(0 -.5)"' : ''}/>`}
    <svg x="${48 - is / 2}" y="${iy}" width="${is}" height="${is}" viewBox="0 0 24 24" fill="none" stroke="${mark}" stroke-width="${small ? 2.2 : 1.8}" stroke-linecap="round" stroke-linejoin="round"${lit ? '' : ' opacity=".5"'}>${icon}</svg>
    ${starRow}
    ${num ? `<text x="48" y="73" text-anchor="middle" font-size="16" font-weight="700" fill="${mark}"${lit ? '' : ' opacity=".6"'}>${b.num}</text>` : ''}
  </svg>`;
}

function levelBadge(level, size, lit = true) {
  return badgeSvg(LEVEL_BADGES[level] || LEVEL_BADGES.L1, { size, lit });
}

/* ---------------- 学习里程碑 ----------------
   sticky：点亮后不再熄灭（例如之后删掉笔记、错题又做错） */
const MILESTONES = [
  { id: 'first',    name: '迈出第一步', desc: '完成第 1 节课',         icon: 'flag',   color: '#4f6475', goal: 1,  unit: '节', value: m => m.done },
  { id: 'streak3',  name: '三日连学',   desc: '连续 3 天完成课时',     icon: 'flame',  color: '#b5642f', goal: 3,  unit: '天', value: m => m.bestStreak },
  { id: 'streak7',  name: '一周不断',   desc: '连续 7 天完成课时',     icon: 'flame',  color: '#b0452c', goal: 7,  unit: '天', value: m => m.bestStreak },
  { id: 'streak21', name: '习惯养成',   desc: '连续 21 天完成课时',    icon: 'flame',  color: '#8c2f3b', goal: 21, unit: '天', value: m => m.bestStreak },
  { id: 'perfect',  name: '满分手感',   desc: '10 节随堂测验拿到满分', icon: 'star',   color: '#a97b26', goal: 10, unit: '节', value: m => m.perfect },
  { id: 'fix',      name: '知错能改',   desc: '重练答对 10 道错题',    icon: 'repair', color: '#1c7a4d', goal: 10, unit: '题', value: m => m.fixed },
  { id: 'notes',    name: '勤做笔记',   desc: '在 5 节课里写下笔记',   icon: 'pen',    color: '#2b5d8a', goal: 5,  unit: '节', value: m => m.notes },
  { id: 'path',     name: '走完一条路', desc: '学完任意一条学习路径',  icon: 'route',  color: '#6e4a7a', goal: 100, unit: '%', value: m => m.pathPct }
];

const Honors = {
  /* 历史最长连续天数。中断后当前连续会清零，但荣誉按历史最好成绩算 */
  bestStreak() {
    const days = Object.keys(Store.state.activity)
      .filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && Store.state.activity[k] > 0)
      .map(k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; })
      .sort((a, b) => a - b);
    let best = 0, run = 0, prev = null;
    days.forEach(d => {
      run = prev !== null && d - prev === 1 ? run + 1 : 1;
      if (run > best) best = run;
      prev = d;
    });
    return best;
  },

  metrics() {
    const recs = ALL_LESSONS.map(l => Store.rec(l.id)).filter(Boolean);
    return {
      done: Store.overall().done,
      bestStreak: this.bestStreak(),
      perfect: recs.filter(r => r.total > 0 && r.score === r.total).length,
      fixed: Store.state.mistakes.filter(m => m.resolved && !m.manual).length,
      notes: recs.filter(r => r.note && r.note.trim()).length,
      pathPct: Math.max(0, ...PATHS.map(p => {
        const g = Store.pathProgress(p.id);
        return g.total ? Math.floor(g.done / g.total * 100) : 0;
      }))
    };
  },

  saved() {
    return Store.state.badges || {};
  },

  /* 全部徽章及当前状态 */
  list() {
    const got = this.saved();
    const cur = LEVEL_RULES.findIndex(r => r.level === Store.level().level);
    const m = this.metrics();

    const levels = LEVEL_RULES.map((r, i) => ({
      id: `lv:${r.level}`, kind: 'level', level: r.level,
      name: `${r.level} ${r.name}`,
      desc: r.min === 0 ? '开始学习即可获得' : `完成 ${r.min} 节课${r.exams ? `，通过${r.exams === COURSES.length ? '全部' : ` ${r.exams} 门`}结课测验` : ''}`,
      art: LEVEL_BADGES[r.level], lit: i <= cur, current: i === cur
    }));

    const courses = COURSES.map(c => {
      const cat = CATEGORY_MAP[c.cat] || {};
      const st = Store.courseStats(c.slug);
      return {
        id: `course:${c.slug}`, kind: 'course', slug: c.slug, name: c.title,
        desc: `通过「${c.title}」结课测验`,
        art: { shape: 'medal', color: cat.badge || '#1a1a1a', iconSvg: (I[cat.icon] || '').replace(/^<svg[^>]*>|<\/svg>$/g, '') },
        lit: Store.isExamPassed(c.slug), done: st.done, total: st.total, pct: st.pct
      };
    });

    const miles = MILESTONES.map(x => {
      const v = Math.min(x.goal, x.value(m));
      return {
        id: `ms:${x.id}`, kind: 'milestone', name: x.name, desc: x.desc,
        art: { shape: 'tile', color: x.color, icon: x.icon, num: x.id.startsWith('streak') ? x.goal : 0 },
        value: v, goal: x.goal, unit: x.unit, pct: Math.round(v / x.goal * 100),
        lit: v >= x.goal || `ms:${x.id}` in got
      };
    });

    return [...levels, ...courses, ...miles].map(b => ({ ...b, at: b.lit ? got[b.id] || '' : '' }));
  },

  /* 最接近点亮的一枚（不含等级，等级另有进度提示） */
  nearest(list) {
    return (list || this.list())
      .filter(b => !b.lit && b.kind !== 'level')
      .sort((a, b) => b.pct - a.pct)[0] || null;
  },

  /* 比对点亮记录，返回新点亮的徽章。
     首次运行（老用户升级或重置之后）只补记，不逐个弹出 */
  sync() {
    const first = !Store.state.badges;
    const got = first ? {} : Store.state.badges;
    const list = this.list();
    const fresh = list.filter(b => b.lit && !(b.id in got));
    if (!first && !fresh.length) return [];
    const now = first ? '' : new Date().toISOString();
    fresh.forEach(b => { got[b.id] = now; });
    Store.state.badges = got;
    // 首次补记时，默认自带的 L1 不算「未查看」
    if (first) Store.state.badgesSeen = 1;
    Store.persist();
    return first ? [] : fresh;
  },

  unseen() {
    return Math.max(0, Object.keys(this.saved()).length - (Store.state.badgesSeen || 0));
  },

  markSeen() {
    const n = Object.keys(this.saved()).length;
    if (Store.state.badgesSeen === n) return;
    Store.state.badgesSeen = n;
    Store.persist();
  }
};
