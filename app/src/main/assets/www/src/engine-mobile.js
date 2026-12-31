/* Standalone Stockfish WASM worker controller for Chess Coach Android */
(function (global) {
  'use strict';

  let engine = null;
  let engineReady = false;
  let engineInitializing = false;
  let readyWaiters = [];
  let currentListener = null;
  let currentMultiPv = 2;
  let needsSync = false;
  let activeJob = null;
  let activeEval = null;

  function destroyEngine() {
    if (engine) {
      try { engine.terminate(); } catch (_) {}
      engine = null;
    }
    engineReady = false;
    engineInitializing = false;
    currentListener = null;
    currentMultiPv = 2;
    needsSync = false;
  }

  function stopEngine() {
    try { if (engine) engine.postMessage('stop'); } catch (_) {}
  }

  function waitReady(timeoutMs = 3000) {
    if (!engine) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const prevListener = currentListener;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (currentListener === readyListener) currentListener = prevListener;
        needsSync = false;
        resolve();
      };
      const timer = setTimeout(finish, timeoutMs);
      const readyListener = (line) => { if (line === 'readyok') finish(); };
      currentListener = readyListener;
      try { engine.postMessage('isready'); } catch (_) { finish(); }
    });
  }

  async function setMultiPv(n) {
    if (!engine || currentMultiPv === n) return;
    currentMultiPv = n;
    engine.postMessage(`setoption name MultiPV value ${n}`);
    await waitReady();
  }

  function initEngine() {
    if (engineReady && engine) return Promise.resolve();
    if (engineInitializing) {
      return new Promise((resolve, reject) => readyWaiters.push({ resolve, reject }));
    }
    engineInitializing = true;
    return new Promise((resolve, reject) => {
      readyWaiters.push({ resolve, reject });
      const failInit = (msg) => {
        clearTimeout(initTimer);
        destroyEngine();
        const waiters = readyWaiters.splice(0);
        waiters.forEach((w) => w.reject(new Error(msg)));
      };
      const initTimer = setTimeout(() => {
        failInit('Stockfish başlatma zaman aşımına uğradı / انتهت مهلة تشغيل محرك Stockfish');
      }, 15000);
      try {
        engine = new Worker('lib/stockfish.wasm.js');
        engine.onerror = (err) => failInit('Stockfish Worker error: ' + (err.message || 'unknown'));
        engine.onmessage = (event) => {
          const raw = typeof event === 'string' ? event : event.data;
          if (!raw || typeof raw !== 'string') return;
          const line = raw.trim();
          if (!line) return;
          if (line === 'uciok') {
            engine.postMessage('setoption name Hash value 32');
            engine.postMessage('setoption name MultiPV value 2');
            currentMultiPv = 2;
            engine.postMessage('isready');
            return;
          }
          if (line === 'readyok' && !engineReady) {
            clearTimeout(initTimer);
            engineReady = true;
            engineInitializing = false;
            readyWaiters.splice(0).forEach((w) => w.resolve());
            return;
          }
          if (currentListener) currentListener(line);
        };
        engine.postMessage('uci');
      } catch (e) {
        failInit(e.message || String(e));
      }
    });
  }

  function parseInfoLine(line) {
    if (!line.startsWith('info ') || !line.includes(' score ') || !line.includes(' pv ')) return null;
    const isBound = line.includes(' lowerbound') || line.includes(' upperbound');
    const depthMatch = line.match(/\bdepth (\d+)/);
    const multipvMatch = line.match(/\bmultipv (\d+)/);
    const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
    const pvMatch = line.match(/\bpv (.+)$/);
    if (!scoreMatch || !pvMatch) return null;
    return {
      depth: depthMatch ? parseInt(depthMatch[1], 10) : 0,
      multipv: multipvMatch ? parseInt(multipvMatch[1], 10) : 1,
      scoreType: scoreMatch[1],
      scoreVal: parseInt(scoreMatch[2], 10),
      pv: pvMatch[1].trim().split(/\s+/).filter((m) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)),
      isBound
    };
  }

  function toWhiteScore(scoreType, scoreVal, fen) {
    const parts = fen ? fen.split(' ') : [];
    const sign = (parts[1] || 'w') === 'w' ? 1 : -1;
    const boardFen = parts[0] || '';
    if (boardFen.includes('K') && boardFen.includes('k') && boardFen.replace(/[\/1-8]/g, '').length === 2) {
      return { type: 'cp', value: 0, cp: 0 };
    }
    if (scoreType === 'mate') {
      const mateIn = scoreVal * sign;
      return {
        type: 'mate',
        value: mateIn,
        cp: mateIn > 0 ? 10000 - Math.min(Math.abs(mateIn), 99) * 10 : -10000 + Math.min(Math.abs(mateIn), 99) * 10
      };
    }
    const cp = Math.max(-10000, Math.min(10000, scoreVal * sign));
    return { type: 'cp', value: cp, cp };
  }

  async function analyzePosition(fen, depth, movetimeMs, signal, multiPv = 2, onProgress = null) {
    if (signal.cancelled) return { cancelled: true };
    if (needsSync) { await waitReady(); if (signal.cancelled) return { cancelled: true }; }
    await setMultiPv(multiPv);
    if (signal.cancelled) return { cancelled: true };

    return new Promise((resolve) => {
      const bestByPv = { 1: null, 2: null };
      let fallbackBestMove = null;
      let finished = false;
      let lastStreamedDepth = 0;
      let lastStreamedMove = null;
      const finish = (bestMove, cleanStop = true) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        currentListener = null;
        if (!cleanStop) needsSync = true;
        const pv1 = bestByPv[1];
        const pv2 = multiPv >= 2 ? bestByPv[2] : null;
        resolve({
          fen,
          bestMove: (pv1 && pv1.pv[0]) || (bestMove && bestMove !== '(none)' ? bestMove : null),
          pv: pv1 ? pv1.pv.slice(0, 8) : [],
          score: pv1 ? toWhiteScore(pv1.scoreType, pv1.scoreVal, fen) : { type: 'cp', value: 0, cp: 0 },
          secondMove: pv2 && pv2.pv[0] ? pv2.pv[0] : null,
          secondPv: pv2 ? pv2.pv.slice(0, 6) : [],
          secondScore: pv2 ? toWhiteScore(pv2.scoreType, pv2.scoreVal, fen) : null,
          depth: pv1 ? pv1.depth : 0,
          isBound: pv1 ? !!pv1.isBound : false
        });
      };
      const timer = setTimeout(() => {
        try { engine && engine.postMessage('stop'); } catch (_) {}
        setTimeout(() => finish(fallbackBestMove, false), 400);
      }, Math.max(movetimeMs * 2.5, 5000));
      currentListener = (line) => {
        if (signal.cancelled) {
          try { engine && engine.postMessage('stop'); } catch (_) {}
          return finish(null, false);
        }
        if (line.startsWith('bestmove ')) {
          fallbackBestMove = line.split(/\s+/)[1] || null;
          return finish(fallbackBestMove, true);
        }
        const info = parseInfoLine(line);
        if (info && info.multipv >= 1 && info.multipv <= multiPv) {
          const prev = bestByPv[info.multipv];
          if (!prev || (!info.isBound && (prev.isBound || info.depth >= prev.depth)) || (info.isBound && prev.isBound && info.depth > prev.depth)) {
            bestByPv[info.multipv] = info;
            if (
              onProgress &&
              info.multipv === 1 &&
              !info.isBound &&
              info.pv[0] &&
              info.depth >= 4 &&
              (info.depth > lastStreamedDepth || info.pv[0] !== lastStreamedMove)
            ) {
              lastStreamedDepth = info.depth;
              lastStreamedMove = info.pv[0];
              onProgress({
                bestMove: info.pv[0],
                score: toWhiteScore(info.scoreType, info.scoreVal, fen),
                depth: info.depth
              });
            }
          }
        }
      };
      engine.postMessage('position fen ' + fen);
      engine.postMessage(`go depth ${depth} movetime ${movetimeMs}`);
    });
  }

  function cancelEval() {
    if (activeEval) {
      activeEval.cancelled = true;
      stopEngine();
      activeEval = null;
    }
  }

  function cancel() {
    cancelEval();
    if (activeJob) {
      activeJob.cancelled = true;
      stopEngine();
      activeJob = null;
    }
  }

  async function evaluatePosition(fen, opts = {}, onProgress) {
    if (activeJob) return null; // Busy with full game analysis
    cancelEval();
    const signal = { cancelled: false };
    activeEval = signal;
    const depth = opts.depth || 16;
    const movetimeMs = opts.movetimeMs || 2800;

    try {
      await initEngine();
      if (signal.cancelled || activeJob) return null;
      const res = await analyzePosition(fen, depth, movetimeMs, signal, 1, (prog) => {
        if (signal.cancelled || activeJob) return;
        if (onProgress) onProgress(prog);
      });
      if (signal.cancelled || !res || res.cancelled) return null;
      return res;
    } finally {
      if (activeEval === signal) activeEval = null;
    }
  }

  async function analyzeGame(positions, opts = {}, onProgress) {
    cancel();
    const signal = { cancelled: false };
    activeJob = signal;
    const depth = opts.depth || 11;
    const movetimeMs = opts.movetimeMs || (depth <= 9 ? 1500 : depth <= 11 ? 2500 : 4000);
    await initEngine();
    if (signal.cancelled) return null;
    engine.postMessage('ucinewgame');
    await waitReady();
    await setMultiPv(2);
    if (signal.cancelled) return null;

    const results = [];
    const total = positions.length;
    if (onProgress) onProgress(0, total);
    for (let i = 0; i < total; i++) {
      if (signal.cancelled) return null;
      const pos = positions[i];
      if (pos.terminal) {
        results.push({ fen: pos.fen, bestMove: null, pv: [], score: pos.terminalScore || { type: 'cp', value: 0, cp: 0 }, secondMove: null, secondPv: [], secondScore: null, depth: 0, terminal: true });
      } else {
        const res = await analyzePosition(pos.fen, depth, movetimeMs, signal, 2);
        if (signal.cancelled || !res || res.cancelled) return null;
        results.push(res);
      }
      if (onProgress) onProgress(i + 1, total);
    }
    if (activeJob === signal) activeJob = null;
    return results;
  }

  global.MobileStockfish = { analyzeGame, evaluatePosition, cancel, cancelEval };
})(window);
