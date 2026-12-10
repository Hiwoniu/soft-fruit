// 正式界面 HUD（支持 8 种水果可横向滑动胶囊切换栏）：
// - 底部 8 种水果切换胶囊栏（葡萄 / 桃子 / 橘子 / 草莓 / 香蕉 / 西瓜 / 柠檬 / 樱桃，高亮当前，小屏横向滑动并自动居中当前项）
// - 右侧竖向柔软度滑块（0~100，实时调用 squishy.setSoftness）
// - 右上角「再来一个」按钮（调用 squishy.respawn()）+ 摄像头切换按钮 + 声音开关
// - 首次打开简短引导浮层（请求摄像头权限 → 提示俯视悬手姿势；检出手或点击即关；?test=1 或 landmarks/video 模式不挡画面）
// - 无摄像头 / 拒绝权限时显示提示「摄像头未开启，已退回触摸/鼠标操作」，露出触摸/鼠标工具并支持直接捏水果（A5.12）
// - ?classic=1 时不挂载。

export const FRUITS = [
  { key: 'grape', icon: '🍇', label: '葡萄', defaultSoftness: 68 },
  { key: 'peach', icon: '🍑', label: '桃子', defaultSoftness: 92 },
  { key: 'orange', icon: '🍊', label: '橘子', defaultSoftness: 45 },
  { key: 'strawberry', icon: '🍓', label: '草莓', defaultSoftness: 78 },
  { key: 'banana', icon: '🍌', label: '香蕉', defaultSoftness: 52 },
  { key: 'watermelon', icon: '🍉', label: '西瓜', defaultSoftness: 64 },
  { key: 'lemon', icon: '🍋', label: '柠檬', defaultSoftness: 16 },
  { key: 'cherry', icon: '🍒', label: '樱桃', defaultSoftness: 74 },
];

export function createFruitUI({
  squishy,
  params = new URLSearchParams(location.search),
  onRequestCamera = null,
  onBeforeSwitchFruit = null,
  onSwitchCamera = null,
} = {}) {
  if (params.has('classic')) return null;

  const isTest = params.get('test') === '1';
  const inputKind = params.get('input') || 'camera';
  const isRealCameraMode = !isTest && !params.has('input');

  const style = document.createElement('style');
  style.id = 'fruit-ui-style';
  style.textContent = `
    body.fruit-hud-active :is(#back, #bottom, #topright) { display: none !important; }
    body.fruit-hud-active:not(.fruit-touch-fallback) #tools { display: none !important; }
    body.fruit-hud-active.fruit-touch-fallback #tools {
      top: 50%; left: 12px; bottom: auto; transform: translateY(-50%);
      flex-direction: column; z-index: 42;
    }
    body.clean #fruit-hud { display: none !important; }
    #fruit-hud { position: fixed; inset: 0; pointer-events: none; z-index: 45; font-family: "PingFang SC","Microsoft YaHei",system-ui,sans-serif; color: #4a3525; }
    #fruit-hud button, #fruit-hud input { pointer-events: auto; }
    .fh-glass {
      background: rgba(255, 250, 244, 0.78);
      border: 1px solid rgba(255, 255, 255, 0.92);
      backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 8px 26px rgba(90, 55, 25, 0.16);
    }
    #fruit-topbar {
      position: fixed; right: calc(14px + env(safe-area-inset-right)); top: calc(14px + env(safe-area-inset-top));
      display: flex; gap: 8px; align-items: center; pointer-events: auto;
    }
    #fruit-respawn {
      height: 38px; padding: 0 15px; border-radius: 999px; font-size: 13px; font-weight: 600;
      color: #4a3525; cursor: pointer; transition: transform .14s, background .18s;
    }
    #fruit-respawn:active { transform: scale(0.95); }
    #fruit-cam-switch {
      height: 38px; padding: 0 13px; border-radius: 999px; font-size: 13px; font-weight: 600;
      color: #4a3525; cursor: pointer; display: none; align-items: center; gap: 5px;
      transition: transform .14s, background .18s, opacity .18s; white-space: nowrap;
    }
    #fruit-cam-switch i { font-style: normal; font-size: 15px; line-height: 1; }
    #fruit-cam-switch:active { transform: scale(0.95); }
    #fruit-cam-switch:disabled { opacity: 0.55; cursor: wait; }
    #fruit-sound {
      width: 38px; height: 38px; border-radius: 50%; font-size: 17px;
      display: flex; align-items: center; justify-content: center; cursor: pointer;
    }
    #fruit-dock {
      position: fixed; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom));
      transform: translateX(-50%); display: flex; flex-wrap: nowrap; gap: 6px; padding: 6px; border-radius: 999px;
      max-width: calc(100vw - 24px);
      overflow-x: auto; overflow-y: hidden;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none; -ms-overflow-style: none;
      touch-action: pan-x;
      pointer-events: auto;
    }
    #fruit-dock::-webkit-scrollbar { display: none; width: 0; height: 0; }
    #fruit-dock button {
      flex: 0 0 auto;
      display: flex; align-items: center; gap: 5px; padding: 9px 15px; border-radius: 999px;
      background: transparent; border: none; font-size: 13.5px; font-weight: 600; color: #5b4330;
      cursor: pointer; transition: transform .15s, background .18s, box-shadow .18s; white-space: nowrap;
    }
    #fruit-dock button i { font-style: normal; font-size: 18px; line-height: 1; }
    #fruit-dock button.on {
      background: #fff; color: #c84b31;
      box-shadow: 0 4px 14px rgba(140, 75, 40, 0.22);
    }
    #fruit-dock button:active { transform: scale(0.96); }
    #fruit-softness-wrap {
      position: fixed; right: calc(14px + env(safe-area-inset-right)); top: 50%;
      transform: translateY(-50%); padding: 12px 10px; border-radius: 24px;
      display: flex; flex-direction: column; align-items: center; gap: 8px; pointer-events: auto;
    }
    #fruit-softness-wrap .fh-lbl { font-size: 11px; font-weight: 600; opacity: 0.78; writing-mode: horizontal-tb; }
    #fruit-softness-val { font-size: 12px; font-weight: 700; color: #b84a27; min-width: 26px; text-align: center; }
    #fruit-softness-track {
      height: 136px; width: 28px; display: flex; align-items: center; justify-content: center;
    }
    #fruit-softness {
      -webkit-appearance: none; appearance: none;
      width: 128px; height: 6px; border-radius: 999px;
      background: linear-gradient(90deg, #e0c3a5 0%, #ff8fab 100%);
      transform: rotate(-90deg); cursor: pointer; outline: none;
    }
    #fruit-softness::-webkit-slider-thumb {
      -webkit-appearance: none; appearance: none;
      width: 20px; height: 20px; border-radius: 50%; background: #fff;
      border: 2px solid #e06d53; box-shadow: 0 2px 8px rgba(0,0,0,0.22); cursor: pointer;
    }
    #fruit-camera-notice {
      position: fixed; left: 50%; top: calc(58px + env(safe-area-inset-top));
      transform: translateX(-50%); padding: 7px 16px; border-radius: 999px;
      font-size: 12.5px; font-weight: 600; color: #5c3b1e;
      background: rgba(255, 248, 235, 0.90); border: 1px solid rgba(255,255,255,0.95);
      box-shadow: 0 6px 20px rgba(80, 45, 15, 0.15);
      display: none; pointer-events: auto; white-space: nowrap; max-width: 92vw;
      overflow: hidden; text-overflow: ellipsis;
    }
    #fruit-camera-notice.on { display: block; }
    #fruit-guide {
      position: fixed; left: 50%; top: calc(64px + env(safe-area-inset-top));
      transform: translateX(-50%); width: min(340px, 88vw); padding: 14px 16px;
      border-radius: 20px; text-align: center; pointer-events: auto;
      display: none; flex-direction: column; align-items: center; gap: 8px;
    }
    #fruit-guide.on { display: flex; }
    #fruit-guide p { margin: 0; font-size: 13.5px; line-height: 1.5; font-weight: 600; color: #4a3525; }
    #fruit-guide .fh-actions { display: flex; gap: 8px; margin-top: 2px; }
    #fruit-guide button {
      padding: 6px 14px; border-radius: 999px; border: none; font-size: 12.5px; font-weight: 600;
      cursor: pointer; background: #e06d53; color: #fff;
    }
    #fruit-guide button.secondary { background: rgba(90,60,35,0.12); color: #4a3525; }
  `;
  document.head.appendChild(style);
  document.body.classList.add('fruit-hud-active');

  const root = document.createElement('div');
  root.id = 'fruit-hud';
  root.innerHTML = `
    <div id="fruit-topbar">
      <button id="fruit-respawn" class="fh-glass" type="button" data-action="respawn">↻ 再来一个</button>
      <button id="fruit-cam-switch" class="fh-glass" type="button" data-action="switch-camera" aria-label="切换摄像头" title="切换前置/后置摄像头"><i>🔄</i><span>切换摄像头</span></button>
      <button id="fruit-sound" class="fh-glass" type="button" aria-label="声音开关" title="声音">🔊</button>
    </div>
    <div id="fruit-camera-notice" role="status" aria-live="polite"></div>
    <div id="fruit-guide" class="fh-glass" role="dialog" aria-label="操作引导">
      <p id="fruit-guide-text">把手机平放，手悬在屏幕上方 20～30 厘米，捏一下或握一下拳</p>
      <div class="fh-actions">
        <button id="fruit-guide-cam" type="button" style="display:none">开启摄像头</button>
        <button id="fruit-guide-ok" type="button" class="secondary">知道了</button>
      </div>
    </div>
    <div id="fruit-softness-wrap" class="fh-glass" aria-label="柔软度调节">
      <span class="fh-lbl">软</span>
      <div id="fruit-softness-track">
        <input id="fruit-softness" type="range" min="0" max="100" step="1" value="68" aria-label="柔软度">
      </div>
      <span class="fh-lbl">硬</span>
      <span id="fruit-softness-val">68</span>
    </div>
    <div id="fruit-dock" class="fh-glass" role="tablist" aria-label="水果切换">
      ${FRUITS.map((f) => `<button type="button" data-fruit="${f.key}" role="tab"><i>${f.icon}</i><span>${f.label}</span></button>`).join('')}
    </div>
  `;
  document.body.appendChild(root);

  const respawnBtn = root.querySelector('#fruit-respawn');
  const camSwitchBtn = root.querySelector('#fruit-cam-switch');
  const soundBtn = root.querySelector('#fruit-sound');
  const slider = root.querySelector('#fruit-softness');
  const sliderVal = root.querySelector('#fruit-softness-val');
  const dockEl = root.querySelector('#fruit-dock');
  const dockBtns = [...root.querySelectorAll('#fruit-dock button[data-fruit]')];
  const noticeEl = root.querySelector('#fruit-camera-notice');
  const guideEl = root.querySelector('#fruit-guide');
  const guideCamBtn = root.querySelector('#fruit-guide-cam');
  const guideOkBtn = root.querySelector('#fruit-guide-ok');

  let sliderDragging = false;
  let lastActiveFruit = '';
  slider.addEventListener('pointerdown', () => { sliderDragging = true; });
  addEventListener('pointerup', () => { sliderDragging = false; }, { passive: true });

  function scrollActiveIntoDock(activeBtn, smooth = true) {
    if (!activeBtn || !dockEl) return;
    try {
      activeBtn.scrollIntoView?.({ behavior: smooth ? 'smooth' : 'auto', block: 'nearest', inline: 'center' });
    } catch {
      const target = activeBtn.offsetLeft - (dockEl.clientWidth - activeBtn.offsetWidth) / 2;
      dockEl.scrollLeft = Math.max(0, target);
    }
  }

  function syncFromSquishy(forceScroll = false) {
    const st = squishy?.state?.();
    const cur = st?.toy ?? st?.name ?? '';
    let activeBtn = null;
    for (const b of dockBtns) {
      const isOn = b.dataset.fruit === cur;
      b.classList.toggle('on', isOn);
      if (isOn) activeBtn = b;
    }
    if (activeBtn && (forceScroll || cur !== lastActiveFruit)) {
      const firstTime = !lastActiveFruit;
      lastActiveFruit = cur;
      scrollActiveIntoDock(activeBtn, !firstTime);
    }
    if (!sliderDragging) {
      const soft = Math.round(
        Number(st?.softness ?? squishy?.getSoftness?.() ?? FRUITS.find((f) => f.key === cur)?.defaultSoftness ?? 68),
      );
      if (Number.isFinite(soft) && slider.value !== String(soft)) {
        slider.value = String(soft);
        sliderVal.textContent = String(soft);
      }
    }
    const origSound = document.getElementById('sound');
    if (origSound && origSound.textContent && soundBtn.textContent !== origSound.textContent) {
      soundBtn.textContent = origSound.textContent;
    }
  }

  for (const b of dockBtns) {
    b.addEventListener('click', () => {
      const name = b.dataset.fruit;
      onBeforeSwitchFruit?.(name);
      squishy?.loadToy?.(name);
      syncFromSquishy(true);
    });
  }

  const onSlide = () => {
    const v = Number(slider.value);
    sliderVal.textContent = String(v);
    squishy?.setSoftness?.(v);
  };
  slider.addEventListener('input', onSlide);
  slider.addEventListener('change', onSlide);

  respawnBtn.addEventListener('click', () => {
    squishy?.respawn?.();
    syncFromSquishy();
  });

  camSwitchBtn.addEventListener('click', () => {
    if (camSwitchBtn.disabled) return;
    onSwitchCamera?.();
  });

  soundBtn.addEventListener('click', () => {
    const orig = document.getElementById('sound');
    if (orig) {
      orig.click();
      soundBtn.textContent = orig.textContent || '🔊';
    } else {
      soundBtn.textContent = soundBtn.textContent === '🔊' ? '🔇' : '🔊';
    }
  });

  // 引导层：仅真实摄像头模式首次打开显示，不挡 ?test=1 和 landmarks/video 回放
  let guideDismissed = false;
  function dismissGuide() {
    if (guideDismissed) return;
    guideDismissed = true;
    guideEl.classList.remove('on');
    try { sessionStorage.setItem('soft_fruit_guide_seen', '1'); } catch {}
  }
  guideOkBtn.addEventListener('click', dismissGuide);
  if (onRequestCamera) {
    guideCamBtn.addEventListener('click', () => onRequestCamera());
  }

  if (isRealCameraMode && inputKind === 'camera') {
    let seen = false;
    try { seen = sessionStorage.getItem('soft_fruit_guide_seen') === '1'; } catch {}
    if (!seen) guideEl.classList.add('on');
  }

  let toastTimer = null;
  function clearToastTimer() {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
  }

  function setCameraSwitchState({ visible = false, facing = 'user', busy = false } = {}) {
    camSwitchBtn.style.display = visible ? 'inline-flex' : 'none';
    camSwitchBtn.disabled = !!busy;
    camSwitchBtn.dataset.facing = facing;
    const tip = facing === 'environment'
      ? '当前：后置 AR 模式（点击切换前置俯视）'
      : '当前：前置俯视模式（点击切换后置 AR）';
    camSwitchBtn.title = tip;
    camSwitchBtn.setAttribute('aria-label', `切换摄像头（${tip}）`);
  }

  function showCameraToast(message, durationMs = 3500) {
    clearToastTimer();
    noticeEl.textContent = message;
    noticeEl.classList.add('on');
    if (durationMs > 0) {
      toastTimer = setTimeout(() => {
        if (!document.body.classList.contains('fruit-touch-fallback')) {
          noticeEl.classList.remove('on');
        }
        toastTimer = null;
      }, durationMs);
    }
  }

  function setCameraFallback(reason = '') {
    clearToastTimer();
    dismissGuide();
    setCameraSwitchState({ visible: false });
    noticeEl.textContent = reason || '摄像头未开启，已退回触摸/鼠标操作';
    noticeEl.classList.add('on');
    document.body.classList.add('fruit-touch-fallback');
  }

  function setCameraReady() {
    clearToastTimer();
    noticeEl.classList.remove('on');
    document.body.classList.remove('fruit-touch-fallback');
  }

  function notifyHandDetected() {
    if (!guideDismissed) dismissGuide();
  }

  syncFromSquishy();

  return {
    root,
    sync: syncFromSquishy,
    setCameraFallback,
    setCameraReady,
    setCameraSwitchState,
    showCameraToast,
    notifyHandDetected,
    dismissGuide,
  };
}
