/* Chess Coach Android App — Arabic & Turkish with Chess.com Auto-Watcher */
(function () {
  'use strict';

  const H = window.ChessHelpers;
  const EX = window.TacticsExplainer;
  const EXT = window.ChessComExtractor;
  const SVG = window.BoardSvg;
  const I18N = window.CoachI18n;
  const SF = window.MobileStockfish;

  const STORAGE_KEY = 'chess_coach_android_v1';
  const APP_VERSION = '1.0.7';
  const GITHUB_REPO = 'abdurrihevi-coder/chess-coach-android';
  let availableUpdate = null; // { version, url }

  function compareVersions(a, b) {
    const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const da = pa[i] || 0;
      const db = pb[i] || 0;
      if (da !== db) return da > db ? 1 : -1;
    }
    return 0;
  }

  async function checkForAppUpdate(manual = false) {
    try {
      const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' }
      });
      if (!res.ok) {
        if (manual) showToast(tr('لا توجد تحديثات حالياً', 'Şu anda güncelleme yok'));
        return;
      }
      const data = await res.json();
      const latest = String(data.tag_name || '').replace(/^v/i, '').trim();
      if (latest && compareVersions(latest, APP_VERSION) > 0) {
        const apkAsset = Array.isArray(data.assets) ? data.assets.find((a) => /\.apk$/i.test(a.name || '')) : null;
        availableUpdate = {
          version: latest,
          url: (apkAsset && apkAsset.browser_download_url) || data.html_url
        };
        render();
        if (manual) showToast(tr(`يتوفر تحديث جديد: v${latest}`, `Yeni güncelleme var: v${latest}`));
      } else {
        availableUpdate = null;
        if (manual) showToast(tr('أنت تستخدم أحدث إصدار ✅', 'En güncel sürümü kullanıyorsun ✅'));
      }
    } catch (_) {
      if (manual) showToast(tr('تعذر التحقق من التحديثات', 'Güncellemeler kontrol edilemedi'));
    }
  }

  function renderUpdateBanner() {
    if (!availableUpdate) return '';
    return `
      <div class="m-update-banner">
        <div class="m-update-text">${tr(`🎉 يتوفر تحديث جديد للتطبيق (v${availableUpdate.version})`, `🎉 Yeni uygulama güncellemesi mevcut (v${availableUpdate.version})`)}</div>
        <a class="m-btn m-btn-primary" style="text-align:center;text-decoration:none;display:block;padding:9px 12px;" href="${esc(availableUpdate.url)}">${tr('تحميل وتثبيت التحديث', 'Güncellemeyi İndir ve Yükle')}</a>
      </div>
    `;
  }
  const state = {
    language: 'ar',
    username: '',
    depth: 11,
    geminiApiKey: '',
    geminiModel: 'gemini-3.8-flash',
    recentGames: [],
    activeTab: 'home',
    reviewPly: 0,
    showBestArrow: false,
    loading: false,
    progressCur: 0,
    progressTotal: 0,
    report: null
  };

  let toastTimer = null;
  let aiFullSummaryText = '';
  let aiMoveNotes = {};
  // Free-move sandbox state for the Game tab
  let gameSandbox = null; // Chess instance when user moves pieces freely
  let gameSelectedSq = null;
  let gameLegalTargets = [];
  let gameFreeBasePly = null;
  let gameFreeScore = null;
  let gameFreeBestSan = '';
  let gameFreeBestParsed = null;
  let gameFreeReqToken = 0;

  function resetGameSandbox() {
    gameFreeReqToken++;
    SF.cancelEval();
    gameSandbox = null;
    gameSelectedSq = null;
    gameLegalTargets = [];
    gameFreeBasePly = null;
    gameFreeScore = null;
    gameFreeBestSan = '';
    gameFreeBestParsed = null;
  }

  function findPositionInReport(fen) {
    const r = state.report;
    if (!r || !r.ready || !Array.isArray(r.allMoves) || !r.allMoves.length) return null;
    if (fen === r.allMoves[0].fenBefore) {
      return {
        score: r.startDisplayScore,
        bestMoveSan: r.allMoves[0].bestMoveSan || '',
        bestMoveParsed: r.allMoves[0].bestMoveParsed || null
      };
    }
    for (let i = 0; i < r.allMoves.length; i++) {
      if (fen === r.allMoves[i].fenAfter) {
        return {
          score: r.allMoves[i].displayScore,
          bestMoveSan: r.allMoves[i + 1] ? (r.allMoves[i + 1].bestMoveSan || '') : '',
          bestMoveParsed: r.allMoves[i + 1] ? (r.allMoves[i + 1].bestMoveParsed || null) : null
        };
      }
    }
    return null;
  }

  function evalGameSandbox() {
    if (!gameSandbox) return;
    gameFreeReqToken++;
    const myToken = gameFreeReqToken;
    SF.cancelEval();
    const curFen = gameSandbox.fen();

    if (gameSandbox.in_checkmate()) {
      gameFreeScore = { type: 'mate', value: 0, cp: gameSandbox.turn() === 'w' ? -10000 : 10000 };
      gameFreeBestSan = '';
      gameFreeBestParsed = null;
      return;
    }
    if (gameSandbox.in_draw() || gameSandbox.in_stalemate() || gameSandbox.in_threefold_repetition()) {
      gameFreeScore = { type: 'cp', value: 0, cp: 0 };
      gameFreeBestSan = '';
      gameFreeBestParsed = null;
      return;
    }

    const matched = findPositionInReport(curFen);
    if (matched && matched.score) {
      gameFreeScore = matched.score;
      gameFreeBestSan = matched.bestMoveSan;
      gameFreeBestParsed = matched.bestMoveParsed;
      return;
    }

    gameFreeBestParsed = null;
    gameFreeBestSan = '';
    SF.evaluatePosition(curFen, { depth: 15, movetimeMs: 2200 }, (prog) => {
      if (myToken !== gameFreeReqToken || !gameSandbox || gameSandbox.fen() !== curFen) return;
      if (prog.score) gameFreeScore = prog.score;
      if (prog.bestMove) {
        const parsed = H.parseUci(prog.bestMove);
        let san = prog.bestMove;
        try { const tmp = new Chess(curFen); const mv = tmp.move(parsed); if (mv) san = mv.san; } catch (_) {}
        gameFreeBestSan = san;
        gameFreeBestParsed = parsed;
      }
      if (state.activeTab === 'game') render();
    }).then((res) => {
      if (myToken !== gameFreeReqToken || !res || !gameSandbox || gameSandbox.fen() !== curFen) return;
      if (res.score) gameFreeScore = res.score;
      if (res.bestMove) {
        const parsed = H.parseUci(res.bestMove);
        let san = res.bestMove;
        try { const tmp = new Chess(curFen); const mv = tmp.move(parsed); if (mv) san = mv.san; } catch (_) {}
        gameFreeBestSan = san;
        gameFreeBestParsed = parsed;
      }
      if (state.activeTab === 'game') render();
    }).catch(() => {});
  }
  const isTr = () => state.language === 'tr';
  const tr = (ar, tk) => (isTr() ? tk : ar);
  const t = (k, vars) => (I18N ? I18N.t(k, vars) : k);
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const richText = (s) => esc(s).split(/\r?\n/).map((line) => {
    let r = line
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code style="background:#1b1a17;padding:1px 4px;border-radius:4px;font-family:monospace;direction:ltr;display:inline-block;">$1</code>');
    if (/^\s*#{1,4}\s+/.test(r)) {
      return `<div style="font-weight:800;color:#9de060;margin:8px 0 3px;font-size:13.5px;">${r.replace(/^\s*#{1,4}\s+/, '')}</div>`;
    }
    if (/^\s*[\*\-•]\s+/.test(r)) {
      return `<div style="padding-inline-start:10px;margin:2px 0;">• ${r.replace(/^\s*[\*\-•]\s+/, '')}</div>`;
    }
    return r ? `<div>${r}</div>` : '<div style="height:5px;"></div>';
  }).join('');

  function showToast(msg) {
    const el = document.getElementById('m-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (saved.language === 'tr' || saved.language === 'ar') state.language = saved.language;
      if (typeof saved.username === 'string') state.username = saved.username;
      if (Number.isFinite(saved.depth)) state.depth = saved.depth;
      if (typeof saved.geminiApiKey === 'string') state.geminiApiKey = saved.geminiApiKey;
      if (typeof saved.geminiModel === 'string' && saved.geminiModel) state.geminiModel = saved.geminiModel;
    } catch (_) {}
    if (I18N) I18N.setLang(state.language);
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        language: state.language,
        username: state.username,
        depth: state.depth,
        geminiApiKey: state.geminiApiKey,
        geminiModel: state.geminiModel
      }));
    } catch (_) {}
  }

  async function callGeminiCoach(promptText) {
    const key = (state.geminiApiKey || '').trim();
    if (!key) {
      throw new Error(tr('لم يتم إضافة مفتاح Gemini API في الإعدادات بعد.', 'Ayarlar bölümüne henüz Gemini API anahtarı eklenmedi.'));
    }
    let requestedModel = (state.geminiModel || '').trim() || 'gemini-3.8-flash';
    if (requestedModel === 'gemini-2.0-flash') requestedModel = 'gemini-3.8-flash';
    const candidates = [...new Set([requestedModel, 'gemini-3.8-flash', 'gemini-2.5-flash'])];
    let res = null;
    let lastModel = requestedModel;
    for (const m of candidates) {
      lastModel = m;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`;
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: promptText }] }],
          generationConfig: { temperature: 0.5, maxOutputTokens: 4096 }
        })
      });
      if (res.status !== 404) break;
    }
    if (!res || !res.ok) {
      const errText = res ? await res.text().catch(() => '') : '';
      const safeErr = (key ? errText.split(key).join('<redacted>') : errText).slice(0, 180);
      throw new Error(`Gemini API (${res ? res.status : 'ERR'}) ${lastModel}: ${safeErr}`);
    }
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!text) throw new Error(tr('لم يصل رد نصي من الذكاء الاصطناعي', 'Yapay zekadan metin yanıtı alınamadı'));
    return text;
  }

  function buildFullCoachPrompt(report) {
    if (isTr()) {
      const patternCounts = (report.summary?.topPatterns || [])
        .map((p) => `${p.name} (${p.count} kez)`)
        .join(', ') || 'belirgin tekrarlayan hata yok';
      const mistakeLines = report.mistakes.slice(0, 8).map((m) => {
        const phase = m.moveNumber <= 10 ? 'Açılış' : m.moveNumber <= 28 ? 'Oyun ortası' : 'Oyun sonu';
        return `- Hamle ${m.moveNumber} (${phase} - ${m.classification.label}): ${m.bestMoveSan || '?'} yerine ${m.san} | ${m.explanationObj?.headline || ''}`;
      }).join('\n');
      const positiveLines = report.positives.slice(0, 5).map((m) => {
        return `- Hamle ${m.moveNumber} (${m.classification.label}): ${m.san} — ${m.explanationObj?.tags?.join(', ') || ''}`;
      }).join('\n');
      return `Sen profesyonel bir Türkçe satranç koçusun. Hamleleri tek tek tekrarlama; oyuncunun seviyesini teşhis et ve gelişim planı çıkar:\n- Renk: ${report.playerColor === 'w' ? 'Beyaz' : 'Siyah'} | Sonuç: ${report.resultLabel} | Doğruluk: %${report.playerAccuracy.toFixed(1)}\n- Tekrarlayan kalıplar: ${patternCounts}\n- Hatalar:\n${mistakeLines || 'Yok.'}\n- İyi hamleler:\n${positiveLines || 'Dengeli.'}\n\nKısa ve net Türkçe yaz:\n### 1. Bu Oyundaki Güçlü Yönlerin\n### 2. Geliştirmen Gereken Alanlar\n### 3. Pratik Antrenman Planı`;
    }
    const patternCounts = (report.summary?.topPatterns || [])
      .map((p) => `${p.name} (${p.count} مرات)`)
      .join('، ') || 'لا يوجد نمط متكرر واضح';
    const mistakeLines = report.mistakes.slice(0, 8).map((m) => {
      const phase = m.moveNumber <= 10 ? 'الافتتاح' : m.moveNumber <= 28 ? 'وسط اللعب' : 'النهاية';
      return `- النقلة ${m.moveNumber} (${phase} - ${m.classification.label}): لعب ${m.san} بدل ${m.bestMoveSan || '?'} | ${m.explanationObj?.headline || ''}`;
    }).join('\n');
    const positiveLines = report.positives.slice(0, 5).map((m) => {
      return `- النقلة ${m.moveNumber} (${m.classification.label}): ${m.san} — ${m.explanationObj?.tags?.join('، ') || ''}`;
    }).join('\n');
    return `أنت مدرب شطرنج عربي محترف. لا تكرر شرح كل نقلة، بل ركّز على تشخيص مستوى الطالب وخطة تطويره:\n- اللون: ${report.playerColor === 'w' ? 'الأبيض' : 'الأسود'} | النتيجة: ${report.resultLabel} | الدقة: ${report.playerAccuracy.toFixed(1)}%\n- أنماط الأخطاء المتكررة: ${patternCounts}\n- ملخص الأخطاء:\n${mistakeLines || 'لا توجد أخطاء كبيرة.'}\n- أبرز الإيجابيات:\n${positiveLines || 'لعب متوازن.'}\n\nاكتب بالعربية الواضحة والمختصرة:\n### 1. نقاط القوة عندك في هذه المباراة\n### 2. النواحي اللي لازم تطوّر نفسك فيها\n### 3. خطة تدريب عملية لمبارياتك الجاية`;
  }

  function buildSingleMistakePrompt(m, playerColor) {
    if (isTr()) {
      return `Sen profesyonel bir Türkçe satranç koçusun. Bu hamleyi sade ve pratik Türkçe ile açıkla (5-7 satır):\n- Renk: ${playerColor === 'w' ? 'Beyaz' : 'Siyah'}\n- Hamle ${m.moveNumber}: ${m.san} (${m.classification.label})\n- FEN (önce): ${m.fenBefore}\n- Stockfish en iyi: ${m.bestMoveSan || '?'}\n- Değer: ${H.formatEval(m.prevScoreCol)} → ${H.formatEval(m.afterScoreCol)}\n- Ön analiz: ${m.explanationObj?.whyMistake || m.explanationObj?.explanation || ''}\n- Rakip cevabı: ${m.explanationObj?.punishmentText || ''}\n\nAçıkla: 1) Fikir neydi? 2) ${m.bestMoveSan || ''} olsaydı ne olurdu? 3) Kısa altın kural.`;
    }
    return `أنت مدرب شطرنج عربي محترف. اشرح هذه النقلة بأسلوب عربي سهل وعملي (5-7 أسطر):\n- اللون: ${playerColor === 'w' ? 'الأبيض' : 'الأسود'}\n- نقلة ${m.moveNumber}: ${m.san} (${m.classification.label})\n- الوضعية (FEN قبل النقلة): ${m.fenBefore}\n- الأفضل حسب Stockfish: ${m.bestMoveSan || '?'}\n- تحوّل التقييم: ${H.formatEval(m.prevScoreCol)} → ${H.formatEval(m.afterScoreCol)}\n- التحليل المبدئي: ${m.explanationObj?.whyMistake || m.explanationObj?.explanation || ''}\n- رد الخصم: ${m.explanationObj?.punishmentText || ''}\n\nاشرح: 1) ما الفكرة التكتيكية؟ 2) لو لعب ${m.bestMoveSan || ''} ماذا كان سيحدث؟ 3) قاعدة ذهبية سريعة.`;
  }

  function applyChrome() {
    if (I18N) I18N.setLang(state.language);
    document.documentElement.lang = state.language;
    document.documentElement.dir = isTr() ? 'ltr' : 'rtl';
    document.getElementById('m-title').textContent = t('appTitle');
    document.getElementById('m-subtitle').textContent = state.report && state.report.ready
      ? `${state.report.myName} (${state.report.playerColor === 'w' ? t('whiteShort') : t('blackShort')}) ${t('vs')} ${state.report.opponentName}`
      : tr('تحليل مباريات Chess.com بالذكاء الاصطناعي و Stockfish', 'Stockfish ve Yapay Zeka ile Chess.com analizi');
    document.getElementById('m-lang-btn').textContent = isTr() ? 'AR' : 'TR';
    const setBtn = document.getElementById('m-settings-btn');
    if (setBtn) setBtn.classList.toggle('active', state.activeTab === 'settings');
    document.getElementById('nav-home').textContent = tr('الرئيسية', 'Ana Sayfa');
    const navOv = document.getElementById('nav-overview');
    if (navOv) navOv.textContent = tr('الملخص', 'Özet');
    document.getElementById('nav-game').textContent = t('tabGame');
    document.getElementById('nav-mistakes').textContent = tr('الأخطاء', 'Hatalar');
    document.getElementById('nav-positives').textContent = tr('الإيجابيات', 'İyiler');
    document.querySelectorAll('.m-nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.activeTab));
  }

  function computeEvalMetrics(score, flipped) {
    let whitePct = 50;
    if (score) {
      whitePct = score.type === 'mate'
        ? (score.cp >= 0 ? 100 : 0)
        : Math.max(5, Math.min(95, H.cpToWinPercent(score.cp)));
    }
    let barLabel = '0.0';
    if (score) {
      barLabel = score.type === 'mate'
        ? (Math.abs(score.value || 0) === 0 ? 'M' : `M${Math.abs(score.value)}`)
        : (Math.abs(score.cp) / 100).toFixed(1);
    }
    const whiteWinning = !score || score.cp >= 0;
    const topText = !flipped ? (!whiteWinning ? barLabel : '') : (whiteWinning ? barLabel : '');
    const botText = !flipped ? (whiteWinning ? barLabel : '') : (!whiteWinning ? barLabel : '');
    // Horizontal bar: left is bottom player's color when flipped=false (White left, Black right)
    const leftText = !flipped ? (whiteWinning ? barLabel : '') : (!whiteWinning ? barLabel : '');
    const rightText = !flipped ? (!whiteWinning ? barLabel : '') : (whiteWinning ? barLabel : '');
    return { whitePct, barLabel, topText, botText, leftText, rightText };
  }

  function renderEvalBar(score, flipped) {
    const { whitePct, topText, botText } = computeEvalMetrics(score, flipped);
    return `<div class="m-eval-bar ${flipped ? 'flipped' : ''}"><div class="m-eval-text top">${esc(topText)}</div><div class="m-eval-fill" style="height:${whitePct.toFixed(1)}%;"></div><div class="m-eval-text bot">${esc(botText)}</div></div>`;
  }

  function buildPositionsAndMoves(moves) {
    const chess = new Chess();
    const positions = [{ fen: chess.fen(), terminal: false }];
    const moveRecords = [];
    for (let i = 0; i < moves.length; i++) {
      const fenBefore = chess.fen();
      const move = chess.move(moves[i], { sloppy: true });
      if (!move) break;
      const fenAfter = chess.fen();
      let terminal = false, terminalScore = null;
      if (chess.in_checkmate()) { terminal = true; terminalScore = { type: 'mate', value: 0, cp: chess.turn() === 'w' ? -10000 : 10000 }; }
      else if (chess.in_draw() || chess.in_stalemate() || chess.in_threefold_repetition()) { terminal = true; terminalScore = { type: 'cp', value: 0, cp: 0 }; }
      moveRecords.push({ ply: i + 1, moveNumber: Math.floor(i / 2) + 1, color: move.color, san: move.san, uci: move.from + move.to + (move.promotion || ''), from: move.from, to: move.to, piece: move.piece, captured: move.captured || null, promotion: move.promotion || null, isCheck: chess.in_check(), isMate: chess.in_checkmate(), fenBefore, fenAfter });
      positions.push({ fen: fenAfter, terminal, terminalScore });
    }
    return { positions, moveRecords, finalChess: chess };
  }

  function processResults(moveRecords, engineResults, meta, finalChess) {
    const reconciled = engineResults.map((r) => (r && r.score ? { ...r.score } : { type: 'cp', value: 0, cp: 0 }));
    for (let pass = 0; pass < 2; pass++) {
      for (let i = moveRecords.length - 1; i >= 0; i--) {
        const m = moveRecords[i], prevA = engineResults[i], afterA = engineResults[i + 1];
        if (!prevA || !afterA || prevA.terminal || afterA.terminal) continue;
        const pS = reconciled[i], aS = reconciled[i + 1];
        const isBest = !!(prevA.bestMove && m.uci === prevA.bestMove);
        if (!isBest && !(m.color === 'w' && aS.cp > pS.cp) && !(m.color === 'b' && aS.cp < pS.cp)) continue;
        if (prevA.isBound && !afterA.isBound) reconciled[i] = { ...aS };
        else if (!prevA.isBound && afterA.isBound) reconciled[i + 1] = { ...pS };
        else if ((afterA.depth || 0) + 1 >= (prevA.depth || 0)) reconciled[i] = { ...aS };
        else reconciled[i + 1] = { ...pS };
      }
    }
    const allMoves = [], playerMoves = [], accList = [];
    const counts = { brilliant: 0, great: 0, best: 0, book: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
    for (let i = 0; i < moveRecords.length; i++) {
      const m = moveRecords[i], prevAnalysis = engineResults[i], afterAnalysis = engineResults[i + 1];
      if (!prevAnalysis || !afterAnalysis) continue;
      const isBestMove = !!(prevAnalysis.bestMove && m.uci === prevAnalysis.bestMove);
      const prevScoreCol = H.scoreForColor(reconciled[i], m.color);
      const afterScoreCol = H.scoreForColor(reconciled[i + 1], m.color);
      const winDrop = isBestMove ? 0 : Math.max(0, H.cpToWinPercent(prevScoreCol.cp) - H.cpToWinPercent(afterScoreCol.cp));
      let secondGapWinPct = 0;
      if (prevAnalysis.secondScore) {
        secondGapWinPct = Math.max(0, H.cpToWinPercent(H.scoreForColor(prevAnalysis.score, m.color).cp) - H.cpToWinPercent(H.scoreForColor(prevAnalysis.secondScore, m.color).cp));
      }
      const classification = H.classifyMove({ winDrop, isBestMove, prevScoreColor: prevScoreCol, afterScoreColor: afterScoreCol, secondGapWinPct, playedMove: m, fenBefore: m.fenBefore });
      let bestMoveSan = '', bestMoveParsed = null;
      if (prevAnalysis.bestMove) {
        bestMoveParsed = H.parseUci(prevAnalysis.bestMove);
        try { const tmp = new Chess(m.fenBefore); const bm = tmp.move(bestMoveParsed); if (bm) bestMoveSan = bm.san; } catch (_) {}
      }
      const entry = { ...m, prevAnalysis, afterAnalysis, prevDisplayScore: reconciled[i], displayScore: reconciled[i + 1], prevScoreCol, afterScoreCol, winDrop, isBestMove, bestMoveSan, bestMoveParsed, classification, accuracy: classification.key === 'book' ? 100 : H.winDropToAccuracy(winDrop), explanationObj: null };
      if (m.color === meta.playerColor) {
        entry.explanationObj = ['blunder', 'mistake', 'inaccuracy'].includes(classification.key)
          ? EX.explainMistake({ fenBefore: m.fenBefore, playedMove: m, prevAnalysis, afterAnalysis, classification, playerColor: meta.playerColor })
          : EX.explainPositive({ fenBefore: m.fenBefore, playedMove: m, prevAnalysis, afterAnalysis, classification, playerColor: meta.playerColor });
        counts[classification.key] = (counts[classification.key] || 0) + 1;
        accList.push(entry.accuracy);
        playerMoves.push(entry);
      }
      allMoves.push(entry);
    }
    const playerAccuracy = accList.length ? accList.reduce((a, b) => a + b, 0) / accList.length : 0;
    const resultLabel = EXT.computeResultLabel(meta.resultText, meta.playerColor, finalChess);
    const summary = EX.buildGameSummary(playerMoves, playerAccuracy, counts, resultLabel);
    const sev = { blunder: 3, mistake: 2, inaccuracy: 1 };
    return {
      ready: true, ...meta, resultLabel, playerAccuracy, counts, summary, playerMoves, allMoves,
      mistakes: playerMoves.filter((m) => ['blunder', 'mistake', 'inaccuracy'].includes(m.classification.key)).sort((a, b) => (sev[b.classification.key] || 0) - (sev[a.classification.key] || 0) || b.winDrop - a.winDrop),
      positives: playerMoves.filter((m) => ['brilliant', 'great', 'best', 'excellent'].includes(m.classification.key)),
      startDisplayScore: reconciled[0] || { type: 'cp', value: 0, cp: 0 }
    };
  }

  function relocalizeReport() {
    const r = state.report;
    if (!r || !r.ready) return;
    for (const m of r.allMoves) {
      m.classification = { ...m.classification, label: I18N.classLabel(m.classification.key) };
      if (m.color === r.playerColor) {
        m.explanationObj = ['blunder', 'mistake', 'inaccuracy'].includes(m.classification.key)
          ? EX.explainMistake({ fenBefore: m.fenBefore, playedMove: m, prevAnalysis: m.prevAnalysis, afterAnalysis: m.afterAnalysis, classification: m.classification, playerColor: r.playerColor })
          : EX.explainPositive({ fenBefore: m.fenBefore, playedMove: m, prevAnalysis: m.prevAnalysis, afterAnalysis: m.afterAnalysis, classification: m.classification, playerColor: r.playerColor });
      }
    }
    r.resultLabel = EXT.computeResultLabel(r.resultText, r.playerColor, null);
    r.summary = EX.buildGameSummary(r.playerMoves, r.playerAccuracy, r.counts, r.resultLabel);
  }

  async function analyzeGameMeta(meta) {
    const { positions, moveRecords, finalChess } = buildPositionsAndMoves(meta.moves);
    if (moveRecords.length < 2) return showToast(t('pgnInvalidWarn'));
    aiFullSummaryText = '';
    aiMoveNotes = {};
    state.loading = true; state.progressCur = 0; state.progressTotal = positions.length; state.activeTab = 'overview';
    render();
    try {
      const results = await SF.analyzeGame(positions, { depth: state.depth }, (cur, total) => {
        state.progressCur = cur; state.progressTotal = total;
        const pct = total > 0 ? Math.round((cur / total) * 100) : 0;
        const txt = document.getElementById('m-prog-text');
        const bar = document.getElementById('m-prog-bar');
        if (txt) txt.textContent = `${t('loadingMoves', { current: cur, total })} (${pct}%)`;
        if (bar) bar.style.width = `${pct}%`;
      });
      if (!results) return;
      state.report = processResults(moveRecords, results, meta, finalChess);
      state.reviewPly = 0; state.loading = false;
      render();
    } catch (err) {
      state.loading = false;
      showToast(err.message || 'Analysis error');
      render();
    }
  }

  async function fetchRecentGames(username, silent = false) {
    const user = (username || '').trim().toLowerCase();
    if (!user) return [];
    const now = new Date();
    const months = [now, new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))];
    const all = [];
    for (const d of months) {
      const yyyy = d.getUTCFullYear(), mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      try {
        const res = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/${yyyy}/${mm}`);
        if (res.ok) { const data = await res.json(); if (Array.isArray(data.games)) all.push(...data.games); }
      } catch (_) {}
    }
    state.recentGames = all.filter((g) => g && g.pgn).sort((a, b) => (b.end_time || 0) - (a.end_time || 0)).slice(0, 10);
    if (!silent) render();
    return state.recentGames;
  }

  async function analyzeChessComGameObj(gameObj) {
    const user = state.username.trim().toLowerCase();
    const isWhite = (gameObj.white?.username || '').toLowerCase() === user;
    const playerColor = isWhite ? 'w' : 'b';
    const parsed = EXT.parseGameDataFromPgn(gameObj.pgn, playerColor);
    if (!parsed) return showToast(t('pgnInvalidWarn'));
    await analyzeGameMeta({
      moves: parsed.moves, pgn: parsed.pgn, playerColor,
      myName: isWhite ? (gameObj.white?.username || parsed.white) : (gameObj.black?.username || parsed.black),
      opponentName: isWhite ? (gameObj.black?.username || parsed.black) : (gameObj.white?.username || parsed.white),
      resultText: parsed.result
    });
  }

  function renderHome() {
    const gamesHtml = state.recentGames.map((g, idx) => {
      const user = state.username.trim().toLowerCase();
      const isWhite = (g.white?.username || '').toLowerCase() === user;
      const myRes = isWhite ? g.white?.result : g.black?.result;
      const win = myRes === 'win';
      const draw = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(myRes);
      return `<div class="m-game-item" data-gidx="${idx}"><div class="m-game-meta"><div class="m-game-players">${esc(g.white?.username || 'White')} vs ${esc(g.black?.username || 'Black')}</div><div class="m-game-sub">${esc(g.time_class || '')} • ${g.end_time ? new Date(g.end_time * 1000).toLocaleDateString() : ''}</div></div><span class="m-badge" style="background:${win ? '#81b64c' : draw ? '#a88865' : '#fa412d'};">${win ? tr('فوز', 'Galibiyet') : draw ? tr('تعادل', 'Berabere') : tr('خسارة', 'Mağlubiyet')}</span></div>`;
    }).join('');
    return `
      <div class="m-card">
        <div class="m-section-title">${tr('مبارياتك على Chess.com', 'Chess.com Oyunların')}</div>
        <label class="m-label" for="m-username">${tr('اسم المستخدم على Chess.com:', 'Chess.com kullanıcı adı:')}</label>
        <div class="m-row">
          <input id="m-username" class="m-input" type="text" placeholder="${tr('اكتب اسم المستخدم...', 'Kullanıcı adı...')}" value="${esc(state.username)}" autocapitalize="none" />
          <button id="m-btn-fetch" class="m-btn m-btn-primary m-btn-sm" type="button">${tr('جلب', 'Getir')}</button>
        </div>
      </div>
      ${state.recentGames.length ? `<div class="m-card"><div class="m-section-title">${tr('آخر مبارياتك (اضغط للتحليل)', 'Son Oyunların (analiz için dokun)')}</div>${gamesHtml}</div>` : ''}
      <div class="m-card">
        <div class="m-section-title">${tr('أو الصق PGN مباشرة', 'Veya doğrudan PGN yapıştır')}</div>
        <textarea id="m-pgn-input" class="m-textarea" placeholder="1. e4 e5 2. Nf3 Nc6 ..."></textarea>
        <div class="m-row" style="margin-top:8px;">
          <select id="m-pgn-color" class="m-select" style="width:130px;"><option value="w">${t('iAmWhite')}</option><option value="b">${t('iAmBlack')}</option></select>
          <button id="m-btn-pgn" class="m-btn m-btn-primary" type="button">${t('analyzePgnBtn')}</button>
        </div>
      </div>`;
  }

  function renderOverview() {
    const r = state.report;
    if (!r || !r.ready) {
      return `<div class="m-empty">${tr('اختر مباراة من الرئيسية أو الصق PGN لعرض الملخص.', 'Özeti görmek için Ana Sayfa\'dan bir oyun seçin veya PGN yapıştırın.')}</div>`;
    }
    const acc = r.playerAccuracy;
    const accColor = acc >= 80 ? '#81b64c' : acc >= 65 ? '#f7c631' : '#fa412d';
    const deg = Math.round((acc / 100) * 360);
    const c = r.counts;

    const patternsHtml = r.summary.topPatterns.length > 0
      ? r.summary.topPatterns.map((p) => `<span class="m-tag">${esc(p.name)} (${p.count})</span>`).join('')
      : `<span style="color:#9de060;font-size:12.5px;">${esc(t('noPatterns'))}</span>`;

    const tipsHtml = r.summary.tips.map((tip) => `<li>${richText(tip)}</li>`).join('');

    const topMistakesHtml = r.mistakes.slice(0, 3).map((m) => `
      <div class="m-mini-item m-jump-mistake" data-ply="${m.ply}">
        <div class="m-row" style="justify-content:space-between;margin-bottom:3px;">
          <strong style="color:${m.classification.color};font-size:12.5px;">${esc(m.classification.label)} • ${esc(t('moveWord'))} ${m.moveNumber} (<span dir="ltr">${esc(m.san)}</span>)</strong>
          <span style="font-size:11.5px;color:#b4e879;direction:ltr;">${esc(t('bestPrefix'))} ${esc(m.bestMoveSan || '?')}</span>
        </div>
        <div style="font-size:12px;color:#d6d2c9;">${esc(m.explanationObj?.headline || '')}</div>
      </div>
    `).join('') || `<div class="m-empty" style="padding:12px;">${esc(t('noTopMistakes'))}</div>`;

    const topPositivesHtml = r.positives.slice(0, 3).map((m) => `
      <div class="m-mini-item m-jump-tab" data-tab="positives">
        <div class="m-row" style="justify-content:space-between;margin-bottom:3px;">
          <strong style="color:${m.classification.color};font-size:12.5px;">${esc(m.classification.label)} • ${esc(t('moveWord'))} ${m.moveNumber} (<span dir="ltr">${esc(m.san)}</span>)</strong>
          <span style="font-size:11.5px;color:#b7b3aa;direction:ltr;">${H.formatEval(m.afterScoreCol)}</span>
        </div>
        <div style="font-size:12px;color:#d6d2c9;">${esc((m.explanationObj?.explanation || '').replace(/\*\*/g, '').slice(0, 95))}</div>
      </div>
    `).join('') || `<div class="m-empty" style="padding:12px;">${esc(t('noTopPositives'))}</div>`;

    return `
      <div class="m-card">
        <div class="m-acc-strip">
          <div class="m-row">
            <div class="m-acc-ring" style="background:conic-gradient(${accColor} ${deg}deg, #3a3732 ${deg}deg);">
              <div class="m-acc-inner">${acc.toFixed(0)}%</div>
            </div>
            <div>
              <div style="font-size:11.5px;color:#b5b1a8;">${esc(t('accuracyLabel'))}</div>
              <div style="font-size:15px;font-weight:800;color:#fff;">${esc(r.resultLabel)}</div>
            </div>
          </div>
        </div>
        <div class="m-pills">
          ${c.brilliant ? `<span class="m-pill"><span class="m-dot" style="background:#26c2a3"></span>${esc(I18N.classLabel('brilliant'))}: ${c.brilliant}</span>` : ''}
          ${c.great ? `<span class="m-pill"><span class="m-dot" style="background:#5c8bb0"></span>${esc(I18N.classLabel('great'))}: ${c.great}</span>` : ''}
          ${c.book ? `<span class="m-pill"><span class="m-dot" style="background:#a88865"></span>${esc(I18N.classLabel('book'))}: ${c.book}</span>` : ''}
          <span class="m-pill"><span class="m-dot" style="background:#81b64c"></span>${esc(I18N.classLabel('best'))}: ${c.best}</span>
          <span class="m-pill"><span class="m-dot" style="background:#f7c631"></span>${esc(I18N.classLabel('inaccuracy'))}: ${c.inaccuracy}</span>
          <span class="m-pill"><span class="m-dot" style="background:#ffa459"></span>${esc(I18N.classLabel('mistake'))}: ${c.mistake}</span>
          <span class="m-pill"><span class="m-dot" style="background:#fa412d"></span>${esc(I18N.classLabel('blunder'))}: ${c.blunder}</span>
        </div>
      </div>

      <div class="m-card" style="border-inline-start:4px solid #81b64c;">
        <div class="m-section-title">${esc(t('overallTitle'))}</div>
        <div style="font-size:13.5px;color:#eceae4;margin-bottom:8px;">${richText(r.summary.strength)}</div>
        <div class="m-tags">${patternsHtml}</div>
      </div>

      <div class="m-card">
        <div class="m-section-title">${esc(t('tipsTitle'))}</div>
        <ul class="m-tips-list">${tipsHtml}</ul>
      </div>

      <div class="m-card" style="border-color:rgba(92,139,176,0.5);">
        <div class="m-section-title">${esc(t('aiFullCardTitle'))}</div>
        <button type="button" class="m-btn m-btn-ai" id="m-btn-ai-full">
          ${aiFullSummaryText ? esc(t('aiFullRegen')) : esc(t('aiFullAsk'))}
        </button>
        ${aiFullSummaryText
          ? `<div class="m-ai-box">${richText(aiFullSummaryText)}</div>`
          : `<div style="font-size:12px;color:#b5b1a8;margin-top:8px;">${t('aiFullHint')}</div>`}
      </div>

      <div class="m-card">
        <div class="m-section-title">${esc(t('topMistakesTitle'))}</div>
        ${topMistakesHtml}
      </div>

      <div class="m-card">
        <div class="m-section-title">${esc(t('topPositivesTitle'))}</div>
        ${topPositivesHtml}
      </div>
    `;
  }

  function renderGame() {
    const r = state.report;
    if (!r || !r.ready) return `<div class="m-empty">${tr('اختر مباراة من الرئيسية أو الصق PGN.', 'Ana Sayfa\'dan bir oyun seçin veya PGN yapıştırın.')}</div>`;
    const acc = r.playerAccuracy, accColor = acc >= 80 ? '#81b64c' : acc >= 65 ? '#f7c631' : '#fa412d', deg = Math.round((acc / 100) * 360);
    const total = r.allMoves.length, ply = Math.max(0, Math.min(state.reviewPly, total));
    const move = ply > 0 ? r.allMoves[ply - 1] : null;
    const baseFen = move ? move.fenAfter : r.allMoves[0].fenBefore;
    const inFree = !!(gameSandbox && gameSandbox.history().length > 0 && gameFreeBasePly === ply);
    const fen = inFree ? gameSandbox.fen() : baseFen;
    const score = inFree ? (gameFreeScore || (move ? move.displayScore : r.startDisplayScore)) : (move ? move.displayScore : r.startDisplayScore);
    const flipped = r.playerColor === 'b';
    const hist = inFree ? gameSandbox.history({ verbose: true }) : [];
    const playedMove = inFree
      ? (hist.length ? { from: hist[hist.length - 1].from, to: hist[hist.length - 1].to } : null)
      : (move ? { from: move.from, to: move.to } : null);
    const arrowMove = inFree ? gameFreeBestParsed : (move ? move.bestMoveParsed : null);
    const boardSvg = SVG.renderBoardSvg(fen, {
      size: Math.min(340, window.innerWidth - 78),
      flipped,
      playedMove,
      bestMove: state.showBestArrow ? arrowMove : null,
      showEngineArrows: state.showBestArrow,
      selectedSq: gameSelectedSq,
      legalTargets: gameLegalTargets,
      outerCoords: true,
      moveBadge: !inFree && move ? { sq: move.to, color: move.classification.color, symbol: move.classification.symbol } : null,
      uid: 'mrev'
    });
    const chips = r.allMoves.map((m) => `<button type="button" class="m-move-chip ${!inFree && m.ply === ply ? 'active' : ''}" data-ply="${m.ply}">${m.color === 'w' ? m.moveNumber + '.' : ''}${esc(m.san)}</button>`).join('');
    const bestLabel = inFree ? gameFreeBestSan : (move ? move.bestMoveSan : '');
    const statusHtml = inFree
      ? `<span class="m-badge" style="background:#5c8bb0;color:#fff;">${tr('تحريك حر', 'Serbest Mod')}</span>
         ${bestLabel ? `<span style="color:#b4e879;font-size:12px;">${t('bestPrefix')} ${esc(bestLabel)}</span>` : ''}`
      : (move
          ? `<span class="m-badge" style="background:${move.classification.color};">${esc(move.classification.label)} ${esc(move.classification.symbol)}</span><strong dir="ltr">${move.moveNumber}${move.color === 'w' ? '.' : '...'} ${esc(move.san)}</strong>${bestLabel ? `<span style="color:#b4e879;font-size:12px;">${t('bestPrefix')} ${esc(bestLabel)}</span>` : ''}`
          : `<strong style="color:#b4e879;">${t('reviewStartPos')}</strong>`);
    return `
      <div class="m-card">
        <div class="m-acc-strip"><div class="m-row"><div class="m-acc-ring" style="background:conic-gradient(${accColor} ${deg}deg, #3a3732 ${deg}deg);"><div class="m-acc-inner">${acc.toFixed(0)}%</div></div><div><div style="font-size:11.5px;color:#b5b1a8;">${t('accuracyLabel')}</div><div style="font-size:14.5px;font-weight:800;color:#fff;">${esc(r.resultLabel)}</div></div></div><span class="m-badge" style="background:#3a3732;color:#b4e879;direction:ltr;">${ply} / ${total}</span></div>
        <div class="m-pills">
          <span class="m-pill"><span class="m-dot" style="background:#81b64c"></span>${I18N.classLabel('best')}: ${r.counts.best}</span>
          <span class="m-pill"><span class="m-dot" style="background:#f7c631"></span>${I18N.classLabel('inaccuracy')}: ${r.counts.inaccuracy}</span>
          <span class="m-pill"><span class="m-dot" style="background:#ffa459"></span>${I18N.classLabel('mistake')}: ${r.counts.mistake}</span>
          <span class="m-pill"><span class="m-dot" style="background:#fa412d"></span>${I18N.classLabel('blunder')}: ${r.counts.blunder}</span>
        </div>
      </div>
      <div class="m-card">
        <div class="m-board-stage">${renderEvalBar(score, flipped)}<div id="m-game-board-host" class="m-board-wrap">${boardSvg}</div></div>
        <div class="m-review-now">${statusHtml}</div>
        <div class="m-review-nav"><button type="button" id="m-prev" class="m-btn m-btn-secondary" ${ply <= 0 ? 'disabled' : ''}>${t('reviewPrev')}</button><button type="button" id="m-next" class="m-btn m-btn-primary" ${ply >= total ? 'disabled' : ''}>${t('reviewNext')}</button></div>
        ${inFree ? `<div class="m-review-nav"><button type="button" id="m-game-undo" class="m-btn m-btn-secondary">${esc(t('zoomUndo'))}</button><button type="button" id="m-game-reset" class="m-btn m-btn-primary">${esc(t('zoomReset'))}</button></div>` : ''}
        <button type="button" id="m-toggle-arrow" class="m-btn m-btn-secondary" style="padding:8px;font-size:12px;">${state.showBestArrow ? t('hideBestArrow') : t('showBestArrow')}</button>
        ${!inFree && move ? (aiMoveNotes[move.ply]
          ? `<div class="m-ai-box"><strong>${esc(t('aiCoachTitle'))}</strong>${richText(aiMoveNotes[move.ply])}</div>`
          : `<button type="button" class="m-btn m-btn-ai m-btn-ai-move" data-ply="${move.ply}" style="margin-top:8px;padding:9px;font-size:12.5px;">${esc(t('aiDeepMoveBtn'))}</button>`) : ''}
        <div class="m-moves-strip">${chips}</div>
      </div>`;
  }

  function renderMistakes() {
    const r = state.report;
    if (!r || !r.ready) return `<div class="m-empty">${tr('حلّل مباراة أولاً.', 'Önce bir oyun analiz edin.')}</div>`;
    if (!r.mistakes.length) return `<div class="m-empty">${t('noMistakes')}</div>`;
    const flipped = r.playerColor === 'b', size = Math.min(260, window.innerWidth - 96);
    return r.mistakes.map((m) => {
      const ex = m.explanationObj || {};
      return `<div class="m-card ${m.classification.key}" id="m-move-card-${m.ply}"><div class="m-row" style="justify-content:space-between;margin-bottom:8px;"><div><span class="m-badge" style="background:${m.classification.color};">${esc(m.classification.label)} ${esc(m.classification.symbol)}</span> <strong style="margin-inline-start:6px;">${t('moveWord')} ${m.moveNumber}: <span dir="ltr">${esc(m.san)}</span></strong></div><span style="font-size:12px;color:#b4e879;direction:ltr;">${t('bestPrefix')} ${esc(m.bestMoveSan || '?')}</span></div><div class="m-board-stage" style="margin-bottom:8px;">${renderEvalBar(m.displayScore, flipped)}<div class="m-board-wrap m-zoom-trigger" data-ply="${m.ply}" data-kind="mistake">${SVG.renderBoardSvg(m.fenBefore, { size, flipped, playedMove: { from: m.from, to: m.to }, bestMove: m.bestMoveParsed, uid: `mm${m.ply}` })}</div></div><div class="m-zoom-hint">${esc(t('zoomHintMistake'))}</div><div style="font-weight:800;font-size:13.5px;margin-bottom:4px;">${esc(ex.headline || '')}</div><div class="m-tags">${(ex.tags || []).map((tg) => `<span class="m-tag">${esc(tg)}</span>`).join('')}</div><div class="m-explain-box"><div class="m-explain-label">${t('whyMistake')}</div><div>${richText(ex.whyMistake || '')}</div></div>${ex.betterMoveExplanation ? `<div class="m-explain-box better"><div class="m-explain-label">${t('betterMove', { best: m.bestMoveSan || '' })}</div><div>${richText(ex.betterMoveExplanation)}</div></div>` : ''}${aiMoveNotes[m.ply] ? `<div class="m-ai-box"><strong>${esc(t('aiCoachTitle'))}</strong>${richText(aiMoveNotes[m.ply])}</div>` : `<button type="button" class="m-btn m-btn-ai m-btn-ai-move" data-ply="${m.ply}" style="margin-top:8px;padding:9px;font-size:12.5px;">${esc(t('aiDeepMoveBtn'))}</button>`}</div>`;
    }).join('');
  }

  function renderPositives() {
    const r = state.report;
    if (!r || !r.ready) return `<div class="m-empty">${tr('حلّل مباراة أولاً.', 'Önce bir oyun analiz edin.')}</div>`;
    if (!r.positives.length) return `<div class="m-empty">${t('noPositives')}</div>`;
    const flipped = r.playerColor === 'b', size = Math.min(220, window.innerWidth - 96);
    return r.positives.map((m) => `<div class="m-card ${m.classification.key}"><div class="m-row" style="justify-content:space-between;margin-bottom:8px;"><span class="m-badge" style="background:${m.classification.color};">${esc(m.classification.label)} ${esc(m.classification.symbol)}</span><strong>${t('moveWord')} ${m.moveNumber}: <span dir="ltr">${esc(m.san)}</span></strong></div><div class="m-board-stage" style="margin-bottom:8px;">${renderEvalBar(m.displayScore, flipped)}<div class="m-board-wrap m-zoom-trigger" data-ply="${m.ply}" data-kind="positive">${SVG.renderBoardSvg(m.fenBefore, { size, flipped, bestMove: { from: m.from, to: m.to }, uid: `mp${m.ply}` })}</div></div><div class="m-zoom-hint">${esc(t('zoomHintPos'))}</div><div class="m-explain-box better"><div class="m-explain-label">${t('whyPositive')}</div><div>${richText((m.explanationObj || {}).explanation || '')}</div></div>${aiMoveNotes[m.ply] ? `<div class="m-ai-box"><strong>${esc(t('aiCoachTitle'))}</strong>${richText(aiMoveNotes[m.ply])}</div>` : `<button type="button" class="m-btn m-btn-ai m-btn-ai-move" data-ply="${m.ply}" style="margin-top:8px;padding:9px;font-size:12.5px;">${esc(t('aiDeepMoveBtn'))}</button>`}</div>`).join('');
  }

  function openZoomModal(m, kind, playerColor) {
    document.getElementById('m-zoom-overlay')?.remove();
    SF.cancelEval();

    const flipped = playerColor === 'b';
    const boardSize = Math.max(280, window.innerWidth);
    const origPlayedMove = kind === 'mistake' ? { from: m.from, to: m.to } : null;
    const origBestMove = kind === 'mistake' ? (m.bestMoveParsed || null) : { from: m.from, to: m.to };
    const origBestSan = kind === 'mistake' ? (m.bestMoveSan || '') : (m.san || '');
    const originScore = m.prevDisplayScore || (m.prevAnalysis && m.prevAnalysis.score) || { type: 'cp', value: 0, cp: 0 };

    const sandbox = new Chess(m.fenBefore);
    let selectedSq = null;
    let legalTargets = [];
    let showEngArrows = true;
    let liveScore = originScore;
    let liveBestSan = origBestSan;
    let liveBestParsed = origBestMove;
    let activeReqToken = 0;
    const posCache = new Map();

    const overlay = document.createElement('div');
    overlay.id = 'm-zoom-overlay';
    overlay.setAttribute('dir', isTr() ? 'ltr' : 'rtl');
    overlay.innerHTML = `
      <div class="m-zoom-top">
        <div class="m-zoom-title-group">
          <div class="m-zoom-title">
            <span>${esc(t('moveWord'))} ${m.moveNumber} (<span dir="ltr">${esc(m.san)}</span>)</span>
            <span id="mz-best" class="m-zoom-best" style="display:none;"></span>
          </div>
          <div id="mz-status" class="m-zoom-status"></div>
        </div>
        <button type="button" id="mz-close" class="m-zoom-close" aria-label="${esc(t('closeBtnTitle'))}">✕</button>
      </div>
      <div id="mz-eval-bar" class="m-eval-bar-h ${flipped ? 'flipped' : ''}">
        <div id="mz-eval-left" class="m-eval-text-h left"></div>
        <div id="mz-eval-fill" class="m-eval-fill-h" style="width:50%;"></div>
        <div id="mz-eval-right" class="m-eval-text-h right"></div>
      </div>
      <div id="mz-board-host" class="m-zoom-board-host"></div>
      <div class="m-zoom-controls">
        <button type="button" id="mz-undo" class="m-btn m-btn-secondary">${esc(t('zoomUndo'))}</button>
        <button type="button" id="mz-reset" class="m-btn m-btn-primary">${esc(t('zoomReset'))}</button>
      </div>
      <div class="m-zoom-controls-sub">
        <button type="button" id="mz-toggle-eng" class="m-btn m-btn-secondary" style="padding:9px;font-size:12.5px;">${esc(t('zoomHideEng'))}</button>
      </div>
      <div class="m-zoom-tip">${tr('اضغط على القطعة ثم اضغط على المربع المطلوب لتحريكها بحرية', 'Taşları serbestçe hareket ettirmek için önce taşa sonra hedef kareye dokun')}</div>
    `;
    document.body.appendChild(overlay);

    const bestEl = overlay.querySelector('#mz-best');
    const statusEl = overlay.querySelector('#mz-status');
    const evalBarEl = overlay.querySelector('#mz-eval-bar');
    const evalFillEl = overlay.querySelector('#mz-eval-fill');
    const evalLeftEl = overlay.querySelector('#mz-eval-left');
    const evalRightEl = overlay.querySelector('#mz-eval-right');
    const hostEl = overlay.querySelector('#mz-board-host');
    const undoBtn = overlay.querySelector('#mz-undo');
    const toggleBtn = overlay.querySelector('#mz-toggle-eng');

    const isAtOrigin = () => sandbox.fen() === m.fenBefore && sandbox.history().length === 0;

    const updateEvalBar = (score, isThinking = false) => {
      evalBarEl.style.opacity = isThinking ? '0.82' : '1';
      if (!score) return;
      const { whitePct, leftText, rightText } = computeEvalMetrics(score, flipped);
      evalFillEl.style.width = `${whitePct.toFixed(1)}%`;
      evalLeftEl.textContent = leftText;
      evalRightEl.textContent = rightText;
    };

    const updateBestBadge = (text) => {
      if (text) {
        bestEl.style.display = 'inline-block';
        bestEl.textContent = text;
      } else {
        bestEl.style.display = 'none';
      }
    };

    const redraw = () => {
      const atOrigin = isAtOrigin();
      const hist = sandbox.history({ verbose: true });
      const lastPlayed = atOrigin
        ? origPlayedMove
        : (hist.length > 0 ? { from: hist[hist.length - 1].from, to: hist[hist.length - 1].to } : null);
      const turnText = sandbox.turn() === 'w' ? t('white') : t('black');
      statusEl.textContent = atOrigin
        ? t('zoomOrigStatus', { turn: turnText })
        : t('zoomFreeStatus', { turn: turnText });
      undoBtn.disabled = hist.length === 0;

      hostEl.innerHTML = SVG.renderBoardSvg(sandbox.fen(), {
        size: boardSize,
        flipped,
        playedMove: lastPlayed,
        bestMove: liveBestParsed,
        showEngineArrows: showEngArrows,
        selectedSq,
        legalTargets,
        outerCoords: true,
        uid: 'mzoom'
      });
    };

    const requestLiveEval = () => {
      activeReqToken++;
      const myToken = activeReqToken;
      SF.cancelEval();
      const currentFen = sandbox.fen();

      if (sandbox.in_checkmate()) {
        liveScore = { type: 'mate', value: 0, cp: sandbox.turn() === 'w' ? -10000 : 10000 };
        liveBestSan = '';
        liveBestParsed = null;
        updateEvalBar(liveScore, false);
        updateBestBadge(t('mateEnd'));
        redraw();
        return;
      }
      if (sandbox.in_draw() || sandbox.in_stalemate() || sandbox.in_threefold_repetition()) {
        liveScore = { type: 'cp', value: 0, cp: 0 };
        liveBestSan = '';
        liveBestParsed = null;
        updateEvalBar(liveScore, false);
        updateBestBadge(t('drawEnd'));
        redraw();
        return;
      }

      const cached = posCache.get(currentFen);
      if (cached && cached.final) {
        liveScore = cached.score;
        liveBestSan = cached.bestMoveSan;
        liveBestParsed = cached.bestMoveParsed;
        updateEvalBar(liveScore, false);
        updateBestBadge(liveBestSan ? `${t('bestPrefix')} ${liveBestSan}` : '');
        redraw();
        return;
      }

      if (isAtOrigin()) {
        liveScore = originScore;
        liveBestSan = origBestSan;
        liveBestParsed = origBestMove;
        updateEvalBar(liveScore, false);
        updateBestBadge(liveBestSan ? `${t('bestPrefix')} ${liveBestSan}` : '');
        redraw();
        return;
      }

      // Match desktop behavior: if this position exists in the analyzed game,
      // reuse its exact reconciled score and best move so all bars stay identical.
      if (state.report && state.report.ready && Array.isArray(state.report.allMoves)) {
        const all = state.report.allMoves;
        let matched = null;
        if (all.length > 0 && currentFen === all[0].fenBefore) {
          matched = {
            score: state.report.startDisplayScore,
            bestMoveSan: all[0].bestMoveSan || '',
            bestMoveParsed: all[0].bestMoveParsed || null
          };
        } else {
          for (let i = 0; i < all.length; i++) {
            if (currentFen === all[i].fenAfter) {
              matched = {
                score: all[i].displayScore,
                bestMoveSan: all[i + 1] ? (all[i + 1].bestMoveSan || '') : '',
                bestMoveParsed: all[i + 1] ? (all[i + 1].bestMoveParsed || null) : null
              };
              break;
            }
          }
        }
        if (matched && matched.score) {
          liveScore = matched.score;
          liveBestSan = matched.bestMoveSan;
          liveBestParsed = matched.bestMoveParsed;
          updateEvalBar(liveScore, false);
          updateBestBadge(liveBestSan ? `${t('bestPrefix')} ${liveBestSan}` : '');
          redraw();
          return;
        }
      }

      // Free position outside the analyzed game: run live Stockfish evaluation
      liveBestParsed = null;
      updateEvalBar(liveScore, true);
      updateBestBadge(t('calculatingBest'));

      SF.evaluatePosition(currentFen, { depth: 16, movetimeMs: 2800 }, (prog) => {
        if (myToken !== activeReqToken || sandbox.fen() !== currentFen) return;
        if (prog.score) {
          liveScore = prog.score;
          updateEvalBar(liveScore, true);
        }
        if (prog.bestMove) {
          const parsed = H.parseUci(prog.bestMove);
          let san = prog.bestMove;
          try {
            const tmp = new Chess(currentFen);
            const mv = tmp.move(parsed);
            if (mv) san = mv.san;
          } catch (_) {}
          liveBestSan = san;
          liveBestParsed = parsed;
          updateBestBadge(`${t('bestPrefix')} ${san}...`);
          redraw();
        }
      }).then((res) => {
        if (myToken !== activeReqToken || !res || sandbox.fen() !== currentFen) return;
        if (res.score) liveScore = res.score;
        if (res.bestMove) {
          const parsed = H.parseUci(res.bestMove);
          let san = res.bestMove;
          try {
            const tmp = new Chess(currentFen);
            const mv = tmp.move(parsed);
            if (mv) san = mv.san;
          } catch (_) {}
          liveBestSan = san;
          liveBestParsed = parsed;
          posCache.set(currentFen, { score: liveScore, bestMoveSan: san, bestMoveParsed: parsed, final: true });
          updateBestBadge(`${t('bestPrefix')} ${san}`);
        } else {
          updateBestBadge('');
        }
        updateEvalBar(liveScore, false);
        redraw();
      }).catch(() => {
        if (myToken !== activeReqToken) return;
        updateEvalBar(liveScore, false);
      });
    };

    const selectSquare = (sq) => {
      const piece = sandbox.get(sq);
      if (piece && piece.color === sandbox.turn()) {
        selectedSq = sq;
        legalTargets = sandbox.moves({ square: sq, verbose: true }).map((mv) => ({ to: mv.to, isCapture: !!mv.captured }));
      } else {
        selectedSq = null;
        legalTargets = [];
      }
    };

    hostEl.addEventListener('click', (e) => {
      const svgEl = hostEl.querySelector('svg');
      if (!svgEl) return;
      const sq = SVG.clientPointToSquare(svgEl, e.clientX, e.clientY, flipped, true);
      if (!sq) return;
      if (selectedSq && selectedSq !== sq) {
        const mv = sandbox.move({ from: selectedSq, to: sq, promotion: 'q' });
        if (mv) {
          selectedSq = null;
          legalTargets = [];
          requestLiveEval();
          redraw();
          return;
        }
      }
      selectSquare(sq);
      redraw();
    });

    undoBtn.addEventListener('click', () => {
      if (sandbox.history().length === 0) return;
      sandbox.undo();
      selectedSq = null;
      legalTargets = [];
      requestLiveEval();
      redraw();
    });

    overlay.querySelector('#mz-reset').addEventListener('click', () => {
      sandbox.load(m.fenBefore);
      selectedSq = null;
      legalTargets = [];
      requestLiveEval();
      redraw();
    });

    toggleBtn.addEventListener('click', () => {
      showEngArrows = !showEngArrows;
      toggleBtn.textContent = showEngArrows ? t('zoomHideEng') : t('zoomShowEng');
      redraw();
    });

    const closeZoom = () => {
      activeReqToken++;
      SF.cancelEval();
      overlay.remove();
    };
    overlay.querySelector('#mz-close').addEventListener('click', closeZoom);

    updateEvalBar(liveScore, false);
    updateBestBadge(liveBestSan ? `${t('bestPrefix')} ${liveBestSan}` : '');
    redraw();
  }

  function renderSettings() {
    return `
      <div class="m-card">
        <div class="m-section-title">${esc(t('settingsTitle'))}</div>
        <div class="m-field">
          <label class="m-label" for="m-set-lang">${esc(t('langLabel'))}</label>
          <select id="m-set-lang" class="m-select">
            <option value="ar" ${state.language === 'ar' ? 'selected' : ''}>العربية (Arabic)</option>
            <option value="tr" ${state.language === 'tr' ? 'selected' : ''}>Türkçe (Turkish)</option>
          </select>
        </div>
        <div class="m-field">
          <label class="m-label" for="m-set-depth">${esc(t('depthLabel'))}</label>
          <select id="m-set-depth" class="m-select">
            <option value="9" ${state.depth === 9 ? 'selected' : ''}>${esc(t('depth9'))}</option>
            <option value="11" ${state.depth === 11 ? 'selected' : ''}>${esc(t('depth11'))}</option>
            <option value="13" ${state.depth === 13 ? 'selected' : ''}>${esc(t('depth13'))}</option>
            <option value="15" ${state.depth >= 15 ? 'selected' : ''}>${esc(t('depth15'))}</option>
          </select>
        </div>
      </div>

      <div class="m-card">
        <div class="m-section-title">${esc(t('geminiCardTitle'))}</div>
        <div style="font-size:12px;color:#b5b1a8;margin-bottom:10px;line-height:1.5;">${esc(t('geminiCardDesc'))}</div>
        <div class="m-field">
          <label class="m-label" for="m-set-apikey">${esc(t('geminiKeyLabel'))}</label>
          <input type="password" id="m-set-apikey" class="m-input" value="" placeholder="${state.geminiApiKey ? esc(t('geminiKeySavedPlaceholder')) : 'AIza...'}" autocomplete="off" />
          ${state.geminiApiKey ? `<label class="m-checkbox-row"><input type="checkbox" id="m-set-clear-apikey" /><span>${esc(t('geminiClearSaved'))}</span></label>` : ''}
        </div>
        <div class="m-field">
          <label class="m-label" for="m-set-model">${esc(t('geminiModelLabel'))}</label>
          <select id="m-set-model" class="m-select">
            <option value="gemini-3.8-flash" ${state.geminiModel === 'gemini-3.8-flash' || state.geminiModel === 'gemini-2.0-flash' ? 'selected' : ''}>${esc(t('geminiModelLatest'))}</option>
            <option value="gemini-2.5-flash" ${state.geminiModel === 'gemini-2.5-flash' ? 'selected' : ''}>gemini-2.5-flash</option>
          </select>
        </div>
        <button id="m-btn-save" class="m-btn m-btn-primary" type="button">${esc(t('saveSettings'))}</button>
      </div>

      <div class="m-card">
        <div class="m-section-title">${tr('التحديثات والإصدار', 'Güncellemeler ve Sürüm')}</div>
        <div style="font-size:12.5px;color:#b5b1a8;margin-bottom:10px;">${tr(`الإصدار الحالي: v${APP_VERSION}`, `Mevcut sürüm: v${APP_VERSION}`)}</div>
        <button id="m-btn-check-update" class="m-btn m-btn-secondary" type="button">${tr('التحقق من وجود تحديثات', 'Güncellemeleri Kontrol Et')}</button>
      </div>
    `;
  }

  function render() {
    applyChrome();
    const main = document.getElementById('m-main');
    if (state.loading) {
      const pct = state.progressTotal > 0 ? Math.round((state.progressCur / state.progressTotal) * 100) : 0;
      main.innerHTML = `<div class="m-card m-loading"><div class="m-spinner"></div><div style="font-size:15.5px;font-weight:800;margin-bottom:6px;">${t('loadingTitle')}</div><div id="m-prog-text" style="font-size:13px;color:#b5b1a8;">${t('loadingMoves', { current: state.progressCur, total: state.progressTotal })} (${pct}%)</div><div class="m-progress-track"><div id="m-prog-bar" class="m-progress-fill" style="width:${pct}%;"></div></div><button id="m-btn-cancel" class="m-btn m-btn-secondary m-btn-sm" type="button">${t('cancelAnalysis')}</button></div>`;
      main.querySelector('#m-btn-cancel')?.addEventListener('click', () => { SF.cancel(); state.loading = false; state.activeTab = 'home'; render(); });
      return;
    }
    const pageHtml = state.activeTab === 'home'
      ? renderHome()
      : state.activeTab === 'overview'
        ? renderOverview()
        : state.activeTab === 'game'
          ? renderGame()
          : state.activeTab === 'mistakes'
            ? renderMistakes()
            : state.activeTab === 'positives'
              ? renderPositives()
              : renderSettings();
    main.innerHTML = renderUpdateBanner() + pageHtml;

    main.querySelector('#m-btn-fetch')?.addEventListener('click', async () => {
      const val = (main.querySelector('#m-username')?.value || '').trim();
      if (!val) return showToast(tr('اكتب اسم المستخدم أولاً', 'Önce kullanıcı adını yaz'));
      state.username = val; saveState(); showToast(tr('جاري جلب مبارياتك...', 'Oyunların getiriliyor...'));
      const games = await fetchRecentGames(val);
      if (!games.length) showToast(tr('ما لقيت مباريات لهذا الاسم', 'Bu kullanıcı için oyun bulunamadı'));
    });
    main.querySelectorAll('.m-game-item').forEach((el) => el.addEventListener('click', () => { const g = state.recentGames[parseInt(el.dataset.gidx, 10)]; if (g) analyzeChessComGameObj(g); }));
    main.querySelector('#m-btn-pgn')?.addEventListener('click', () => {
      const pgn = (main.querySelector('#m-pgn-input')?.value || '').trim(), color = main.querySelector('#m-pgn-color')?.value || 'w';
      if (!pgn) return showToast(t('pastePgnWarn'));
      const parsed = EXT.parseGameDataFromPgn(pgn, color);
      if (!parsed) return showToast(t('pgnInvalidWarn'));
      analyzeGameMeta({ moves: parsed.moves, pgn: parsed.pgn, playerColor: color, myName: color === 'w' ? parsed.white : parsed.black, opponentName: color === 'w' ? parsed.black : parsed.white, resultText: parsed.result });
    });
    main.querySelector('#m-prev')?.addEventListener('click', () => { if (state.reviewPly > 0) { resetGameSandbox(); state.reviewPly--; render(); } });
    main.querySelector('#m-next')?.addEventListener('click', () => { if (state.report && state.reviewPly < state.report.allMoves.length) { resetGameSandbox(); state.reviewPly++; render(); } });
    main.querySelector('#m-game-undo')?.addEventListener('click', () => {
      if (!gameSandbox || !gameSandbox.history().length) return;
      gameSandbox.undo();
      gameSelectedSq = null;
      gameLegalTargets = [];
      if (gameSandbox.history().length === 0) resetGameSandbox();
      else evalGameSandbox();
      render();
    });
    main.querySelector('#m-game-reset')?.addEventListener('click', () => {
      resetGameSandbox();
      render();
    });
    main.querySelector('#m-game-board-host')?.addEventListener('click', (e) => {
      if (!state.report || !state.report.ready) return;
      const svgEl = e.currentTarget.querySelector('svg');
      if (!svgEl) return;
      const flipped = state.report.playerColor === 'b';
      const sq = SVG.clientPointToSquare(svgEl, e.clientX, e.clientY, flipped, true);
      if (!sq) return;
      const ply = Math.max(0, Math.min(state.reviewPly, state.report.allMoves.length));
      const baseFen = ply > 0 ? state.report.allMoves[ply - 1].fenAfter : state.report.allMoves[0].fenBefore;
      if (!gameSandbox || gameFreeBasePly !== ply) {
        gameSandbox = new Chess(baseFen);
        gameFreeBasePly = ply;
      }
      if (gameSelectedSq && gameSelectedSq !== sq) {
        const mv = gameSandbox.move({ from: gameSelectedSq, to: sq, promotion: 'q' });
        if (mv) {
          gameSelectedSq = null;
          gameLegalTargets = [];
          evalGameSandbox();
          render();
          return;
        }
      }
      const piece = gameSandbox.get(sq);
      if (piece && piece.color === gameSandbox.turn()) {
        gameSelectedSq = sq;
        gameLegalTargets = gameSandbox.moves({ square: sq, verbose: true }).map((mv) => ({ to: mv.to, isCapture: !!mv.captured }));
      } else {
        gameSelectedSq = null;
        gameLegalTargets = [];
      }
      render();
    });
    main.querySelector('#m-toggle-arrow')?.addEventListener('click', () => { state.showBestArrow = !state.showBestArrow; render(); });
    main.querySelectorAll('.m-move-chip').forEach((ch) => ch.addEventListener('click', () => { resetGameSandbox(); state.reviewPly = parseInt(ch.dataset.ply, 10) || 0; render(); }));
    main.querySelectorAll('.m-zoom-trigger').forEach((el) => {
      el.addEventListener('click', () => {
        if (!state.report || !state.report.ready) return;
        const ply = parseInt(el.dataset.ply, 10);
        const kind = el.dataset.kind || 'mistake';
        const m = state.report.allMoves.find((x) => x.ply === ply);
        if (m) openZoomModal(m, kind, state.report.playerColor);
      });
    });
    main.querySelectorAll('.m-jump-mistake').forEach((el) => {
      el.addEventListener('click', () => {
        const ply = el.dataset.ply;
        state.activeTab = 'mistakes';
        render();
        setTimeout(() => document.getElementById(`m-move-card-${ply}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      });
    });
    main.querySelectorAll('.m-jump-tab').forEach((el) => {
      el.addEventListener('click', () => {
        state.activeTab = el.dataset.tab;
        render();
      });
    });
    main.querySelector('#m-btn-ai-full')?.addEventListener('click', async (e) => {
      if (!state.report || !state.report.ready) return;
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = tr('جاري إعداد الشرح...', 'Açıklama hazırlanıyor...');
      try {
        aiFullSummaryText = await callGeminiCoach(buildFullCoachPrompt(state.report));
      } catch (err) {
        aiFullSummaryText = (err && err.message) || 'Error';
      }
      render();
    });
    main.querySelectorAll('.m-btn-ai-move').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!state.report || !state.report.ready) return;
        const ply = parseInt(btn.dataset.ply, 10);
        const m = state.report.allMoves.find((x) => x.ply === ply);
        if (!m) return;
        btn.disabled = true;
        btn.textContent = tr('جاري التحليل...', 'Analiz ediliyor...');
        try {
          aiMoveNotes[ply] = await callGeminiCoach(buildSingleMistakePrompt(m, state.report.playerColor));
        } catch (err) {
          aiMoveNotes[ply] = (err && err.message) || 'Error';
        }
        render();
      });
    });
    main.querySelector('.m-move-chip.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    main.querySelector('#m-btn-save')?.addEventListener('click', () => {
      state.language = main.querySelector('#m-set-lang')?.value === 'tr' ? 'tr' : 'ar';
      state.depth = parseInt(main.querySelector('#m-set-depth')?.value || '11', 10);
      const keyInput = (main.querySelector('#m-set-apikey')?.value || '').trim();
      const clearSaved = !!main.querySelector('#m-set-clear-apikey')?.checked;
      state.geminiApiKey = keyInput || (clearSaved ? '' : state.geminiApiKey);
      state.geminiModel = main.querySelector('#m-set-model')?.value || 'gemini-3.8-flash';
      saveState(); if (I18N) I18N.setLang(state.language); relocalizeReport(); showToast(t('savedToast')); render();
    });
    main.querySelector('#m-btn-check-update')?.addEventListener('click', () => checkForAppUpdate(true));
  }

  document.getElementById('m-lang-btn').addEventListener('click', () => {
    state.language = state.language === 'ar' ? 'tr' : 'ar';
    saveState(); if (I18N) I18N.setLang(state.language); relocalizeReport(); render();
  });
  document.getElementById('m-settings-btn')?.addEventListener('click', () => {
    state.activeTab = state.activeTab === 'settings' ? 'home' : 'settings';
    render();
  });
  document.querySelectorAll('.m-nav-btn').forEach((b) => b.addEventListener('click', () => { state.activeTab = b.dataset.tab; render(); }));

  loadState();
  render();
  checkForAppUpdate(false);
  const sharedPgn = new URLSearchParams(location.search).get('pgn');
  if (sharedPgn) {
    const parsed = EXT.parseGameDataFromPgn(sharedPgn, 'w');
    if (parsed) analyzeGameMeta({ moves: parsed.moves, pgn: parsed.pgn, playerColor: 'w', myName: parsed.white, opponentName: parsed.black, resultText: parsed.result });
  } else if (state.username) {
    fetchRecentGames(state.username);
  }
})();
