/* Pure SVG chessboard renderer with crisp Staunton vector pieces, coordinates, arrows & legal move dots */
(function (global) {
  'use strict';

  function escapeSvgText(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* Clean Staunton vector pieces on a 45x45 viewBox (inspired by classic tournament sets) */
  function pieceSvgElements(color, type) {
    const isW = color === 'w';
    const fill = isW ? '#ffffff' : '#262421';
    const stroke = isW ? '#1d1b18' : '#11100f';
    const detail = isW ? '#1d1b18' : '#e6e2d8';

    switch (type) {
      case 'p':
        return `<path d="M22.5,9 C19.5,9 17.5,11.2 17.5,14 C17.5,15.8 18.4,17.3 19.7,18.2 C16.9,19.7 15,22.8 15,26.5 C15,28.9 16,30.9 17.5,32.2 L13.5,36.5 L31.5,36.5 L27.5,32.2 C29,30.9 30,28.9 30,26.5 C30,22.8 28.1,19.7 25.3,18.2 C26.6,17.3 27.5,15.8 27.5,14 C27.5,11.2 25.5,9 22.5,9 z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
                <rect x="12" y="36.5" width="21" height="3" rx="1" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`;

      case 'r':
        return `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
                  <path d="M11,39 L34,39 L34,35.5 L11,35.5 Z"/>
                  <path d="M13.5,35.5 L14.5,31 L30.5,31 L31.5,35.5 Z"/>
                  <path d="M15.5,31 L15.5,17 L29.5,17 L29.5,31 Z"/>
                  <path d="M12.5,17 L12.5,9.5 L16.5,9.5 L16.5,13 L20.5,13 L20.5,9.5 L24.5,9.5 L24.5,13 L28.5,13 L28.5,9.5 L32.5,9.5 L32.5,17 Z"/>
                </g>
                <line x1="15.5" y1="21" x2="29.5" y2="21" stroke="${detail}" stroke-width="1.1"/>
                <line x1="14.5" y1="31" x2="30.5" y2="31" stroke="${detail}" stroke-width="1.1"/>`;

      case 'n':
        return `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
                  <path d="M12,39 L33,39 L33,35.5 L12,35.5 Z"/>
                  <path d="M15,35.5 C15,28 19.5,24.5 21.5,22 C19.5,22.8 16.2,23.5 13.8,22 C12.4,21.1 12.2,19 13.5,17.2 L17.5,11.5 L17.8,7.8 L22,10.2 C26.5,9.8 31.8,13 33.5,20.5 C34.8,26.2 33.5,31.5 31.5,35.5 Z"/>
                </g>
                <circle cx="19.2" cy="14.5" r="1.2" fill="${detail}"/>
                <path d="M26,14 C29.5,17 30.8,22.5 29.5,30.5" fill="none" stroke="${detail}" stroke-width="1.2" stroke-linecap="round"/>`;

      case 'b':
        return `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
                  <path d="M11.5,39 L33.5,39 L33.5,35.8 L11.5,35.8 Z"/>
                  <path d="M15,35.8 L16.8,31.5 L28.2,31.5 L30,35.8 Z"/>
                  <path d="M17.2,31.5 C14.2,27.2 14.5,20.5 22.5,13.5 C30.5,20.5 30.8,27.2 27.8,31.5 Z"/>
                  <circle cx="22.5" cy="10.2" r="2.6"/>
                </g>
                <path d="M19.5,25.5 L25.5,25.5 M22.5,22.5 L22.5,28.5" stroke="${detail}" stroke-width="1.4" stroke-linecap="round"/>`;

      case 'q':
        return `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
                  <path d="M11,39 L34,39 L34,35.5 L11,35.5 Z"/>
                  <path d="M13.5,35.5 L10,16.5 L17,24 L22.5,12.5 L28,24 L35,16.5 L31.5,35.5 Z"/>
                  <circle cx="9.5" cy="14" r="2"/>
                  <circle cx="16.2" cy="11.5" r="2"/>
                  <circle cx="22.5" cy="9.5" r="2.2"/>
                  <circle cx="28.8" cy="11.5" r="2"/>
                  <circle cx="35.5" cy="14" r="2"/>
                </g>
                <path d="M14,32 C19.5,30.5 25.5,30.5 31,32" fill="none" stroke="${detail}" stroke-width="1.2"/>`;

      case 'k':
        return `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
                  <path d="M22.5,6.5 L22.5,13.5 M19,9.5 L26,9.5" stroke="${stroke}" stroke-width="2.1"/>
                  <path d="M11.5,39 L33.5,39 L33.5,35.5 L11.5,35.5 Z"/>
                  <path d="M14,35.5 C10.5,28 9.5,20.5 14.5,17.5 C18,15.5 21,18.2 22.5,20.5 C24,18.2 27,15.5 30.5,17.5 C35.5,20.5 34.5,28 31,35.5 Z"/>
                  <ellipse cx="22.5" cy="15.5" rx="3.5" ry="2.2"/>
                </g>
                <path d="M14.5,32 C19.5,30.5 25.5,30.5 30.5,32" fill="none" stroke="${detail}" stroke-width="1.2"/>`;

      default:
        return '';
    }
  }

  function sqToIndex(sq, flipped) {
    if (!sq || sq.length < 2) return null;
    const file = sq.charCodeAt(0) - 97;
    const rank = parseInt(sq[1], 10) - 1;
    if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
    const col = flipped ? 7 - file : file;
    const row = flipped ? rank : 7 - rank;
    return { col, row };
  }

  function clientPointToSquare(svgEl, clientX, clientY, flipped, outerCoords = false) {
    const rect = svgEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const pad = outerCoords ? 20 : 0;
    const totalW = rect.width;
    const totalH = rect.height;
    // SVG viewBox is (size + pad) x (size + pad) where board sits at x=[pad..total], y=[0..total-pad]
    const scaleX = (svgEl.viewBox.baseVal.width || totalW) / totalW;
    const scaleY = (svgEl.viewBox.baseVal.height || totalH) / totalH;
    const vx = (clientX - rect.left) * scaleX;
    const vy = (clientY - rect.top) * scaleY;
    const boardW = (svgEl.viewBox.baseVal.width || totalW) - pad;
    const boardH = (svgEl.viewBox.baseVal.height || totalH) - pad;
    const nx = (vx - pad) / boardW;
    const ny = vy / boardH;
    const col = Math.floor(nx * 8);
    const row = Math.floor(ny * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    const file = flipped ? 7 - col : col;
    const rank = flipped ? row + 1 : 8 - row;
    return String.fromCharCode(97 + file) + String(rank);
  }

  function pieceSvgHtml(color, type, size = 48) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg">${pieceSvgElements(color, type)}</svg>`;
  }

  function arrowSvg(fromSq, toSq, color, flipped, sqSize, markerId, opacity = 0.88) {
    const a = sqToIndex(fromSq, flipped);
    const b = sqToIndex(toSq, flipped);
    if (!a || !b) return '';
    const x1 = a.col * sqSize + sqSize / 2;
    const y1 = a.row * sqSize + sqSize / 2;
    const x2 = b.col * sqSize + sqSize / 2;
    const y2 = b.row * sqSize + sqSize / 2;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return '';
    const shrink = sqSize * 0.25;
    const ex = x2 - (dx / len) * shrink;
    const ey = y2 - (dy / len) * shrink;

    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${color}" stroke-width="${(sqSize * 0.145).toFixed(1)}" stroke-linecap="round" stroke-opacity="${opacity}" marker-end="url(#${markerId})" />`;
  }

  function renderBoardSvg(fen, options = {}) {
    const {
      size = 184,
      flipped = false,
      playedMove = null,      // { from, to }
      bestMove = null,        // { from, to }
      showEngineArrows = true,
      userArrows = [],        // [{ from, to, color }]
      userHighlights = [],    // [{ sq, color }]
      moveBadge = null,       // { sq, color, symbol } -> classification badge drawn on the moved piece
      previewArrow = null,    // { from, to, color }
      selectedSq = null,      // string e.g. 'e2'
      hiddenSq = null,        // square whose piece is currently being dragged
      legalTargets = [],      // [{ to, isCapture }]
      outerCoords = false,
      extraClass = '',
      uid = Math.random().toString(36).slice(2, 8)
    } = options;

    const pad = outerCoords ? 20 : 0;
    const totalW = size + pad;
    const totalH = size + pad;
    const sqSize = size / 8;
    const chess = new Chess(fen);
    const board = chess.board();

    const lightColor = '#eeeed2';
    const darkColor = '#769656';

    const highlightMap = {};
    for (const h of userHighlights) {
      if (h && h.sq) highlightMap[h.sq] = h.color || 'rgba(235, 97, 80, 0.72)';
    }

    const legalMap = {};
    for (const lt of legalTargets) {
      if (lt && lt.to) legalMap[lt.to] = !!lt.isCapture;
    }

    let bgFrame = outerCoords
      ? `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#1f1d1a" />`
      : '';
    let rects = '';
    let pieces = '';
    let coords = '';
    let legalMarkers = '';
    let badgeMarks = '';

    const playedFrom = playedMove?.from;
    const playedTo = playedMove?.to;
    const scale = sqSize / 45;
    const coordSize = Math.max(9.5, sqSize * 0.28);

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const br = flipped ? 7 - row : row;
        const bc = flipped ? 7 - col : col;
        const fileChar = String.fromCharCode(97 + bc);
        const rankChar = String(8 - br);
        const sq = fileChar + rankChar;

        const isLight = (br + bc) % 2 === 0;
        let fill = isLight ? lightColor : darkColor;
        if (sq === playedFrom || sq === playedTo) {
          fill = isLight ? '#f6f669' : '#baca2b';
        }
        if (sq === selectedSq) {
          fill = isLight ? '#f5f682' : '#d6d43f';
        }

        const x = pad + col * sqSize;
        const y = row * sqSize;
        rects += `<rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" fill="${fill}" />`;

        if (highlightMap[sq]) {
          rects += `<rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" fill="${highlightMap[sq]}" fill-opacity="0.58" />`;
        }

        // Legal move dot / capture ring
        if (legalMap[sq] !== undefined) {
          const cx = x + sqSize / 2;
          const cy = y + sqSize / 2;
          if (legalMap[sq]) {
            legalMarkers += `<circle cx="${cx}" cy="${cy}" r="${(sqSize * 0.42).toFixed(1)}" fill="none" stroke="rgba(0,0,0,0.26)" stroke-width="${(sqSize * 0.09).toFixed(1)}" style="pointer-events:none;" />`;
          } else {
            legalMarkers += `<circle cx="${cx}" cy="${cy}" r="${(sqSize * 0.16).toFixed(1)}" fill="rgba(0,0,0,0.24)" style="pointer-events:none;" />`;
          }
        }

        const p = board[br][bc];
        if (p && sq !== hiddenSq) {
          pieces += `<g transform="translate(${x.toFixed(2)}, ${y.toFixed(2)}) scale(${scale.toFixed(4)})" style="pointer-events:none;">${pieceSvgElements(p.color, p.type)}</g>`;
        }

        if (!outerCoords) {
          const coordColor = isLight ? '#4a692e' : '#ffffff';
          const padInset = Math.max(2.5, sqSize * 0.08);
          if (col === 0) {
            coords += `<text x="${(x + padInset).toFixed(1)}" y="${(y + coordSize + padInset * 0.35).toFixed(1)}" font-size="${coordSize.toFixed(1)}" font-weight="800" fill="${coordColor}" style="font-family:system-ui,Segoe UI,Arial,sans-serif;pointer-events:none;user-select:none;">${rankChar}</text>`;
          }
          if (row === 7) {
            coords += `<text x="${(x + sqSize - padInset).toFixed(1)}" y="${(y + sqSize - padInset).toFixed(1)}" font-size="${coordSize.toFixed(1)}" font-weight="800" text-anchor="end" fill="${coordColor}" style="font-family:system-ui,Segoe UI,Arial,sans-serif;pointer-events:none;user-select:none;">${fileChar}</text>`;
          }
        }

        if (moveBadge && moveBadge.sq === sq && moveBadge.color) {
          const badgeR = Math.max(8.5, sqSize * 0.22);
          const badgeCx = x + sqSize - badgeR - sqSize * 0.055;
          const badgeCy = y + badgeR + sqSize * 0.055;
          const badgeText = escapeSvgText(moveBadge.symbol || '•');
          badgeMarks += `<g class="ccar-piece-badge" style="pointer-events:none;">
            <circle cx="${badgeCx.toFixed(1)}" cy="${badgeCy.toFixed(1)}" r="${badgeR.toFixed(1)}" fill="${moveBadge.color}" stroke="#161512" stroke-width="${Math.max(1.6, sqSize * 0.05).toFixed(1)}" />
            <text x="${badgeCx.toFixed(1)}" y="${(badgeCy + 0.6).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${(badgeR * 1.08).toFixed(1)}" font-weight="900" fill="#161512" style="font-family:system-ui,Segoe UI,Arial,sans-serif;pointer-events:none;user-select:none;">${badgeText}</text>
          </g>`;
        }
      }
    }

    if (outerCoords) {
      for (let row = 0; row < 8; row++) {
        const br = flipped ? 7 - row : row;
        const rankChar = String(8 - br);
        const cy = row * sqSize + sqSize * 0.58;
        coords += `<text x="${pad / 2}" y="${cy.toFixed(1)}" font-size="11.5" font-weight="800" text-anchor="middle" fill="#e6e2d8" style="font-family:system-ui,Segoe UI,Arial,sans-serif;pointer-events:none;user-select:none;">${rankChar}</text>`;
      }
      for (let col = 0; col < 8; col++) {
        const bc = flipped ? 7 - col : col;
        const fileChar = String.fromCharCode(97 + bc);
        const cx = pad + col * sqSize + sqSize / 2;
        const cy = size + pad * 0.72;
        coords += `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" font-size="11.5" font-weight="800" text-anchor="middle" fill="#e6e2d8" style="font-family:system-ui,Segoe UI,Arial,sans-serif;pointer-events:none;user-select:none;">${fileChar}</text>`;
      }
    }

    const arrowColors = new Set(['#fa412d', '#22c55e']);
    userArrows.forEach((a) => a && a.color && arrowColors.add(a.color));
    if (previewArrow && previewArrow.color) arrowColors.add(previewArrow.color);

    const markerIdFor = (col) => `ccar-arr-${uid}-${col.replace(/[^a-zA-Z0-9]/g, '')}`;
    const defs = `<defs>${Array.from(arrowColors).map((col) => `
      <marker id="${markerIdFor(col)}" markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto">
        <path d="M0,0 L4,2 L0,4 Z" fill="${col}" fill-opacity="0.92" />
      </marker>`).join('')}</defs>`;

    const arrowBox = (fromSq, toSq, color, op = 0.88) => {
      const a = sqToIndex(fromSq, flipped);
      const b = sqToIndex(toSq, flipped);
      if (!a || !b) return '';
      const x1 = pad + a.col * sqSize + sqSize / 2;
      const y1 = a.row * sqSize + sqSize / 2;
      const x2 = pad + b.col * sqSize + sqSize / 2;
      const y2 = b.row * sqSize + sqSize / 2;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 1) return '';
      const shrink = sqSize * 0.25;
      const ex = x2 - (dx / len) * shrink;
      const ey = y2 - (dy / len) * shrink;
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${color}" stroke-width="${(sqSize * 0.145).toFixed(1)}" stroke-linecap="round" stroke-opacity="${op}" marker-end="url(#${markerIdFor(color)})" />`;
    };

    let arrows = '';
    if (showEngineArrows) {
      if (playedMove && playedMove.from && playedMove.to) {
        arrows += arrowBox(playedMove.from, playedMove.to, '#fa412d');
      }
      if (bestMove && bestMove.from && bestMove.to && (bestMove.from !== playedMove?.from || bestMove.to !== playedMove?.to)) {
        arrows += arrowBox(bestMove.from, bestMove.to, '#22c55e');
      }
    }

    for (const ua of userArrows) {
      if (ua && ua.from && ua.to) {
        arrows += arrowBox(ua.from, ua.to, ua.color || '#ffa459', 0.9);
      }
    }

    if (previewArrow && previewArrow.from && previewArrow.to && previewArrow.from !== previewArrow.to) {
      arrows += arrowBox(previewArrow.from, previewArrow.to, previewArrow.color || '#ffa459', 0.6);
    }

    return `<svg class="ccar-mini-board ${extraClass}" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}" xmlns="http://www.w3.org/2000/svg" dir="ltr">${defs}${bgFrame}${rects}${coords}${pieces}${legalMarkers}${arrows}${badgeMarks}</svg>`;
  }

  global.BoardSvg = { renderBoardSvg, clientPointToSquare, pieceSvgHtml };
})(window);
