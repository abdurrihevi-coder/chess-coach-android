/* Rich Arabic tactical explanation engine for Chess Coach AR */
(function (global) {
  'use strict';

  const H = global.ChessHelpers;
  const isTr = () => !!(global.CoachI18n && global.CoachI18n.isTr());

  function formatPvArabic(steps, maxLen = 4) {
    if (!steps || steps.length === 0) return '';
    return steps
      .slice(0, maxLen)
      .map((s) => `${s.san}`)
      .join(isTr() ? ' → ' : ' ← ');
  }

  function joinTargetsArabic(targets) {
    const parts = targets.map((t) => `${H.pieceName(t.type, true)} (${t.sq})`);
    if (parts.length === 1) return parts[0];
    if (isTr()) {
      if (parts.length === 2) return `${parts[0]} ve ${parts[1]}`;
      return parts.slice(0, -1).join(', ') + ' ve ' + parts[parts.length - 1];
    }
    if (parts.length === 2) return `${parts[0]} و${parts[1]}`;
    return parts.slice(0, -1).join('، ') + ' و' + parts[parts.length - 1];
  }

  function materialLossText(diff) {
    const abs = Math.abs(diff);
    if (isTr()) {
      if (abs >= 9) return 'vezir (veya daha fazlası)';
      if (abs >= 7) return 'kale ve hafif taş';
      if (abs >= 5) return 'tam bir kale (5 puan)';
      if (abs === 4) return 'hafif taş ve piyon (4 puan)';
      if (abs === 3) return 'at veya fil (3 puan)';
      if (abs === 2) return '2 piyon';
      if (abs === 1) return '1 piyon';
      return `${abs} puan`;
    }
    if (abs >= 9) return 'الوزير (أو أكثر)';
    if (abs >= 7) return 'قلعة وقطعة خفيفة';
    if (abs >= 5) return 'قلعة كاملة (5 نقاط)';
    if (abs === 4) return 'قطعة خفيفة وبيدق (4 نقاط)';
    if (abs === 3) return 'حصان أو فيل (3 نقاط)';
    if (abs === 2) return 'بيدقين (نقطتان)';
    if (abs === 1) return 'بيدق (نقطة واحدة)';
    return `${abs} نقاط`;
  }

  function trTag(arTag) {
    if (!isTr()) return arTag;
    const map = {
      'كش مات': 'Şah Mat',
      'تفويت كش مات': 'Kaçırılan Mat',
      'قطعة معلّقة': 'Askıda Taş',
      'شوكة': 'Çatal',
      'تثبيت': 'Açmaz',
      'سيخ': 'Şiş',
      'ترقية بيدق': 'Piyon Terfisi',
      'ضعف الصف الخلفي': 'Arka Yatay Zayıflığı',
      'خسارة مادة': 'Materyal Kaybı',
      'تفويت أخذ قطعة': 'Kaçırılan Taş',
      'تفويت شوكة': 'Kaçırılan Çatal',
      'خسارة موقع/مبادرة': 'Konumsal Kayıp',
      'دقة / موقع': 'Doğruluk / Konum',
      'تضحية عبقرية': 'Müthiş Fedâ',
      'افتتاحية (كتاب)': 'Açılış (Kitap)',
      'أخذ قطعة': 'Taş Alma',
      'أمان الملك': 'Şah Güvenliği',
      'دفاع ذكي': 'Akıllı Savunma',
      'النقلة الوحيدة': 'Tek Hamle',
      'ضغط وهجوم': 'Baskı ve Saldırı',
      'انتشار سليم': 'İyi Gelişim',
      'أفضل اختيار': 'En İyi Seçim'
    };
    return map[arTag] || arTag;
  }

  function translateSummaryToTurkish(analyzedMoves, playerAccuracy, counts, resultLabel) {
    const mistakes = analyzedMoves.filter((m) => ['blunder', 'mistake', 'inaccuracy'].includes(m.classification.key));
    const positives = analyzedMoves.filter((m) => ['brilliant', 'great', 'best'].includes(m.classification.key));
    const tagFreq = {};
    mistakes.forEach((m) => {
      (m.explanationObj?.tags || []).forEach((t) => {
        tagFreq[t] = (tagFreq[t] || 0) + 1;
      });
    });
    const sortedTags = Object.entries(tagFreq).sort((a, b) => b[1] - a[1]);
    const tips = [];

    if (tagFreq['Askıda Taş']) {
      tips.push(`Taşları korumasız bırakma durumu tekrarlandı (${tagFreq['Askıda Taş']} kez). Her hamleden önce "Herhangi bir taşım savunmasız mı kalıyor?" diye kontrol et.`);
    }
    if (tagFreq['Çatal']) {
      tips.push(`Özellikle at ve vezirden gelen **çatal (çift saldırı)** tehditlerine dikkat et (${tagFreq['Çatal']} kez). Değerli taşlarını aynı çatal karelerinde bırakma.`);
    }
    if (tagFreq['Açmaz'] || tagFreq['Şiş']) {
      tips.push(`Fil, kale ve vezir hatlarına dikkat et! Açmaz ve şiş taktikleri bu oyunda sana avantaj kaybettirdi.`);
    }
    if (tagFreq['Şah Mat'] || tagFreq['Kaçırılan Mat'] || tagFreq['Arka Yatay Zayıflığı']) {
      tips.push(`Kendi şahının ve rakip şahın güvenliğini sürekli kontrol et: sakin hamlelerden önce tüm şah çekişlerini incele.`);
    }
    if (tagFreq['Kaçırılan Taş']) {
      tips.push(`Bedava veya kazançlı taş alma fırsatlarını kaçırdın! Hamle yapmadan önce tüm alma hamlelerini (captures) gözden geçir.`);
    }
    if (tips.length === 0) {
      if (mistakes.length === 0) {
        tips.push(`Çok temiz bir oyun! Belirgin bir hata yok. Rakip tehditlerini analiz etmeye aynı odakla devam et.`);
      } else {
        tips.push(`Notlarının çoğu küçük konumsal detaylardı. Kritik anlarda rakibin cevaplarını daha dikkatli değerlendir.`);
      }
    }

    let strength = '';
    if (playerAccuracy >= 85) {
      strength = `%${playerAccuracy.toFixed(1)} doğruluk oranı ve ${positives.length} en iyi hamleyle harika bir performans!`;
    } else if (playerAccuracy >= 70) {
      strength = `%${playerAccuracy.toFixed(1)} doğruluk ile iyi bir oyun; ${positives.length} güçlü hamle oynadın ama birkaç taktik an sonucu etkiledi.`;
    } else {
      strength = `Doğruluğun %${playerAccuracy.toFixed(1)} oldu — aşağıdaki noktalara odaklanırsan hızlıca gelişebilirsin.`;
    }

    return {
      resultLabel,
      strength,
      topPatterns: sortedTags.slice(0, 4).map(([name, count]) => ({ name, count })),
      tips
    };
  }

  function explainMistakeTr(ctx) {
    const { fenBefore, playedMove, prevAnalysis, afterAnalysis, classification, playerColor } = ctx;
    const tags = [];
    const whyParts = [];
    const betterParts = [];
    let headline = '';

    const chessBefore = new Chess(fenBefore);
    const chessAfter = new Chess(playedMove.fenAfter);
    const prevScoreCol = H.scoreForColor(prevAnalysis.score, playerColor);
    const afterScoreCol = H.scoreForColor(afterAnalysis.score, playerColor);
    const evalDrop = (prevScoreCol.cp - afterScoreCol.cp) / 100;
    const punishSim = H.simulatePV(playedMove.fenAfter, afterAnalysis.pv || [], 6);
    const punishFirst = punishSim.steps[0] || null;
    const bestSim = H.simulatePV(fenBefore, prevAnalysis.pv || (prevAnalysis.bestMove ? [prevAnalysis.bestMove] : []), 6);
    const bestFirst = bestSim.steps[0] || null;
    const matBefore = H.materialScore(chessBefore, playerColor);
    const matAfterPlayed = H.materialScore(chessAfter, playerColor);
    const matAfterPunish = punishSim.steps.length > 0 ? H.materialScore(punishSim.finalChess, playerColor) : matAfterPlayed;
    const matAfterBest = bestSim.steps.length > 0 ? H.materialScore(bestSim.finalChess, playerColor) : matBefore;
    const matLostByMistake = matBefore - matAfterPunish;
    const matGainedByBest = matAfterBest - matBefore;

    if (afterScoreCol.type === 'mate' && (afterScoreCol.value < 0 || afterScoreCol.cp <= -9000)) {
      const m = Math.abs(afterScoreCol.value);
      tags.push('Şah Mat');
      if (m === 0) {
        headline = 'Hamlen rakibin şah matıyla oyunu bitirdi!';
        whyParts.push(`Maalesef ${playedMove.san} hamlesi şahını doğrudan mat etti.`);
      } else {
        headline = `Rakibe ${m} hamlede zorunlu mat verdin`;
        const lineStr = punishSim.steps.length > 0 ? ` (${formatPvArabic(punishSim.steps, Math.min(m * 2, 6))})` : '';
        whyParts.push(`${playedMove.san} hamlesinden sonra rakibin ${m} hamlede zorunlu şah matı var${lineStr}.`);
      }
    }

    if (prevScoreCol.type === 'mate' && prevScoreCol.value > 0 && !(afterScoreCol.type === 'mate' && afterScoreCol.value > 0)) {
      const m = Math.abs(prevScoreCol.value);
      tags.push('Kaçırılan Mat');
      if (!headline) headline = `${m} hamlede şah mat fırsatını kaçırdın!`;
      whyParts.push(`${m} hamlede garantili mat vardı ama ${playedMove.san} hamlesiyle bu fırsatı kaçırdın.`);
    }

    const movedPieceVuln = H.evaluatePieceVulnerability(chessAfter.board(), playedMove.to);
    if (movedPieceVuln && H.pieceValue(movedPieceVuln.piece.type) >= 3) {
      const pName = H.pieceName(movedPieceVuln.piece.type, true);
      if (movedPieceVuln.reason === 'undefended') {
        tags.push('Askıda Taş');
        if (!headline) headline = `${playedMove.to} karesinde ${pName} taşını korumasız bıraktın`;
        const attText = movedPieceVuln.attackers.length > 0
          ? ` ve rakip ${movedPieceVuln.attackers[0].sq} karesindeki ${H.pieceName(movedPieceVuln.attackers[0].type, true)} ile bedavaya alabilir`
          : '';
        whyParts.push(`${playedMove.san} hamlesi ${pName} taşını ${playedMove.to} karesinde savunmasız bıraktı${attText}.`);
      } else if (movedPieceVuln.reason === 'lower_attacker' && movedPieceVuln.minAttacker) {
        const attName = H.pieceName(movedPieceVuln.minAttacker.type, true);
        tags.push('Askıda Taş');
        if (!headline) headline = `${pName} taşını daha değersiz bir taşın (${attName}) saldırısına açtın`;
        whyParts.push(`${pName} taşını ${playedMove.to} karesine koydun; rakibin ${attName} (${movedPieceVuln.minAttacker.sq}) bu kareyi kontrol ediyor ve değişim materyal kaybettiriyor.`);
      }
    }

    if (punishFirst) {
      const chessAfterPunish = new Chess(punishFirst.fenAfter);
      const oppFork = H.detectForkAtSquare(chessAfterPunish, punishFirst.to);
      if (oppFork && oppFork.targets.length >= 2) {
        tags.push('Çatal');
        const attName = H.pieceName(oppFork.attacker.type, true);
        if (!headline) headline = `${attName} ile çift saldırıya (çatal) izin verdin`;
        whyParts.push(`Rakip ${punishFirst.san} (${H.describeMoveArabic(punishFirst)}) oynayarak ${attName} ile **çatal** atıyor: ${joinTargetsArabic(oppFork.targets)}.`);
      }
      const oppPins = H.detectPinsFromSquare(chessAfterPunish, punishFirst.to);
      if (oppPins.length > 0) {
        const pin = oppPins[0];
        tags.push('Açmaz');
        if (!headline) headline = `${H.pieceName(pin.pinned.type, true)} taşının açmaza alınmasına izin verdin`;
        whyParts.push(`Rakip ${punishFirst.san} ile ${pin.pinned.sq} karesindeki ${H.pieceName(pin.pinned.type, true)} taşını ${H.pieceName(pin.behind.type, true)} (${pin.behind.sq}) önünde açmaza alıyor.`);
      }
      const oppSkewers = H.detectSkewersFromSquare(chessAfterPunish, punishFirst.to);
      if (oppSkewers.length > 0) {
        const sk = oppSkewers[0];
        tags.push('Şiş');
        if (!headline) headline = `${H.pieceName(sk.attacker.type, true)} ile şiş taktiğine izin verdin`;
        whyParts.push(`Rakip ${punishFirst.san} ile ${H.pieceName(sk.front.type, true)} (${sk.front.sq}) ve arkasındaki ${H.pieceName(sk.behind.type, true)} (${sk.behind.sq}) taşlarını hedef alıyor.`);
      }
      if (punishFirst.captured && punishFirst.to !== playedMove.to && H.pieceValue(punishFirst.captured) >= 3 && whyParts.length === 0) {
        tags.push('Askıda Taş');
        if (!headline) headline = `${punishFirst.to} karesindeki tehdit altındaki ${H.pieceName(punishFirst.captured, true)} taşını korumadın`;
        whyParts.push(`${punishFirst.to} karesindeki ${H.pieceName(punishFirst.captured, true)} tehdit altındaydı; rakip artık ${punishFirst.san} ile doğrudan alabilir.`);
      }
      if (punishFirst.promotion) {
        tags.push('Piyon Terfisi');
        if (!headline) headline = `Rakibin ${H.pieceName(punishFirst.promotion, false)} terfisine izin verdin`;
        whyParts.push(`Rakip piyonunu durduramadın ve şimdi ${punishFirst.san} ile terfi edebiliyor.`);
      }
    }

    if (
      H.hasBackRankWeakness(chessAfter, playerColor) &&
      punishFirst &&
      (punishFirst.piece === 'r' || punishFirst.piece === 'q') &&
      punishFirst.isCheck &&
      ((playerColor === 'w' && punishFirst.to[1] === '1') || (playerColor === 'b' && punishFirst.to[1] === '8'))
    ) {
      tags.push('Arka Yatay Zayıflığı');
      if (!headline) headline = 'Arka yatay zayıflığı (Back-Rank)';
      whyParts.push(`Şahın arka yatayda sıkışmış durumda ve rakip ${punishFirst.san} ile bundan faydalanıyor.`);
    }

    if (matLostByMistake >= 2) {
      if (!tags.includes('Materyal Kaybı')) tags.push('Materyal Kaybı');
      const lossTxt = materialLossText(matLostByMistake);
      if (!headline) headline = `Bu hamle yaklaşık ${lossTxt} kaybettiriyor`;
      whyParts.push(`Hesaba göre rakip şu devam yoluyla **${lossTxt}** kazanabiliyor: ${formatPvArabic(punishSim.steps, 4)}.`);
    }

    if (bestFirst && bestFirst.captured && (!playedMove.captured || H.pieceValue(bestFirst.captured) > H.pieceValue(playedMove.captured))) {
      if (!tags.includes('Kaçırılan Taş') && matGainedByBest >= 1) {
        tags.push('Kaçırılan Taş');
        if (!headline && classification.key !== 'inaccuracy') {
          headline = `${bestFirst.to} karesindeki ${H.pieceName(bestFirst.captured, true)} alma fırsatını kaçırdın`;
        }
        whyParts.push(`Aynı zamanda ${bestFirst.san} ile ${bestFirst.to} karesindeki ${H.pieceName(bestFirst.captured, true)} taşını alma şansını kaçırdın.`);
      }
    }

    if (whyParts.length === 0) {
      const dropStr = evalDrop.toFixed(1);
      if (evalDrop >= 2.5) {
        tags.push('Konumsal Kayıp');
        headline = headline || `Rakibe büyük avantaj verdi (-${dropStr})`;
        whyParts.push(`${playedMove.san} hamlesi konumunu zayıflatıyor ve değerlendirmeyi ${dropStr} piyon düşürüyor.` + (punishFirst ? ` Rakibin en güçlü cevabı: ${punishFirst.san}.` : ''));
      } else {
        tags.push('Doğruluk / Konum');
        headline = headline || 'Küçük bir avantaj kaybettiren hamle';
        whyParts.push(`${playedMove.san} en iyi hamle değil; değerlendirme ${dropStr} kadar rakip lehine kaydı.` + (punishFirst ? ` Rakibin cevabı: ${punishFirst.san}.` : ''));
      }
    }

    if (bestFirst) {
      const chessAfterBest = new Chess(bestFirst.fenAfter);
      const lead = `${playedMove.san} yerine **${bestFirst.san}** (${H.describeMoveArabic(bestFirst)}) oynasaydın daha iyi olurdu, çünkü:`;
      const reasons = [];
      if (prevScoreCol.type === 'mate' && prevScoreCol.value > 0) {
        reasons.push(`${Math.abs(prevScoreCol.value)} hamlede zorunlu şah mat yapıyordun!`);
      }
      const myFork = H.detectForkAtSquare(chessAfterBest, bestFirst.to);
      if (myFork && myFork.targets.length >= 2) {
        if (!tags.includes('Kaçırılan Çatal')) tags.push('Kaçırılan Çatal');
        reasons.push(`${H.pieceName(myFork.attacker.type, true)} ile ${joinTargetsArabic(myFork.targets)} taşlarına **çatal** atıyordun.`);
      }
      const myPins = H.detectPinsFromSquare(chessAfterBest, bestFirst.to);
      if (myPins.length > 0) {
        reasons.push(`Rakibin ${H.pieceName(myPins[0].pinned.type, true)} taşını (${myPins[0].pinned.sq}) açmaza alıyordun.`);
      }
      if (bestFirst.captured) {
        reasons.push(`${bestFirst.to} karesindeki ${H.pieceName(bestFirst.captured, true)} taşını alarak materyal üstünlüğü kuruyordun.`);
      }
      if (bestFirst.san === 'O-O' || bestFirst.san === 'O-O-O') {
        reasons.push(`Rok yaparak şahını güvene alıyordun.`);
      }
      if (matGainedByBest >= 2 && reasons.length === 0) {
        reasons.push(`Devamında yaklaşık **${materialLossText(matGainedByBest)}** kazanıyordun.`);
      }
      if (reasons.length === 0) {
        reasons.push(`Taş koordinasyonunu ve ${H.formatEval(prevScoreCol)} değerlendirmesini koruyordun.`);
      }
      betterParts.push(lead + ' ' + reasons.join(' '));
      if (bestSim.steps.length >= 2) {
        betterParts.push(`Beklenen devam yolu: ${formatPvArabic(bestSim.steps, 4)}`);
      }
    }

    return {
      headline: headline || `${playedMove.san}: ${classification.label}`,
      whyMistake: whyParts.join(' '),
      betterMoveExplanation: betterParts.join('\n'),
      punishmentText: punishSim.steps.length > 0 ? formatPvArabic(punishSim.steps, 4) : '',
      tags: Array.from(new Set(tags))
    };
  }

  function explainPositiveTr(ctx) {
    const { fenBefore, playedMove, afterAnalysis, classification, playerColor } = ctx;
    const chessBefore = new Chess(fenBefore);
    const chessAfter = new Chess(playedMove.fenAfter);
    const afterScoreCol = H.scoreForColor(afterAnalysis.score, playerColor);
    const tags = [];
    const reasons = [];

    if (classification.key === 'brilliant') {
      tags.push('Müthiş Fedâ');
      reasons.push(`Harika fedâ! ${playedMove.to} karesinde ${H.pieceName(playedMove.piece, true)} fedâsı kesin bir üstünlük açıyor.`);
    }
    if (classification.key === 'book') {
      tags.push('Açılış (Kitap)');
      reasons.push(`Bilinen ve sağlam bir açılış hamlesi.`);
    }
    if (afterScoreCol.type === 'mate' && afterScoreCol.value > 0) {
      tags.push('Şah Mat');
      reasons.push(`Tebrikler! ${Math.abs(afterScoreCol.value)} hamlede zorunlu mat buldun!`);
    }
    const myFork = H.detectForkAtSquare(chessAfter, playedMove.to);
    if (myFork && myFork.targets.length >= 2) {
      tags.push('Çatal');
      reasons.push(`${H.pieceName(myFork.attacker.type, true)} ile aynı anda ${joinTargetsArabic(myFork.targets)} taşlarına **çatal** attın.`);
    }
    const myPins = H.detectPinsFromSquare(chessAfter, playedMove.to);
    if (myPins.length > 0) {
      tags.push('Açmaz');
      reasons.push(`Rakibin ${H.pieceName(myPins[0].pinned.type, true)} taşını ${myPins[0].pinned.sq} karesinde açmaza aldın.`);
    }
    if (playedMove.captured && H.pieceValue(playedMove.captured) >= 3) {
      tags.push('Taş Alma');
      reasons.push(`${playedMove.to} karesindeki ${H.pieceName(playedMove.captured, true)} taşını alarak materyal kazandın.`);
    }
    if (playedMove.san === 'O-O' || playedMove.san === 'O-O-O') {
      tags.push('Şah Güvenliği');
      reasons.push(`Harika rok kararı: şahını güvene aldın ve kaleleri bağladın.`);
    }
    const hangingBefore = H.findHangingPieces(chessBefore, playerColor);
    const hangingAfter = H.findHangingPieces(chessAfter, playerColor);
    if (hangingBefore.length > hangingAfter.length) {
      const saved = hangingBefore.find((hb) => !hangingAfter.some((ha) => ha.sq === hb.sq && ha.piece.type === hb.piece.type));
      if (saved && H.pieceValue(saved.piece.type) >= 3) {
        tags.push('Akıllı Savunma');
        reasons.push(`${saved.sq} karesinde tehdit altındaki ${H.pieceName(saved.piece.type, true)} taşını kurtardın.`);
      }
    }
    if (classification.key === 'great' && reasons.length === 0) {
      tags.push('Tek Hamle');
      reasons.push(`Bu zor konumda avantajı koruyan neredeyse **tek güçlü hamle** buydu!`);
    }
    if (reasons.length === 0) {
      if (playedMove.isCheck) {
        tags.push('Baskı ve Saldırı');
        reasons.push(`Rakip şaha baskıyı ve inisiyatifi koruyan mükemmel bir şah.`);
      } else if (['n', 'b'].includes(playedMove.piece) && playedMove.moveNumber <= 12) {
        tags.push('İyi Gelişim');
        reasons.push(`Açılışta ${H.pieceName(playedMove.piece, true)} taşını motorun tercihiyle uyumlu şekilde geliştirdin.`);
      } else {
        tags.push('En İyi Seçim');
        reasons.push(`Stockfish önerisiyle eşleşen dengeli ve doğru bir hamle.`);
      }
    }

    return {
      headline: `${classification.label}: ${playedMove.san}`,
      explanation: reasons.join(' '),
      tags: Array.from(new Set(tags))
    };
  }

  function describePieceCaptureTarget(step) {
    if (!step || !step.captured) return '';
    return `${H.pieceName(step.captured, true)} على ${step.to}`;
  }

  /* Detect why a move is a mistake/blunder/inaccuracy and explain the better alternative */
  function explainMistake(ctx) {
    if (isTr()) return explainMistakeTr(ctx);
    const {
      fenBefore,
      playedMove,     // { from, to, san, piece, color, captured, promotion, fenAfter }
      prevAnalysis,   // { bestMove, pv, score, secondScore } (for fenBefore)
      afterAnalysis,  // { bestMove, pv, score } (for fenAfter)
      classification, // { key, label, symbol }
      playerColor
    } = ctx;

    const tags = [];
    const whyParts = [];
    const betterParts = [];
    let headline = '';

    const enemyColor = H.oppColor(playerColor);
    const chessBefore = new Chess(fenBefore);
    const chessAfter = new Chess(playedMove.fenAfter);

    const prevScoreCol = H.scoreForColor(prevAnalysis.score, playerColor);
    const afterScoreCol = H.scoreForColor(afterAnalysis.score, playerColor);
    const evalDrop = (prevScoreCol.cp - afterScoreCol.cp) / 100;

    // Simulate opponent's punishment PV after our mistake
    const punishSim = H.simulatePV(playedMove.fenAfter, afterAnalysis.pv || [], 6);
    const punishFirst = punishSim.steps[0] || null;

    // Simulate our better move PV from fenBefore
    const bestSim = H.simulatePV(fenBefore, prevAnalysis.pv || (prevAnalysis.bestMove ? [prevAnalysis.bestMove] : []), 6);
    const bestFirst = bestSim.steps[0] || null;

    // Material baselines
    const matBefore = H.materialScore(chessBefore, playerColor);
    const matAfterPlayed = H.materialScore(chessAfter, playerColor);
    const matAfterPunish = punishSim.steps.length > 0
      ? H.materialScore(punishSim.finalChess, playerColor)
      : matAfterPlayed;
    const matAfterBest = bestSim.steps.length > 0
      ? H.materialScore(bestSim.finalChess, playerColor)
      : matBefore;

    const matLostByMistake = matBefore - matAfterPunish;
    const matGainedByBest = matAfterBest - matBefore;

    // ─── PART 1: WHY WAS MY MOVE A MISTAKE? ───

    // 1A. Allowed forced checkmate
    if (afterScoreCol.type === 'mate' && (afterScoreCol.value < 0 || afterScoreCol.cp <= -9000)) {
      const m = Math.abs(afterScoreCol.value);
      tags.push('كش مات');
      if (m === 0) {
        if (!headline) headline = 'نقلتك أنهت المباراة بكش مات ضدك!';
        whyParts.push(`للأسف، نقلة ${playedMove.san} تسببت في كش مات فوري لملكك وانتهت المباراة.`);
      } else {
        if (!headline) headline = `سمحت لخصمك بكش مات في ${m === 1 ? 'نقلة واحدة' : m === 2 ? 'نقلتين' : m + ' نقلات'}`;
        const lineStr = punishSim.steps.length > 0 ? ` (${formatPvArabic(punishSim.steps, Math.min(m * 2, 6))})` : '';
        whyParts.push(
          `بسبب نقلة ${playedMove.san} أصبح ملكك في وضع خطير جداً، وصار عند خصمك كش مات إجباري في ${m === 1 ? 'نقلة واحدة' : m === 2 ? 'نقلتين' : m + ' نقلات'}${lineStr}.`
        );
      }
    }

    // 1B. Missed forced checkmate
    if (prevScoreCol.type === 'mate' && prevScoreCol.value > 0 && !(afterScoreCol.type === 'mate' && afterScoreCol.value > 0)) {
      const m = Math.abs(prevScoreCol.value);
      tags.push('تفويت كش مات');
      if (!headline) headline = `فوّت فرصة كش مات في ${m === 1 ? 'نقلة واحدة' : m === 2 ? 'نقلتين' : m + ' نقلات'}!`;
      whyParts.push(
        `كان عندك كش مات إجباري مضمون في ${m === 1 ? 'نقلة واحدة' : m === 2 ? 'نقلتين' : m + ' نقلات'} لكن نقلة ${playedMove.san} ضيعت الفرصة وأرجعت خصمك للمباراة.`
      );
    }

    // 1C. Did the played piece itself land on a hanging square?
    const movedPieceVuln = H.evaluatePieceVulnerability(chessAfter.board(), playedMove.to);
    if (movedPieceVuln && H.pieceValue(movedPieceVuln.piece.type) >= 3) {
      const pName = H.pieceName(movedPieceVuln.piece.type, true);
      if (movedPieceVuln.reason === 'undefended') {
        tags.push('قطعة معلّقة');
        if (!headline) headline = `تركت ${pName} بدون حماية على ${playedMove.to}`;
        const attText = movedPieceVuln.attackers.length > 0
          ? ` ويمكن لخصمك أخذه مجاناً باستخدام ${H.pieceName(movedPieceVuln.attackers[0].type, true)} من ${movedPieceVuln.attackers[0].sq}`
          : '';
        whyParts.push(`نقلة ${playedMove.san} وضعت ${pName} في مربع ${playedMove.to} بدون أي حماية${attText}.`);
      } else if (movedPieceVuln.reason === 'lower_attacker' && movedPieceVuln.minAttacker) {
        const attName = H.pieceName(movedPieceVuln.minAttacker.type, true);
        tags.push('قطعة معلّقة');
        if (!headline) headline = `عرضت ${pName} للهجوم من قطعة أرخص (${attName})`;
        whyParts.push(
          `وضعت ${pName} في ${playedMove.to} وهو مربع مراقب من ${attName} الخاص بخصمك (${movedPieceVuln.minAttacker.sq}). حتى لو كانت قطعتك محمية، التبادل هنا يخسّرك مادة.`
        );
      }
    }

    // 1D. Check opponent's punishment tactics (fork, pin, skewer, direct capture, back-rank mate)
    if (punishFirst) {
      const chessAfterPunish = new Chess(punishFirst.fenAfter);

      // Fork by opponent
      const oppFork = H.detectForkAtSquare(chessAfterPunish, punishFirst.to);
      if (oppFork && oppFork.targets.length >= 2) {
        tags.push('شوكة');
        const attName = H.pieceName(oppFork.attacker.type, true);
        const targetsText = joinTargetsArabic(oppFork.targets);
        if (!headline) headline = `سمحت بـ شوكة مزدوجة من ${attName}`;
        whyParts.push(
          `هذه النقلة سمحت لخصمك بلعب ${punishFirst.san} (${H.describeMoveArabic(punishFirst)})، وبهذا يعمل **شوكة (هجوم مزدوج)** بـ${attName} على ${targetsText} في نفس الوقت، فما بتقدر تحمي القطعتين معاً.`
        );
      }

      // Pin by opponent
      const oppPins = H.detectPinsFromSquare(chessAfterPunish, punishFirst.to);
      if (oppPins.length > 0) {
        const pin = oppPins[0];
        tags.push('تثبيت');
        const attName = H.pieceName(pin.attacker.type, true);
        const pinnedName = H.pieceName(pin.pinned.type, true);
        const behindName = H.pieceName(pin.behind.type, true);
        if (!headline) headline = `سمحت بتثبيت ${pinnedName} أمام ${behindName}`;
        whyParts.push(
          `بعد نقلتك يقدر خصمك يلعب ${punishFirst.san} ويثبّت ${pinnedName} على ${pin.pinned.sq} أمام ${behindName} (${pin.behind.sq}) باستخدام ${attName}. ${pin.absolute ? 'وبما إنه مثبت أمام الملك فما تقدر تحركه أصلاً!' : 'فإذا تحرك يخسر قطعة أثمن خلفه.'}`
        );
      }

      // Skewer by opponent
      const oppSkewers = H.detectSkewersFromSquare(chessAfterPunish, punishFirst.to);
      if (oppSkewers.length > 0) {
        const sk = oppSkewers[0];
        tags.push('سيخ');
        if (!headline) headline = `سمحت بهجوم نافذ (سيخ) من ${H.pieceName(sk.attacker.type, true)}`;
        whyParts.push(
          `خصمك يرد بـ ${punishFirst.san} ليهاجم ${H.pieceName(sk.front.type, true)} (${sk.front.sq}) وخلفه مباشرة ${H.pieceName(sk.behind.type, true)} (${sk.behind.sq})، فلما تبعد القطعة الأولى يخسر الثانية.`
        );
      }

      // Opponent captures an already-hanging piece we ignored
      if (
        punishFirst.captured &&
        punishFirst.to !== playedMove.to &&
        H.pieceValue(punishFirst.captured) >= 3 &&
        whyParts.length === 0
      ) {
        const capName = H.pieceName(punishFirst.captured, true);
        const attackerName = H.pieceName(punishFirst.piece, true);
        tags.push('قطعة معلّقة');
        if (!headline) headline = `تجاهلت ${capName} المهدد على ${punishFirst.to}`;
        whyParts.push(
          `كان ${capName} على مربع ${punishFirst.to} تحت التهديد أو غير محمي بشكل كافٍ، ونقلتك ${playedMove.san} ما أنقذته. يقدر خصمك الآن يأخذه مباشرة بـ ${punishFirst.san} (${attackerName}).`
        );
      }

      // Opponent promotes pawn
      if (punishFirst.promotion) {
        tags.push('ترقية بيدق');
        if (!headline) headline = `سمحت لخصمك بترقية بيدق إلى ${H.pieceName(punishFirst.promotion, false)}`;
        whyParts.push(
          `نقلتك ما أوقفت بيدق خصمك، والآن يقدر يرقيه مباشرة بالنقلة ${punishFirst.san} ويكسب تفوق ساحق.`
        );
      }
    }

    // 1E. Back-rank weakness warning
    if (
      H.hasBackRankWeakness(chessAfter, playerColor) &&
      punishFirst &&
      (punishFirst.piece === 'r' || punishFirst.piece === 'q') &&
      punishFirst.isCheck &&
      ((playerColor === 'w' && punishFirst.to[1] === '1') || (playerColor === 'b' && punishFirst.to[1] === '8'))
    ) {
      tags.push('ضعف الصف الخلفي');
      if (!headline) headline = 'مشكلة ضعف الصف الخلفي (Back-Rank)';
      whyParts.push(
        `ملكك محصور في الصف الأخير خلف بيادقه بدون مربع هروب، وخصمك يستغل هذا بالهجوم على الصف الخلفي بالنقلة ${punishFirst.san}.`
      );
    }

    // 1F. Significant material loss in opponent's tactical continuation
    if (matLostByMistake >= 2) {
      if (!tags.includes('خسارة مادة')) tags.push('خسارة مادة');
      const lossTxt = materialLossText(matLostByMistake);
      if (!headline) headline = `تخسر بسببها ${lossTxt}`;
      const pvText = formatPvArabic(punishSim.steps, 4);
      whyParts.push(
        `إذا حسبنا التبادل بعد هذه النقلة، خصمك بيقدر يكسب ما يعادل **${lossTxt}** عبر التسلسل: ${pvText}.`
      );
    }

    // 1G. Missed capturing a free/hanging enemy piece
    if (bestFirst && bestFirst.captured && (!playedMove.captured || H.pieceValue(bestFirst.captured) > H.pieceValue(playedMove.captured))) {
      const targetName = H.pieceName(bestFirst.captured, true);
      if (!tags.includes('تفويت أخذ قطعة') && matGainedByBest >= 1) {
        tags.push('تفويت أخذ قطعة');
        if (!headline && classification.key !== 'inaccuracy') {
          headline = `فوّت فرصة أخذ ${targetName} على ${bestFirst.to}`;
        }
        whyParts.push(
          `في نفس الوقت، فوّت فرصة ممتازة لأخذ ${targetName} على مربع ${bestFirst.to} بالنقلة ${bestFirst.san}.`
        );
      }
    }

    // 1H. King safety / opening / positional fallback if no sharp tactic caught
    if (whyParts.length === 0) {
      const dropStr = evalDrop.toFixed(1);
      if (!playedMove.captured && !punishFirst?.captured) {
        if (evalDrop >= 2.5) {
          tags.push('خسارة موقع/مبادرة');
          headline = headline || `أعطت خصمك أفضلية كبيرة (${dropStr}-)`;
          whyParts.push(
            `النقلة ${playedMove.san} تضعف موقعك وتسمح لخصمك بالسيطرة على المبادرة (التقييم هبط بمقدار ${dropStr} بيدق).` +
            (punishFirst ? ` رد الخصم الأقوى هو ${punishFirst.san} (${H.describeMoveArabic(punishFirst)}).` : '')
          );
        } else {
          tags.push('دقة / موقع');
          headline = headline || `نقلة غير دقيقة أضاعت بعض الأفضلية`;
          whyParts.push(
            `النقلة ${playedMove.san} ليست الأفضل هنا لأنها تفقد جزءاً من أفضلية الموقع أو تضيّع نقلة (تمبو). التقييم تحوّل لصالح الخصم بمقدار ${dropStr}.` +
            (punishFirst ? ` خصمك يستفيد بالنقلة ${punishFirst.san}.` : '')
          );
        }
      } else {
        headline = headline || `تبادل أو نقلة لصالح الخصم`;
        whyParts.push(
          `بعد ${playedMove.san} يتحسن وضع خصمك بشكل واضح (انخفاض التقييم بمقدار ${dropStr})` +
          (punishFirst ? ` لأنه يرد بـ ${punishFirst.san} (${H.describeMoveArabic(punishFirst)}).` : '.')
        );
      }
    }

    // ─── PART 2: WHAT IF I PLAYED THE BETTER MOVE? ───
    if (bestFirst) {
      const chessAfterBest = new Chess(bestFirst.fenAfter);
      let lead = `لو لعبت **${bestFirst.san}** (${H.describeMoveArabic(bestFirst)}) بدلاً من ${playedMove.san} كان صار أفضل، لأنك:`;
      const reasons = [];

      // Best move is mate
      if (prevScoreCol.type === 'mate' && prevScoreCol.value > 0) {
        const m = Math.abs(prevScoreCol.value);
        reasons.push(`تفرض كش مات إجباري في ${m === 1 ? 'نقلة واحدة' : m === 2 ? 'نقلتين' : m + ' نقلات'} وتنهي المباراة فوراً!`);
      }

      // Best move creates a fork
      const myFork = H.detectForkAtSquare(chessAfterBest, bestFirst.to);
      if (myFork && myFork.targets.length >= 2) {
        if (!tags.includes('تفويت شوكة')) tags.push('تفويت شوكة');
        reasons.push(
          `تعمل **شوكة (هجوم مزدوج)** بـ${H.pieceName(myFork.attacker.type, true)} على ${joinTargetsArabic(myFork.targets)} وتربح مادة مضمونة.`
        );
      }

      // Best move creates a pin
      const myPins = H.detectPinsFromSquare(chessAfterBest, bestFirst.to);
      if (myPins.length > 0) {
        const pin = myPins[0];
        reasons.push(
          `تثبّت ${H.pieceName(pin.pinned.type, true)} خصمك (${pin.pinned.sq}) أمام ${H.pieceName(pin.behind.type, true)} (${pin.behind.sq}) وتضغط عليه.`
        );
      }

      // Best move creates a skewer
      const mySkewers = H.detectSkewersFromSquare(chessAfterBest, bestFirst.to);
      if (mySkewers.length > 0) {
        const sk = mySkewers[0];
        reasons.push(
          `توجّه هجوم نافذ (سيخ) ضد ${H.pieceName(sk.front.type, true)} و${H.pieceName(sk.behind.type, true)}.`
        );
      }

      // Best move captures a valuable piece
      if (bestFirst.captured) {
        reasons.push(`تأخذ ${H.pieceName(bestFirst.captured, true)} على مربع ${bestFirst.to} وتستفيد من تفوق مادي.`);
      }

      // Best move promotes
      if (bestFirst.promotion) {
        reasons.push(`ترقّي بيدقك إلى ${H.pieceName(bestFirst.promotion, false)} وتقلب الموازين فوراً.`);
      }

      // Best move saves a hanging piece that existed before!
      const hangingBefore = H.findHangingPieces(chessBefore, playerColor);
      const hangingAfterBest = H.findHangingPieces(chessAfterBest, playerColor);
      if (hangingBefore.length > hangingAfterBest.length) {
        const saved = hangingBefore.find((hb) => !hangingAfterBest.some((ha) => ha.sq === hb.sq && ha.piece.type === hb.piece.type));
        if (saved && H.pieceValue(saved.piece.type) >= 3) {
          reasons.push(`تنقذ أو تحمي ${H.pieceName(saved.piece.type, true)} الذي كان مهدداً على ${saved.sq}.`);
        }
      }

      // Best move castles
      if (bestFirst.san === 'O-O' || bestFirst.san === 'O-O-O') {
        reasons.push(`تحمي ملكك في مكان آمن بالتبييت وتدخل القلعة للعب.`);
      }

      // Best move prevents opponent's mate/punishment
      if (afterScoreCol.type === 'mate' && afterScoreCol.value < 0 && prevScoreCol.type !== 'mate') {
        reasons.push(`تمنع كش المات وتؤمّن ملكك تماماً.`);
      }

      // Best move wins material over PV
      if (matGainedByBest >= 2 && reasons.length === 0) {
        reasons.push(`تربح ما يعادل **${materialLossText(matGainedByBest)}** بعد استكمال التسلسل.`);
      }

      // Best move is check
      if (bestFirst.isCheck && reasons.length === 0) {
        reasons.push(`توجّه كش مزعج لملك الخصم وتكسب المبادرة وزخم الهجوم.`);
      }

      // Fallback positional benefit
      if (reasons.length === 0) {
        const bestEvalText = H.formatEval(prevScoreCol);
        reasons.push(`تحافظ على توازن وتنسيق قطعك بتقييم أفضل (${bestEvalText}) وتمنع خصمك من أي رد تكتيكي مؤذٍ.`);
      }

      betterParts.push(lead + ' ' + reasons.join(' '));

      if (bestSim.steps.length >= 2) {
        betterParts.push(`التسلسل المتوقع لو لعبتها: ${formatPvArabic(bestSim.steps, 4)}`);
      }
    }

    const punishmentText = punishSim.steps.length > 0
      ? formatPvArabic(punishSim.steps, 4)
      : '';

    return {
      headline: headline || `${classification.label} في النقلة ${playedMove.san}`,
      whyMistake: whyParts.join(' '),
      betterMoveExplanation: betterParts.join('\n'),
      punishmentText,
      tags: Array.from(new Set(tags))
    };
  }

  /* Explain a positive/strong move (brilliant, great, best, excellent) */
  function explainPositive(ctx) {
    if (isTr()) return explainPositiveTr(ctx);
    const {
      fenBefore,
      playedMove,
      prevAnalysis,
      afterAnalysis,
      classification,
      playerColor
    } = ctx;

    const chessBefore = new Chess(fenBefore);
    const chessAfter = new Chess(playedMove.fenAfter);
    const afterScoreCol = H.scoreForColor(afterAnalysis.score, playerColor);
    const tags = [];
    const reasons = [];

    if (classification.key === 'brilliant') {
      tags.push('تضحية عبقرية');
      reasons.push(`نقلة عبقرية! تضحية محسوبة بـ${H.pieceName(playedMove.piece, true)} على ${playedMove.to} تفتح عليك تفوقاً حاسماً.`);
    }

    if (classification.key === 'book') {
      tags.push('افتتاحية (كتاب)');
      reasons.push(`نقلة كتاب افتتاحية معروفة وسليمة في بداية المباراة.`);
    }

    if (afterScoreCol.type === 'mate' && afterScoreCol.value > 0) {
      tags.push('كش مات');
      const m = Math.abs(afterScoreCol.value);
      reasons.push(`أحسنت! أوجدت كش مات إجباري في ${m === 1 ? 'نقلة واحدة' : m === 2 ? 'نقلتين' : m + ' نقلات'}!`);
    }

    const myFork = H.detectForkAtSquare(chessAfter, playedMove.to);
    if (myFork && myFork.targets.length >= 2) {
      tags.push('شوكة');
      reasons.push(`عملت **شوكة رائعة** بـ${H.pieceName(myFork.attacker.type, true)} هاجمت بها ${joinTargetsArabic(myFork.targets)} في نفس الوقت.`);
    }

    const myPins = H.detectPinsFromSquare(chessAfter, playedMove.to);
    if (myPins.length > 0) {
      const pin = myPins[0];
      tags.push('تثبيت');
      reasons.push(`ثبّت ${H.pieceName(pin.pinned.type, true)} خصمك على ${pin.pinned.sq} أمام ${H.pieceName(pin.behind.type, true)}.`);
    }

    const mySkewers = H.detectSkewersFromSquare(chessAfter, playedMove.to);
    if (mySkewers.length > 0) {
      const sk = mySkewers[0];
      tags.push('سيخ');
      reasons.push(`نفّذت هجوم نافذ (سيخ) على ${H.pieceName(sk.front.type, true)} و${H.pieceName(sk.behind.type, true)}.`);
    }

    if (playedMove.captured && H.pieceValue(playedMove.captured) >= 3) {
      tags.push('أخذ قطعة');
      reasons.push(`أخذت ${H.pieceName(playedMove.captured, true)} على مربع ${playedMove.to} وكسبت أفضلية مادية.`);
    }

    if (playedMove.san === 'O-O' || playedMove.san === 'O-O-O') {
      tags.push('أمان الملك');
      reasons.push(`قرار ممتاز بالتبييت: أمّنت ملكك وربطت القلاع في الوقت المناسب.`);
    }

    // Saved a hanging piece
    const hangingBefore = H.findHangingPieces(chessBefore, playerColor);
    const hangingAfter = H.findHangingPieces(chessAfter, playerColor);
    if (hangingBefore.length > hangingAfter.length) {
      const saved = hangingBefore.find((hb) => !hangingAfter.some((ha) => ha.sq === hb.sq && ha.piece.type === hb.piece.type));
      if (saved && H.pieceValue(saved.piece.type) >= 3) {
        tags.push('دفاع ذكي');
        reasons.push(`أنقذت ${H.pieceName(saved.piece.type, true)} الذي كان مهدداً على ${saved.sq}.`);
      }
    }

    if (classification.key === 'great' && reasons.length === 0) {
      tags.push('النقلة الوحيدة');
      reasons.push(`نقلة ممتازة جداً! كانت تقريباً **النقلة الوحيدة القوية** في هذا الموقف الصعب وأبقَت تفوقك.`);
    }

    if (reasons.length === 0) {
      if (playedMove.isCheck) {
        tags.push('ضغط وهجوم');
        reasons.push(`كش ممتاز يحافظ على الضغط والمبادرة ضد ملك خصمك.`);
      } else if (['n', 'b'].includes(playedMove.piece) && playedMove.moveNumber <= 12) {
        tags.push('انتشار سليم');
        reasons.push(`انتشار وتطوير سليم لـ${H.pieceName(playedMove.piece, true)} في مرحلة الافتتاح، متطابق مع اختيار المحرك.`);
      } else {
        tags.push('أفضل اختيار');
        reasons.push(`نقلة دقيقة ومتوازنة تتطابق مع توصية Stockfish وتحافظ على جودة موقعك.`);
      }
    }

    return {
      headline: `${classification.label}: ${playedMove.san}`,
      explanation: reasons.join(' '),
      tags: Array.from(new Set(tags))
    };
  }

  /* Overall coaching report & recurring patterns summary */
  function buildGameSummary(analyzedMoves, playerAccuracy, counts, resultLabel) {
    if (isTr()) return translateSummaryToTurkish(analyzedMoves, playerAccuracy, counts, resultLabel);
    const mistakes = analyzedMoves.filter((m) => ['blunder', 'mistake', 'inaccuracy'].includes(m.classification.key));
    const positives = analyzedMoves.filter((m) => ['brilliant', 'great', 'best'].includes(m.classification.key));

    // Count tag occurrences across mistakes
    const tagFreq = {};
    mistakes.forEach((m) => {
      (m.explanationObj?.tags || []).forEach((t) => {
        tagFreq[t] = (tagFreq[t] || 0) + 1;
      });
    });

    const sortedTags = Object.entries(tagFreq).sort((a, b) => b[1] - a[1]);
    const tips = [];

    if (tagFreq['قطعة معلّقة']) {
      tips.push(`تكرر عندك ترك قطع بدون حماية (${tagFreq['قطعة معلّقة']} مرات). قبل ما تضغط على أي نقلة، اسأل نفسك ثانية وحدة: "هل في قطعة عندي بتصير مكشوفة أو غير محمية؟"`);
    }
    if (tagFreq['شوكة']) {
      tips.push(`انتبه من تهديدات **الشوكة (الهجوم المزدوج)** خصوصاً من الحصان والوزير (${tagFreq['شوكة']} مرة). حاول ما تترك قطعتين غاليتين (أو الملك والوزير) في مربعات يهاجمهم نفس الحصان أو نفس الخط.`);
    }
    if (tagFreq['تثبيت'] || tagFreq['سيخ']) {
      tips.push(`انتبه من خطوط الفيل والقلعة والوزير! التثبيت والسيخ كلّفوك أفضلية في هذه المباراة.`);
    }
    if (tagFreq['كش مات'] || tagFreq['تفويت كش مات'] || tagFreq['ضعف الصف الخلفي']) {
      tips.push(`راقب أمان ملكك وأمان ملك الخصم باستمرار: افحص الكشات (Checks) أولاً قبل أي نقلة هادئة.`);
    }
    if (tagFreq['تفويت أخذ قطعة']) {
      tips.push(`فوّت أخذ قطعة مجانية أو أفضل من تبادلك! تعوّد تفحص كل عمليات الأخذ الممكنة (Captures) قبل ما تقرر نقلتك.`);
    }

    if (tips.length === 0) {
      if (mistakes.length === 0) {
        tips.push(`أداء نظيف جداً! ما كان عندك أي أخطاء تذكر. استمر على نفس التركيز في تحليل تهديدات الخصم.`);
      } else {
        tips.push(`معظم ملاحظاتك كانت دقيقة وموضعية. حاول تأخذ وقتك أكثر في اللحظات الحاسمة لتقييم ردود خصمك المتوقعة.`);
      }
    }

    // Strength summary
    let strength = '';
    if (playerAccuracy >= 85) {
      strength = `مستوى ممتاز جداً بدقة ${playerAccuracy.toFixed(1)}% مع ${positives.length} نقلة مطابقة للأفضل!`;
    } else if (playerAccuracy >= 70) {
      strength = `أداء جيد بدقة ${playerAccuracy.toFixed(1)}%، لعبت ${positives.length} نقلة قوية لكن في كم لحظة تكتيكية قلبت النتيجة.`;
    } else {
      strength = `دقتك كانت ${playerAccuracy.toFixed(1)}% — في فرص واضحة تقدر تتطور فيها بسرعة إذا ركزت على النقاط تحت.`;
    }

    return {
      resultLabel,
      strength,
      topPatterns: sortedTags.slice(0, 4).map(([name, count]) => ({ name, count })),
      tips
    };
  }

  global.TacticsExplainer = {
    explainMistake,
    explainPositive,
    buildGameSummary
  };
})(window);
