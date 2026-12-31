/* Reliable Chess.com game-end detector & PGN / DOM move extractor */
(function (global) {
  'use strict';

  const FIGURINE_MAP = {
    knight: 'N', n: 'N', '♘': 'N', '♞': 'N',
    bishop: 'B', b: 'B', '♗': 'B', '♝': 'B',
    rook: 'R',   r: 'R', '♖': 'R', '♜': 'R',
    queen: 'Q',  q: 'Q', '♕': 'Q', '♛': 'Q',
    king: 'K',   k: 'K', '♔': 'K', '♚': 'K',
    pawn: '',    p: '',  '♙': '',  '♟': ''
  };

  function normalizeFigurineFromEl(el) {
    if (!el) return '';
    const figAttr = el.getAttribute('data-figurine');
    if (figAttr) {
      const k = figAttr.toLowerCase();
      if (FIGURINE_MAP[k] !== undefined) return FIGURINE_MAP[k];
    }
    const cls = (el.className || '').toString().toLowerCase();
    for (const name of ['knight', 'bishop', 'rook', 'queen', 'king']) {
      if (cls.includes(name)) return FIGURINE_MAP[name];
    }
    return '';
  }

  function cleanMoveToken(raw) {
    if (!raw) return '';
    let s = raw.replace(/\s+/g, '').trim();
    // Replace Unicode piece symbols if present
    s = s.replace(/[♘♞]/g, 'N')
         .replace(/[♗♝]/g, 'B')
         .replace(/[♖♜]/g, 'R')
         .replace(/[♕♛]/g, 'Q')
         .replace(/[♔♚]/g, 'K');
    // Normalize castling zeroes
    s = s.replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O');
    // Strip trailing annotations like !, ?, !!, ??
    s = s.replace(/[!?]+$/g, '');
    return s;
  }

  function readNodeSan(node) {
    if (!node) return '';
    // Look for figurine element inside the node (or nested span)
    const figEl = node.querySelector('[data-figurine], .icon-font-chess, span[class*="icon-font-chess"]');
    const figLetter = normalizeFigurineFromEl(figEl);

    // Clone text without nested time/timestamp spans if any
    let text = '';
    const contentEl = node.querySelector('.node-highlight-content') || node;
    text = (contentEl.textContent || '').trim();
    text = cleanMoveToken(text);
    if (!text) return '';

    // Ignore pure move numbers like "1." or results
    if (/^\d+\.+$/.test(text)) return '';
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(text)) return '';

    // Prepend figurine letter if not already present and not castling
    if (figLetter && !/^[NBRQK]/.test(text) && !/^O-O/.test(text)) {
      text = figLetter + text;
    }

    return text;
  }

  /* Extract moves from Chess.com DOM move list and validate with chess.js */
  function extractMovesFromDom() {
    const moveListRoot =
      document.querySelector('wc-simple-move-list') ||
      document.querySelector('.move-list') ||
      document.querySelector('.move-list-wrapper-component') ||
      document;

    // Strategy 1: nodes with [data-ply] (most accurate on modern Chess.com)
    let nodes = Array.from(moveListRoot.querySelectorAll('[data-ply]'));
    if (nodes.length > 0) {
      nodes.sort((a, b) => parseInt(a.getAttribute('data-ply'), 10) - parseInt(b.getAttribute('data-ply'), 10));
      // Filter duplicates keeping first element per ply
      const seen = new Set();
      const ordered = [];
      for (const n of nodes) {
        const ply = parseInt(n.getAttribute('data-ply'), 10);
        if (isNaN(ply) || seen.has(ply)) continue;
        seen.add(ply);
        ordered.push(n);
      }
      const sanList = ordered.map(readNodeSan).filter(Boolean);
      const valid = validateSanSequence(sanList);
      if (valid) return valid;
    }

    // Strategy 2: .node elements inside main-line rows
    const rowNodes = Array.from(moveListRoot.querySelectorAll('.main-line-row .node, .move-list-row .node, .main-line-ply'));
    if (rowNodes.length > 0) {
      const sanList = rowNodes.map(readNodeSan).filter(Boolean);
      const valid = validateSanSequence(sanList);
      if (valid) return valid;
    }

    // Strategy 3: any .white.node / .black.node
    const wbNodes = Array.from(moveListRoot.querySelectorAll('.white.node, .black.node'));
    if (wbNodes.length > 0) {
      const sanList = wbNodes.map(readNodeSan).filter(Boolean);
      const valid = validateSanSequence(sanList);
      if (valid) return valid;
    }

    return null;
  }

  function validateSanSequence(sanList) {
    if (!sanList || sanList.length < 2) return null;
    const chess = new Chess();
    const accepted = [];
    for (const san of sanList) {
      const move = chess.move(san, { sloppy: true });
      if (!move) {
        // Stop if trailing junk like result text failed; if we already got valid moves keep them
        if (accepted.length >= 2) break;
        return null;
      }
      accepted.push(move.san);
    }
    return accepted.length >= 2 ? { moves: accepted, pgn: chess.pgn(), result: detectResultText() } : null;
  }

  function detectPlayerColor() {
    const board =
      document.querySelector('wc-chess-board') ||
      document.querySelector('#board-layout-chessboard chess-board') ||
      document.querySelector('.board');

    if (board && board.classList.contains('flipped')) {
      return 'b';
    }
    if (board && board.getAttribute('flipped') === 'true') {
      return 'b';
    }
    // Check bottom player clock/piece indicator fallback
    const bottomColor = document.querySelector('#board-layout-player-bottom .clock-component');
    if (bottomColor) {
      if (bottomColor.classList.contains('clock-black')) return 'b';
      if (bottomColor.classList.contains('clock-white')) return 'w';
    }
    return 'w';
  }

  function detectPlayers() {
    const topNameEl = document.querySelector('#board-layout-player-top [data-test-element="user-tagline-username"], #board-layout-player-top .user-username-component, #board-layout-player-top .user-tagline-username');
    const bottomNameEl = document.querySelector('#board-layout-player-bottom [data-test-element="user-tagline-username"], #board-layout-player-bottom .user-username-component, #board-layout-player-bottom .user-tagline-username');
    return {
      top: (topNameEl?.textContent || '').trim(),
      bottom: (bottomNameEl?.textContent || '').trim()
    };
  }

  function detectResultText() {
    const modalTitle = document.querySelector(
      '.game-over-header-title, .game-over-modal-content h3, [data-cy="game-over-modal"] .header-title-component, .game-over-header-component .header-title-component'
    );
    if (modalTitle) return (modalTitle.textContent || '').trim();

    const resultRow = document.querySelector('.result-row, .move-list-result-row');
    if (resultRow) return (resultRow.textContent || '').trim();

    return '';
  }

  function isGamePage() {
    const path = window.location.pathname || '';
    return /\/(game|play|analysis|live)/i.test(path);
  }

  function getGameIdFromUrl() {
    const match = (window.location.pathname || '').match(/\/(\d{6,})/);
    return match ? match[1] : null;
  }

  function isGameOverVisible() {
    if (!isGamePage()) return false;

    // 1. Explicit game-over modal
    const modal = document.querySelector(
      '.game-over-modal-content, .game-over-header-component, [data-cy="game-over-modal"], .game-over-buttons-component, .game-over-dialog-content'
    );
    if (modal && modal.offsetParent !== null) return true;

    // 2. Result row visible inside move list (e.g., "1-0", "0-1", "1/2-1/2")
    const resultRow = document.querySelector('wc-simple-move-list .result-row, .move-list .result-row, .move-list-result-row');
    if (resultRow && /(1-0|0-1|1\/2-1\/2|½-½|won|draw|فاز|تعادل)/i.test(resultRow.textContent || '')) {
      return true;
    }

    // 3. Check game-over header title anywhere visible on the board modal container
    const boardModal = document.querySelector('.board-modal-container-container');
    if (boardModal && boardModal.offsetParent !== null && boardModal.textContent) {
      if (/(won|draw|checkmate|resigned|timeout|stalemate|aborted|فوز|خسارة|تعادل|مات|استسلام)/i.test(boardModal.textContent)) {
        // Make sure it's not an "abort" or "connection" dialog with no moves
        return true;
      }
    }

    return false;
  }

  function parseGameDataFromPgn(pgnText, fallbackColor) {
    const chess = new Chess();
    const ok = chess.load_pgn(pgnText, { sloppy: true });
    if (!ok) return null;
    const moves = chess.history();
    if (!moves || moves.length < 2) return null;

    const headers = chess.header() || {};
    const white = headers.White || 'الأبيض';
    const black = headers.Black || 'الأسود';
    const result = headers.Result || '';

    return {
      moves,
      pgn: pgnText,
      headers,
      white,
      black,
      result,
      playerColor: fallbackColor || 'w'
    };
  }

  function computeResultLabel(resultText, playerColor, finalChess) {
    const t = (k) => (global.CoachI18n ? global.CoachI18n.t(k) : null);
    if (finalChess && finalChess.in_checkmate()) {
      const winner = finalChess.turn() === 'w' ? 'b' : 'w';
      return winner === playerColor ? (t('resWinMate') || 'فوز بكش مات 🎉') : (t('resLoseMate') || 'خسارة بكش مات');
    }
    if (finalChess && finalChess.in_draw()) {
      return t('resDraw') || 'تعادل 🤝';
    }
    const r = (resultText || '').toLowerCase();
    if (r.includes('1/2') || r.includes('½') || r.includes('draw') || r.includes('تعادل') || r.includes('berabere')) {
      return t('resDraw') || 'تعادل 🤝';
    }
    if (r.includes('1-0')) {
      return playerColor === 'w' ? (t('resWin') || 'فوز 🎉') : (t('resLose') || 'خسارة');
    }
    if (r.includes('0-1')) {
      return playerColor === 'b' ? (t('resWin') || 'فوز 🎉') : (t('resLose') || 'خسارة');
    }
    if (r.includes('you won') || r.includes('فزت') || r.includes('kazand')) return t('resWin') || 'فوز 🎉';
    if (r.includes('white won') || r.includes('الأبيض فاز')) return playerColor === 'w' ? (t('resWin') || 'فوز 🎉') : (t('resLose') || 'خسارة');
    if (r.includes('black won') || r.includes('الأسود فاز')) return playerColor === 'b' ? (t('resWin') || 'فوز 🎉') : (t('resLose') || 'خسارة');
    return global.CoachI18n && global.CoachI18n.isTr() ? 'Oyun bitti' : 'انتهت المباراة';
  }

  global.ChessComExtractor = {
    isGamePage,
    isGameOverVisible,
    getGameIdFromUrl,
    detectPlayerColor,
    detectPlayers,
    detectResultText,
    extractMovesFromDom,
    parseGameDataFromPgn,
    computeResultLabel
  };
})(window);
