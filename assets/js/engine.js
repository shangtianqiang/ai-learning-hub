/* ============================================================
 * engine.js — 推荐 / 检索 / 练习组卷 / 统计计算
 * ============================================================ */

const Engine = {
  /* ---------------- 全文检索 ---------------- */
  search(query, limit = 8) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return { courses: [], lessons: [] };

    const hit = (text) => (text || '').toLowerCase().includes(q);
    const scored = [];

    ALL_LESSONS.forEach(l => {
      let score = 0;
      if (hit(l.title)) score += 10;
      if (hit(l.summary)) score += 5;
      if (hit(l.courseTitle)) score += 4;
      if (hit(l.chapterTitle)) score += 3;
      if (hit(l.catName)) score += 2;
      if ((l.points || []).some(p => hit(p))) score += 3;
      if ((l.sections || []).some(s => hit(s.h) || hit(s.p) || (s.list || []).some(x => hit(x)))) score += 1;
      if (score > 0) scored.push({ lesson: l, score });
    });

    scored.sort((a, b) => b.score - a.score || a.lesson.order - b.lesson.order);
    const lessons = scored.slice(0, limit).map(x => x.lesson);

    const courses = COURSES.filter(c =>
      hit(c.title) || hit(c.sub) || hit(c.level) ||
      c.tags.some(t => hit(t)) ||
      hit(CATEGORY_MAP[c.cat].name)
    ).slice(0, 4);

    return { courses, lessons };
  },

  /* ---------------- 能力测评 → 路径推荐 ---------------- */
  recommend(answers) {
    const scores = answers.map((optIdx, qi) => {
      const opt = ASSESSMENT[qi] && ASSESSMENT[qi].options[optIdx];
      return opt ? opt.score : 0;
    });
    const maxFirst3 = ASSESSMENT.slice(0, 3).reduce((a, q) => a + Math.max(...q.options.map(o => o.score)), 0);
    const base = scores.slice(0, 3).reduce((a, b) => a + b, 0);
    const ratio = maxFirst3 ? base / maxFirst3 : 0;

    // 学习意图优先（第 4 题）
    const intentOpt = ASSESSMENT[3].options[answers[3]] || ASSESSMENT[3].options[0];
    let pathId = intentOpt.path || 'literacy';

    // 编程与数学基础都很弱时，技术路径先走通识，避免劝退
    const coding = scores[1] || 0;
    const math = scores[2] || 0;
    let advice = '';
    if (['ml', 'llm', 'agent-dev'].includes(pathId) && coding === 0 && ratio < 0.3) {
      pathId = 'literacy';
      advice = '你的目标偏技术方向，但当前还没有编程基础。建议先补齐 AI 通识与提示工程，再进入技术路径，学习曲线会平缓很多。';
    } else if ((pathId === 'llm' || pathId === 'agent-dev') && coding <= 1) {
      advice = '这条路径需要调用 API 与处理数据，建议同步补一点 Python 基础，遇到代码环节不要跳过。';
    } else if (ratio >= 0.8) {
      advice = '你的基础已经不错，可以跳过入门章节，直接从课程的中后段开始，把时间花在动手与项目复盘上。';
    } else {
      advice = '按推荐路径顺序推进即可，每完成一节课就做一次小测验，比一次性刷完更有效。';
    }

    const levelMap = [
      { max: 0.2, level: 'L1', levelName: '初探者' },
      { max: 0.6, level: 'L2', levelName: '学习者' },
      { max: 1.01, level: 'L3', levelName: '实践者' }
    ];
    const lv = levelMap.find(x => ratio < x.max) || levelMap[levelMap.length - 1];

    // 每周投入时间影响建议周期
    const pace = (ASSESSMENT[4].options[answers[4]] || {}).pace || 2;
    const path = PATHS.find(p => p.id === pathId) || PATHS[0];
    const perWeek = { 1: 5, 2: 10, 3: 15, 4: 25 }[pace];
    const weeks = Math.ceil(path.lessonCount / perWeek);

    // 学习方式影响起始课与练习安排（第 6 题）
    const style = (ASSESSMENT[5].options[answers[5]] || {}).style || 'theory';
    const styleTip = {
      theory: '按顺序先学概念课，每章学完再用实践课验证理解。',
      hands: '从路径里的第一节实践课开始，遇到不懂的概念再回到前面的课时补。',
      case: '概念课快速过一遍，把时间留给实践课，照着步骤完整复现一次。',
      system: '一次只学一门课，学完立刻做结课测验，通过后再进入下一门。'
    }[style];

    return {
      pathId,
      path,
      level: lv.level,
      levelName: lv.levelName,
      ratio,
      weeks,
      perWeek,
      advice,
      styleTip,
      start: this.startLesson(path, answers)
    };
  },

  /* ---------------- 练习组卷 ---------------- */
  allQuestions(catId) {
    const pool = [];
    const byCat = catId && catId !== 'all';
    ALL_LESSONS.forEach(l => {
      if (byCat && l.cat !== catId) return;
      l.quiz.forEach((q, qi) => {
        pool.push({
          qid: `${l.id}#${qi}`,
          lessonId: l.id,
          lessonTitle: l.title,
          cat: l.cat,
          catName: l.catName,
          catColor: l.catColor,
          question: q.q,
          options: q.options,
          answer: q.answer,
          explain: q.explain
        });
      });
    });
    return pool;
  },

  shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },

  buildPractice(catId, n = 10) {
    return this.shuffle(this.allQuestions(catId)).slice(0, n);
  },

  buildExam(slug, n = 8) {
    const pool = [];
    getCourseLessons(slug).forEach(l => {
      l.quiz.forEach((q, qi) => {
        pool.push({
          qid: `${l.id}#${qi}`,
          lessonId: l.id,
          lessonTitle: l.title,
          cat: l.cat,
          catName: l.catName,
          catColor: l.catColor,
          question: q.q,
          options: q.options,
          answer: q.answer,
          explain: q.explain
        });
      });
    });
    return this.shuffle(pool).slice(0, Math.min(n, pool.length));
  },

  /* ---------------- 统计 ---------------- */
  categoryMastery() {
    return CATEGORIES.map(c => {
      const lessons = ALL_LESSONS.filter(l => l.cat === c.id);
      const done = lessons.filter(l => Store.isDone(l.id)).length;
      const scores = lessons
        .map(l => Store.rec(l.id))
        .filter(r => r && r.total > 0)
        .map(r => r.score / r.total);
      const accuracy = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 100) : 0;
      const coverage = lessons.length ? done / lessons.length : 0;
      // 掌握度 = 覆盖率 70% + 测验正确率 30%；没有测验数据时按覆盖率计，
      // 避免「全部学完但没有做测验」被压到 70% 上限
      const accuracyPart = scores.length ? accuracy / 100 : coverage;
      const mastery = Math.round((coverage * 0.7 + accuracyPart * 0.3) * 100);
      return { ...c, done, total: lessons.length, accuracy, quizCount: scores.length, mastery };
    });
  },

  recentLessons(n = 5) {
    return ALL_LESSONS
      .map(l => ({ lesson: l, rec: Store.rec(l.id) }))
      .filter(x => x.rec && x.rec.at)
      .sort((a, b) => new Date(b.rec.at) - new Date(a.rec.at))
      .slice(0, n);
  },

  related(lesson, n = 3) {
    return ALL_LESSONS
      .filter(l => l.cat === lesson.cat && l.id !== lesson.id)
      .sort((a, b) => {
        const sa = (a.courseSlug === lesson.courseSlug ? 2 : 0) + (Math.abs(a.order - lesson.order) < 6 ? 1 : 0);
        const sb = (b.courseSlug === lesson.courseSlug ? 2 : 0) + (Math.abs(b.order - lesson.order) < 6 ? 1 : 0);
        return sb - sa;
      })
      .slice(0, n);
  },

  /* 路径的起始课：偏好「直接上手」的人从第一节实践课开始，其余按顺序 */
  startLesson(path, answers) {
    const seq = path.courses.flatMap(slug => getCourseLessons(slug));
    const styleOpt = ASSESSMENT[5].options[(answers || [])[5]];
    if (styleOpt && styleOpt.style === 'hands' && !seq.some(l => Store.isDone(l.id))) {
      const hands = seq.find(l => l.type === '实践');
      if (hands) return hands;
    }
    return seq.find(l => !Store.isDone(l.id)) || seq[0];
  },

  /* 下一节：已选路径时只在路径内推进；路径学完后再回到全部课程 */
  nextLesson() {
    const prof = Store.state.profile;
    const path = PATHS.find(p => p.id === prof.pathId);
    const seq = path ? path.courses.flatMap(slug => getCourseLessons(slug)) : ALL_LESSONS;
    const undone = l => !Store.isDone(l.id);

    const i = seq.findIndex(l => l.id === Store.state.lastLesson);
    if (i >= 0) {
      const after = seq.slice(i + 1).find(undone);
      if (after) return after;
    }
    if (path && seq.some(undone)) return this.startLesson(path, prof.answers);
    return seq.find(undone) || ALL_LESSONS.find(undone) || ALL_LESSONS[0];
  },

  /* ---------------- 展示辅助 ---------------- */
  gradeText(score, total) {
    const pct = total ? score / total : 0;
    if (pct === 1) return { label: '全对，掌握扎实', color: '#1c7a4d' };
    if (pct >= 0.8) return { label: '表现不错，可继续', color: '#1c7a4d' };
    if (pct >= 0.6) return { label: '基本理解，建议复习', color: '#a83a00' };
    return { label: '还需巩固，回看正文', color: '#b3352c' };
  },

  heatmap(weeks = 14) {
    const act = Store.state.activity;
    const days = [];
    const end = new Date();
    // 对齐到本周日
    const endDay = new Date(end);
    const dow = endDay.getDay(); // 0 周日
    endDay.setDate(endDay.getDate() + (6 - dow));
    const start = new Date(endDay);
    start.setDate(start.getDate() - (weeks * 7 - 1));

    for (let i = 0; i < weeks * 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = todayStr(d);
      days.push({ date: key, count: act[key] || 0, isFuture: d > end });
    }
    const max = Math.max(1, ...days.map(d => d.count));
    days.forEach(d => {
      d.level = d.count === 0 ? 0 : Math.min(4, Math.ceil(d.count / max * 4));
    });
    return { days, weeks, max };
  }
};
