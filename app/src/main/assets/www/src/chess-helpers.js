/* Chess geometry, tactic detection, material & Arabic helpers */
(function (global) {
  'use strict';

  const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

  const PIECE_NAMES = {
    p: { bare: 'بيدق', def: 'البيدق', plural: 'بيادق' },
    n: { bare: 'حصان', def: 'الحصان', plural: 'أحصنة' },
    b: { bare: 'فيل', def: 'الفيل', plural: 'فيلة' },
    r: { bare: 'قلعة', def: 'القلعة', plural: 'قلاع' },
    q: { bare: 'وزير', def: 'الوزير', plural: 'وزراء' },
    k: { bare: 'ملك', def: 'الملك', plural: 'ملوك' }
  };

  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  const I18N = () => global.CoachI18n || null;

  function pieceName(type, definite = true) {
    const i18n = I18N();
    if (i18n) return i18n.pieceName(type, definite);
    const info = PIECE_NAMES[type] || PIECE_NAMES.p;
    return definite ? info.def : info.bare;
  }

  function pieceValue(type) {
    return PIECE_VALUES[type] || 0;
  }

  function oppColor(c) {
    return c === 'w' ? 'b' : 'w';
  }

  function colorName(c) {
    const i18n = I18N();
    if (i18n) return i18n.colorName(c);
    return c === 'w' ? 'الأبيض' : 'الأسود';
  }

  function sqToCoords(sq) {
    const file = sq.charCodeAt(0) - 97;
    const rank = 8 - parseInt(sq[1], 10);
    return { r: rank, c: file };
  }

  function coordsToSq(r, c) {
    if (r < 0 || r > 7 || c < 0 || c > 7) return null;
    return FILES[c] + (8 - r);
  }

  function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  /* Returns all squares occupied by pieces of `byColor` attacking `targetSq` */
  function getAttackers(board, targetSq, byColor) {
    const { r: tr, c: tc } = sqToCoords(targetSq);
    const attackers = [];

    // Pawns
    const pawnDir = byColor === 'w' ? 1 : -1; // white pawns attack from row tr+1 to tr
    for (const dc of [-1, 1]) {
      const pr = tr + pawnDir;
      const pc = tc + dc;
      if (inBounds(pr, pc)) {
        const piece = board[pr][pc];
        if (piece && piece.color === byColor && piece.type === 'p') {
          attackers.push({ sq: coordsToSq(pr, pc), type: 'p', color: byColor });
        }
      }
    }

    // Knights
    const knightDeltas = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1]
    ];
    for (const [dr, dc] of knightDeltas) {
      const nr = tr + dr;
      const nc = tc + dc;
      if (inBounds(nr, nc)) {
        const piece = board[nr][nc];
        if (piece && piece.color === byColor && piece.type === 'n') {
          attackers.push({ sq: coordsToSq(nr, nc), type: 'n', color: byColor });
        }
      }
    }

    // King
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const kr = tr + dr;
        const kc = tc + dc;
        if (inBounds(kr, kc)) {
          const piece = board[kr][kc];
          if (piece && piece.color === byColor && piece.type === 'k') {
            attackers.push({ sq: coordsToSq(kr, kc), type: 'k', color: byColor });
          }
        }
      }
    }

    // Sliding pieces: orthogonals (rook, queen) and diagonals (bishop, queen)
    const orthDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of orthDirs) {
      let r = tr + dr;
      let c = tc + dc;
      while (inBounds(r, c)) {
        const piece = board[r][c];
        if (piece) {
          if (piece.color === byColor && (piece.type === 'r' || piece.type === 'q')) {
            attackers.push({ sq: coordsToSq(r, c), type: piece.type, color: byColor });
          }
          break;
        }
        r += dr;
        c += dc;
      }
    }

    const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, dc] of diagDirs) {
      let r = tr + dr;
      let c = tc + dc;
      while (inBounds(r, c)) {
        const piece = board[r][c];
        if (piece) {
          if (piece.color === byColor && (piece.type === 'b' || piece.type === 'q')) {
            attackers.push({ sq: coordsToSq(r, c), type: piece.type, color: byColor });
          }
          break;
        }
        r += dr;
        c += dc;
      }
    }

    return attackers;
  }

  /* Squares occupied by `targetColor` pieces attacked by the piece on `fromSq` */
  function getAttackedTargets(board, fromSq, targetColor) {
    const { r: fr, c: fc } = sqToCoords(fromSq);
    const piece = board[fr][fc];
    if (!piece) return [];
    const targets = [];

    const check = (r, c) => {
      if (!inBounds(r, c)) return null;
      const p = board[r][c];
      if (p && p.color === targetColor) {
        targets.push({ sq: coordsToSq(r, c), type: p.type, color: p.color });
      }
      return p;
    };

    if (piece.type === 'p') {
      const dr = piece.color === 'w' ? -1 : 1;
      check(fr + dr, fc - 1);
      check(fr + dr, fc + 1);
    } else if (piece.type === 'n') {
      const deltas = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
      deltas.forEach(([dr, dc]) => check(fr + dr, fc + dc));
    } else if (piece.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr || dc) check(fr + dr, fc + dc);
        }
      }
    } else {
      const dirs = [];
      if (piece.type === 'r' || piece.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
      if (piece.type === 'b' || piece.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
      for (const [dr, dc] of dirs) {
        let r = fr + dr, c = fc + dc;
        while (inBounds(r, c)) {
          const hit = check(r, c);
          if (hit) break;
          r += dr;
          c += dc;
        }
      }
    }

    return targets;
  }

  /* Checks if piece on `sq` is hanging (undefended & attacked, or attacked by cheaper piece) */
  function evaluatePieceVulnerability(board, sq) {
    const { r, c } = sqToCoords(sq);
    const piece = board[r][c];
    if (!piece || piece.type === 'k') return null;

    const enemy = oppColor(piece.color);
    const attackers = getAttackers(board, sq, enemy);
    if (attackers.length === 0) return null;

    const defenders = getAttackers(board, sq, piece.color);
    const minAttackerVal = Math.min(...attackers.map((a) => pieceValue(a.type)));
    const val = pieceValue(piece.type);

    if (defenders.length === 0) {
      return {
        sq,
        piece,
        reason: 'undefended',
        attackers,
        defenders,
        severity: val
      };
    }

    if (minAttackerVal < val) {
      return {
        sq,
        piece,
        reason: 'lower_attacker',
        minAttacker: attackers.find((a) => pieceValue(a.type) === minAttackerVal),
        attackers,
        defenders,
        severity: val - minAttackerVal
      };
    }

    if (attackers.length > defenders.length) {
      return {
        sq,
        piece,
        reason: 'outnumbered',
        attackers,
        defenders,
        severity: val * 0.7
      };
    }

    return null;
  }

  function findHangingPieces(chess, color) {
    const board = chess.board();
    const list = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.color === color && p.type !== 'k') {
          const vuln = evaluatePieceVulnerability(board, coordsToSq(r, c));
          if (vuln) list.push(vuln);
        }
      }
    }
    list.sort((a, b) => b.severity - a.severity);
    return list;
  }

  /* Detect forks caused by piece placed at `sq` */
  function detectForkAtSquare(chess, sq) {
    const board = chess.board();
    const { r, c } = sqToCoords(sq);
    const piece = board[r][c];
    if (!piece) return null;

    const enemy = oppColor(piece.color);
    const targets = getAttackedTargets(board, sq, enemy);
    if (targets.length < 2) return null;

    const attackerVal = pieceValue(piece.type);
    const meaningfulTargets = targets.filter((t) => {
      if (t.type === 'k') return true;
      if (pieceValue(t.type) > attackerVal) return true;
      const defenders = getAttackers(board, t.sq, enemy);
      if (defenders.length === 0 && pieceValue(t.type) >= 1) return true;
      if (pieceValue(t.type) >= 3 && attackerVal <= 3) return true;
      return false;
    });

    if (meaningfulTargets.length >= 2) {
      // Sort king/queen first
      meaningfulTargets.sort((a, b) => pieceValue(b.type) - pieceValue(a.type));
      return {
        attacker: { sq, type: piece.type, color: piece.color },
        targets: meaningfulTargets.slice(0, 3)
      };
    }
    return null;
  }

  /* Detect pins created by sliding piece at `sq` */
  function detectPinsFromSquare(chess, sq) {
    const board = chess.board();
    const { r: fr, c: fc } = sqToCoords(sq);
    const attacker = board[fr][fc];
    if (!attacker || !['b', 'r', 'q'].includes(attacker.type)) return [];

    const enemy = oppColor(attacker.color);
    const dirs = [];
    if (attacker.type === 'r' || attacker.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
    if (attacker.type === 'b' || attacker.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);

    const pins = [];
    for (const [dr, dc] of dirs) {
      let r = fr + dr, c = fc + dc;
      let first = null;
      while (inBounds(r, c)) {
        const p = board[r][c];
        if (p) {
          if (!first) {
            if (p.color === enemy && p.type !== 'k') {
              first = { sq: coordsToSq(r, c), type: p.type, color: p.color };
            } else {
              break;
            }
          } else {
            if (p.color === enemy) {
              const secondVal = pieceValue(p.type);
              const firstVal = pieceValue(first.type);
              if (p.type === 'k' || (secondVal >= 5 && secondVal > firstVal)) {
                pins.push({
                  attacker: { sq, type: attacker.type, color: attacker.color },
                  pinned: first,
                  behind: { sq: coordsToSq(r, c), type: p.type, color: p.color },
                  absolute: p.type === 'k'
                });
              }
            }
            break;
          }
        }
        r += dr;
        c += dc;
      }
    }
    return pins;
  }

  /* Detect skewers created by sliding piece at `sq` */
  function detectSkewersFromSquare(chess, sq) {
    const board = chess.board();
    const { r: fr, c: fc } = sqToCoords(sq);
    const attacker = board[fr][fc];
    if (!attacker || !['b', 'r', 'q'].includes(attacker.type)) return [];

    const enemy = oppColor(attacker.color);
    const dirs = [];
    if (attacker.type === 'r' || attacker.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
    if (attacker.type === 'b' || attacker.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);

    const skewers = [];
    for (const [dr, dc] of dirs) {
      let r = fr + dr, c = fc + dc;
      let first = null;
      while (inBounds(r, c)) {
        const p = board[r][c];
        if (p) {
          if (!first) {
            if (p.color === enemy && (p.type === 'k' || p.type === 'q' || p.type === 'r')) {
              first = { sq: coordsToSq(r, c), type: p.type, color: p.color };
            } else {
              break;
            }
          } else {
            if (p.color === enemy && pieceValue(first.type) > pieceValue(p.type) && pieceValue(p.type) >= 3) {
              skewers.push({
                attacker: { sq, type: attacker.type, color: attacker.color },
                front: first,
                behind: { sq: coordsToSq(r, c), type: p.type, color: p.color }
              });
            }
            break;
          }
        }
        r += dr;
        c += dc;
      }
    }
    return skewers;
  }

  /* Simple back-rank weakness check */
  function hasBackRankWeakness(chess, color) {
    const board = chess.board();
    const backRow = color === 'w' ? 7 : 0;
    const pawnRow = color === 'w' ? 6 : 1;

    let kingCol = -1;
    for (let c = 0; c < 8; c++) {
      const p = board[backRow][c];
      if (p && p.color === color && p.type === 'k') {
        kingCol = c;
        break;
      }
    }
    if (kingCol === -1) return false;

    let blockedCount = 0;
    for (let dc = -1; dc <= 1; dc++) {
      const c = kingCol + dc;
      if (c < 0 || c > 7) {
        blockedCount++;
        continue;
      }
      const p = board[pawnRow][c];
      if (p && p.color === color && p.type === 'p') blockedCount++;
    }
    return blockedCount >= 3;
  }

  function materialScore(chess, color) {
    const board = chess.board();
    let mine = 0, opp = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p || p.type === 'k') continue;
        const v = pieceValue(p.type);
        if (p.color === color) mine += v;
        else opp += v;
      }
    }
    return mine - opp;
  }

  function parseUci(uci) {
    if (!uci || uci.length < 4) return null;
    return {
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.length > 4 ? uci[4] : undefined
    };
  }

  /* Simulate a UCI move sequence and return SAN list + tactical facts */
  function simulatePV(fen, uciMoves, maxPlies = 6) {
    const c = new Chess(fen);
    const steps = [];
    let endMate = false;
    let mateBy = null;

    for (let i = 0; i < Math.min(uciMoves.length, maxPlies); i++) {
      const parsed = parseUci(uciMoves[i]);
      if (!parsed) break;
      const move = c.move(parsed);
      if (!move) break;
      steps.push({
        san: move.san,
        uci: uciMoves[i],
        from: move.from,
        to: move.to,
        color: move.color,
        piece: move.piece,
        captured: move.captured || null,
        promotion: move.promotion || null,
        isCheck: c.in_check(),
        isMate: c.in_checkmate(),
        fenAfter: c.fen()
      });
      if (c.in_checkmate()) {
        endMate = true;
        mateBy = move.color;
        break;
      }
    }
    return { steps, finalChess: c, endMate, mateBy };
  }

  function describeMoveArabic(step) {
    if (!step) return '';
    const isTr = I18N()?.isTr();
    if (isTr) {
      if (step.san === 'O-O') return 'Kısa rok (O-O)';
      if (step.san === 'O-O-O') return 'Uzun rok (O-O-O)';
      const pName = pieceName(step.piece, true);
      let text = `${step.to} karesine ${pName}`;
      if (step.captured) {
        text = `${step.to} karesindeki ${pieceName(step.captured, true)} taşını ${pName} ile alma`;
      }
      if (step.promotion) {
        text += ` (${pieceName(step.promotion, false)} terfisi)`;
      }
      if (step.isMate) text += ' (Şah Mat!)';
      else if (step.isCheck) text += ' (Şah)';
      return text;
    }

    if (step.san === 'O-O') return 'التبييت القصير (O-O)';
    if (step.san === 'O-O-O') return 'التبييت الطويل (O-O-O)';

    const pName = pieceName(step.piece, true);
    let text = `${pName} إلى ${step.to}`;
    if (step.captured) {
      text = `أخذ ${pieceName(step.captured, true)} بـ${pName} على ${step.to}`;
    }
    if (step.promotion) {
      text += ` مع ترقية إلى ${pieceName(step.promotion, false)}`;
    }
    if (step.isMate) {
      text += ' (كش مات!)';
    } else if (step.isCheck) {
      text += ' (كش)';
    }
    return text;
  }

  /* Chess.com-style expected win% from White-perspective centipawns */
  function cpToWinPercent(cp) {
    const clamped = Math.max(-1500, Math.min(1500, cp));
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  }

  function scoreForColor(score, color) {
    if (!score) return { type: 'cp', value: 0, cp: 0 };
    const sign = color === 'w' ? 1 : -1;
    return {
      type: score.type,
      value: score.value * sign,
      cp: score.cp * sign
    };
  }

  function formatEval(score) {
    if (!score) return '0.0';
    if (score.type === 'mate') {
      const m = score.value;
      const isTr = I18N()?.isTr();
      if (m === 0) return score.cp >= 0 ? (isTr ? 'Mat!' : 'كش مات!') : (isTr ? '-Mat' : '-مات');
      return m > 0 ? `+M${Math.abs(m)}` : `-M${Math.abs(m)}`;
    }
    const val = score.cp / 100;
    return (val >= 0 ? '+' : '') + val.toFixed(1);
  }

  /* Compute move accuracy from win% drop (Chess.com-inspired curve) */
  function winDropToAccuracy(winDrop) {
    const d = Math.max(0, winDrop);
    const acc = 103.1668 * Math.exp(-0.04354 * d) - 3.1669;
    return Math.max(0, Math.min(100, acc));
  }

  function makeClass(key, symbol, color) {
    const label = I18N()?.classLabel(key) || key;
    return { key, label, symbol, color };
  }

  function classifyMove(opts) {
    const {
      winDrop,
      isBestMove,
      prevScoreColor,
      afterScoreColor,
      secondGapWinPct,
      playedMove,
      fenBefore
    } = opts;

    // Opening Book move ("نقلة كتاب" / "Kitap Hamlesi"):
    // In the first 6 moves, standard opening moves that don't blunder material or mate
    // shouldn't be marked as inaccuracies due to shallow engine fluctuations.
    if (playedMove && playedMove.moveNumber <= 6 && winDrop <= 8.0) {
      const allowedMateEarly = afterScoreColor.type === 'mate' && (afterScoreColor.value < 0 || afterScoreColor.cp <= -9000);
      if (!allowedMateEarly) {
        return makeClass('book', '📖', '#a88865');
      }
    }

    // Missed forced mate vs allowed forced mate
    const allowedMate = afterScoreColor.type === 'mate' && (afterScoreColor.value < 0 || afterScoreColor.cp <= -9000) && !(prevScoreColor.type === 'mate' && (prevScoreColor.value < 0 || prevScoreColor.cp <= -9000));
    const missedMate = prevScoreColor.type === 'mate' && prevScoreColor.value > 0 && !(afterScoreColor.type === 'mate' && (afterScoreColor.value > 0 || afterScoreColor.cp >= 9000));
    const foundMate = afterScoreColor.type === 'mate' && (afterScoreColor.value > 0 || afterScoreColor.cp >= 9000) && prevScoreColor.type !== 'mate';

    // If player was already winning heavily (e.g. +5.0 or +50% win rate) and stays heavily winning, don't call it a blunder
    const wasCrushingWin = prevScoreColor.cp >= 450 && afterScoreColor.cp >= 250;
    const isWipingOutLoss = prevScoreColor.cp <= -500 && afterScoreColor.cp <= -600;

    if (allowedMate && !wasCrushingWin) {
      return makeClass('blunder', '??', '#fa412d');
    }

    if (foundMate && winDrop <= 2) {
      return makeClass('great', '!', '#5c8bb0');
    }

    // Check potential brilliant sacrifice (best/near-best move leaving a piece en prise while keeping/gaining big advantage)
    if (isBestMove && afterScoreColor.cp >= 50 && playedMove) {
      const cBefore = new Chess(fenBefore);
      const beforeMat = materialScore(cBefore, playedMove.color);
      const m = cBefore.move({ from: playedMove.from, to: playedMove.to, promotion: playedMove.promotion });
      if (m) {
        const vuln = evaluatePieceVulnerability(cBefore.board(), playedMove.to);
        const afterMat = materialScore(cBefore, playedMove.color);
        const immediateGain = afterMat - beforeMat;
        const movedValue = pieceValue(playedMove.piece);
        if (
          vuln &&
          playedMove.piece !== 'p' &&
          movedValue >= 3 &&
          immediateGain < movedValue &&
          secondGapWinPct >= 10
        ) {
          return makeClass('brilliant', '!!', '#26c2a3');
        }
      }
    }

    if (isBestMove && secondGapWinPct >= 12 && afterScoreColor.cp >= -30) {
      return makeClass('great', '!', '#5c8bb0');
    }

    if (isBestMove) {
      return makeClass('best', '★', '#81b64c');
    }

    if (missedMate && !wasCrushingWin) {
      return winDrop > 25
        ? makeClass('blunder', '??', '#fa412d')
        : makeClass('mistake', '?', '#ffa459');
    }

    if (winDrop <= 3.5) {
      return makeClass('excellent', '✓', '#96bc4b');
    }
    if (winDrop <= 8.0) {
      return makeClass('good', '•', '#97af8b');
    }
    if (winDrop <= 16.0) {
      return makeClass('inaccuracy', '?!', '#f7c631');
    }
    if (winDrop <= 32.0 && !wasCrushingWin && !isWipingOutLoss) {
      return makeClass('mistake', '?', '#ffa459');
    }
    if (wasCrushingWin || isWipingOutLoss) {
      return makeClass('inaccuracy', '?!', '#f7c631');
    }
    return makeClass('blunder', '??', '#fa412d');
  }

  global.ChessHelpers = {
    PIECE_VALUES,
    PIECE_NAMES,
    pieceName,
    pieceValue,
    oppColor,
    colorName,
    sqToCoords,
    coordsToSq,
    getAttackers,
    getAttackedTargets,
    evaluatePieceVulnerability,
    findHangingPieces,
    detectForkAtSquare,
    detectPinsFromSquare,
    detectSkewersFromSquare,
    hasBackRankWeakness,
    materialScore,
    parseUci,
    simulatePV,
    describeMoveArabic,
    cpToWinPercent,
    scoreForColor,
    formatEval,
    winDropToAccuracy,
    classifyMove
  };
})(window);
