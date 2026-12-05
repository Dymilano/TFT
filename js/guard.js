/* ============================================================================
   DAINAM GAMES 2026 — LIGHTWEIGHT ANTI-DEVTOOLS GUARD (index.html & /player)
   Zero dependencies | Auto-bypass on localhost / 127.0.0.1 / ?debug=true
   ============================================================================ */
(function () {
  'use strict';

  // 1. Environment Check: bypass on local dev hosts or ?debug=true
  try {
    var host = (window.location.hostname || '').toLowerCase();
    var params = new URLSearchParams(window.location.search || '');
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '[::1]' ||
      params.get('debug') === 'true'
    ) {
      return;
    }
  } catch (e) {}

  var triggered = false;
  var detectorTimer = null;

  // 4. Penalty Action: halt loads, wipe DOM, show minimal warning, redirect to about:blank in 1s
  function triggerPenalty() {
    if (triggered) return;
    triggered = true;

    if (detectorTimer) {
      clearInterval(detectorTimer);
      detectorTimer = null;
    }
    window.removeEventListener('resize', checkWindowDimensions);

    try { window.stop(); } catch (e) {}
    try { console.clear(); } catch (e) {}

    var warningHtml =
      '<div style="position:fixed;inset:0;z-index:2147483647;background:#070c18;color:#f1f5f9;' +
      'display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;' +
      'font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">' +
      '<div style="max-width:420px;background:#0e172a;border:1px solid #ef4444;border-top:4px solid #ef4444;' +
      'border-radius:8px;padding:24px 22px;box-shadow:0 20px 50px rgba(0,0,0,0.6);">' +
      '<div style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:#ef4444;text-transform:uppercase;">CẢNH BÁO BẢO MẬT</div>' +
      '<h2 style="font-size:18px;font-weight:800;margin:8px 0 10px;">Phát hiện công cụ nhà phát triển (DevTools)</h2>' +
      '<p style="font-size:13px;color:#94a3b8;line-height:1.5;margin:0;">Truy cập đã bị ngắt để bảo vệ hệ thống giải đấu. Đang chuyển hướng...</p>' +
      '</div></div>';

    try {
      if (document.body) {
        document.body.innerHTML = warningHtml;
      } else if (document.documentElement) {
        document.documentElement.innerHTML = '<body style="margin:0;background:#070c18;">' + warningHtml + '</body>';
      }
    } catch (e) {}

    setTimeout(function () {
      try {
        window.location.replace('about:blank');
      } catch (e) {
        window.location.href = 'about:blank';
      }
    }, 1000);
  }

  // 2. Event Blocking: right-click contextmenu + DevTools / View Source / Save shortcuts
  document.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    return false;
  }, true);

  document.addEventListener('keydown', function (e) {
    var key = (e.key || '').toUpperCase();
    var code = e.keyCode || e.which || 0;
    var isF12 = key === 'F12' || code === 123;
    var isWinDevTools = e.ctrlKey && e.shiftKey && (key === 'I' || key === 'J' || key === 'C');
    var isMacDevTools = e.metaKey && e.altKey && (key === 'I' || key === 'J' || key === 'C');
    var isMacShiftDev = e.metaKey && e.shiftKey && (key === 'I' || key === 'J' || key === 'C');
    var isSourceOrSave = (e.ctrlKey || e.metaKey) && !e.shiftKey && (key === 'U' || key === 'S');

    if (isF12 || isWinDevTools || isMacDevTools || isMacShiftDev || isSourceOrSave) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
  }, true);

  // 3A. Window Dimension Check (docked DevTools > 160px on desktop viewports)
  function checkWindowDimensions() {
    if (triggered || document.hidden) return;
    // Skip small mobile screens where browser address bars/keyboards alter outer/inner sizes
    if (window.screen && window.screen.width < 900) return;
    if (!window.outerWidth || !window.outerHeight) return;

    var widthGap = window.outerWidth - window.innerWidth;
    var heightGap = window.outerHeight - window.innerHeight;
    if (widthGap > 160 || heightGap > 160) {
      triggerPenalty();
    }
  }

  // 3B. Debugger Trap (detects docked & undocked DevTools via execution delay > 100ms)
  function runActiveDetector() {
    if (triggered || document.hidden) return;
    checkWindowDimensions();
    if (triggered) return;

    var start = performance.now();
    (function () {}).constructor('debugger')();
    var elapsed = performance.now() - start;
    if (elapsed > 100) {
      triggerPenalty();
    }
  }

  window.addEventListener('resize', checkWindowDimensions);
  detectorTimer = setInterval(runActiveDetector, 1000);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkWindowDimensions, { once: true });
  } else {
    checkWindowDimensions();
  }
})();
