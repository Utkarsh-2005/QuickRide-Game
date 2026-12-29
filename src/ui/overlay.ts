import { NEIGHBOR_BIOS } from '../state/gameState';
import type { DialogueLine, MissionDef, PhoneCallBeat } from '../types';

const rootEl = (): HTMLElement => {
  const el = document.getElementById('ui-overlay');
  if (!el) throw new Error('#ui-overlay missing');
  return el;
};

let currentHudMode: '' | 'darkstore' | 'road' | 'apartment' | 'smoke' = '';
let activeCallKey = '';

function ensureToastLayer(): HTMLElement {
  const root = rootEl();
  let layer = document.getElementById('toast-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'toast-layer';
    layer.className = 'toast-layer';
    root.appendChild(layer);
  }
  return layer;
}

export function clearOverlay(): void {
  currentHudMode = '';
  activeCallKey = '';
  rootEl().innerHTML = '';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function makePortraitEl(
  portraitKey: string | undefined,
  initials: string,
  extraClass = '',
): string {
  if (portraitKey) {
    return `<img class="phone-portrait ${extraClass}" src="assets/portraits/${portraitKey}.png" alt="${escapeHtml(initials)}" />`;
  }
  return `<div class="phone-portrait avatar-badge ${extraClass}">${escapeHtml(initials)}</div>`;
}

export function showTitleOverlay(
  deliveriesDone: number,
  totalTips: number,
  bestStreak: number,
  unlockedNeighbors: string[],
  isMuted: boolean,
  onStart: () => void,
  onToggleMute: () => boolean,
): void {
  currentHudMode = '';
  activeCallKey = '';
  const el = rootEl();
  const unlockedCount = NEIGHBOR_BIOS.filter((n) => unlockedNeighbors.includes(n.id)).length;

  el.innerHTML = `
    <div class="pov-stage" id="pov-stage">
      <div class="pov-screen-bloom"></div>

      <!-- Dark backlit hand gripping the glowing phone from POV -->
      <div class="pov-rig" id="pov-rig">
        <div class="pov-grip-palm"></div>
        <div class="pov-grip-thumb"></div>

        <div class="pov-phone">
          <div class="pov-phone-speaker"></div>
          <div class="pov-phone-screen">
            <div class="pov-status-bar">
              <span>5:42 PM</span>
              <span>5G · 94%</span>
            </div>

            <div class="pov-app-body">
              <span class="brand-pill" style="margin-bottom:2px;">JALDIDROP RIDER</span>
              <h1 class="pov-logo">QUICK<br/>RIDE</h1>
              <div class="pov-status-pill">● OFFLINE · READY FOR SHIFT</div>

              <div class="pov-stats-grid">
                <div class="pov-stat-box">
                  <span class="pov-stat-lbl">DROPS</span>
                  <span class="pov-stat-val">${deliveriesDone}</span>
                </div>
                <div class="pov-stat-box">
                  <span class="pov-stat-lbl">TIPS</span>
                  <span class="pov-stat-val">₹${totalTips}</span>
                </div>
                <div class="pov-stat-box">
                  <span class="pov-stat-lbl">STREAK</span>
                  <span class="pov-stat-val">${bestStreak}</span>
                </div>
              </div>
            </div>

            <div class="pov-app-actions">
              <button id="btn-play" class="pixel-btn pov-start-btn">GO ONLINE · START SHIFT ▸</button>
              <button id="btn-story-log" class="pixel-btn secondary pov-log-btn">
                NEIGHBORHOOD (${unlockedCount}/${NEIGHBOR_BIOS.length})
              </button>
              <div class="pov-bottom-row">
                <span class="pov-hint">WASD / ARROWS · SPACE HONK</span>
                <button id="btn-mute" class="pov-mute-btn">${isMuted ? 'SFX: OFF' : 'SFX: ON'}</button>
              </div>
            </div>

            <div class="pov-tap-ripple" id="pov-tap-ripple"></div>
          </div>
        </div>
      </div>

      <!-- Neighborhood / Story Log Modal -->
      <div class="modal-backdrop" id="story-log-modal" style="display:none;">
        <div class="scorecard" style="width:min(86%, 640px); max-height:88%; overflow:auto;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="brand-pill" style="margin:0;">NEIGHBORHOOD LOG · SECTOR 4</span>
            <button id="btn-close-log" class="pixel-btn secondary" style="padding:7px 12px; font-size:10px;">CLOSE ✕</button>
          </div>
          <div class="neighbor-grid">
            ${NEIGHBOR_BIOS.map((n) => {
    const unlocked = unlockedNeighbors.includes(n.id);
    return `
                <div class="neighbor-card ${unlocked ? '' : 'locked'}">
                  ${unlocked
        ? makePortraitEl(n.portraitKey, n.initials, 'neighbor-avatar')
        : `<div class="phone-portrait avatar-badge neighbor-avatar" style="background:#3a2d3c; color:#8f7e8e;">?</div>`
      }
                  <div class="neighbor-info">
                    <div class="neighbor-name">${unlocked ? escapeHtml(n.name) : '???'}</div>
                    <div class="neighbor-tag">${escapeHtml(n.tag)}</div>
                    <div class="neighbor-bio">
                      ${unlocked ? escapeHtml(n.bio) : 'Complete more deliveries & evening breaks to meet this person.'}
                    </div>
                  </div>
                </div>
              `;
  }).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  const stage = document.getElementById('pov-stage');
  const btn = document.getElementById('btn-play');
  const muteBtn = document.getElementById('btn-mute');
  const logModal = document.getElementById('story-log-modal');
  const openLogBtn = document.getElementById('btn-story-log');
  const closeLogBtn = document.getElementById('btn-close-log');

  let started = false;
  btn?.addEventListener('click', () => {
    if (started) return;
    started = true;
    stage?.classList.add('is-tapping');
    onStart();
    window.setTimeout(() => {
      stage?.classList.add('is-zooming');
    }, 120);
  });

  muteBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const muted = onToggleMute();
    muteBtn.textContent = muted ? 'SFX: OFF' : 'SFX: ON';
  });

  openLogBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (logModal) logModal.style.display = 'flex';
  });

  closeLogBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (logModal) logModal.style.display = 'none';
  });
}

export function showCutsceneBubble(
  locationLabel: string,
  line: DialogueLine,
  stepLabel: string,
  onNext: () => void,
): void {
  currentHudMode = '';
  activeCallKey = '';
  const el = rootEl();
  const tailClass = line.tail === 'right' ? 'tail-right' : '';
  el.innerHTML = `
    <div class="comic-layer" id="comic-click">
      <div class="scene-tag">${escapeHtml(locationLabel)}</div>
      <div
        class="comic-bubble ${tailClass}"
        style="left:${line.x}%; top:${line.y}%;"
      >
        <span class="comic-speaker">${escapeHtml(line.speaker)}</span>
        ${escapeHtml(line.text)}
      </div>
      <div class="comic-next-hint">${escapeHtml(stepLabel)}</div>
    </div>
  `;
  document.getElementById('comic-click')?.addEventListener('click', onNext);
}

export function showIncomingOrderAlert(
  locationLabel: string,
  mission: MissionDef,
  onAccept: () => void,
): void {
  currentHudMode = '';
  activeCallKey = '';
  const el = rootEl();
  const itemsText = mission.orderItems.map((i) => i.shortLabel).join(' · ');
  el.innerHTML = `
    <div class="scene-tag">${escapeHtml(locationLabel)}</div>
    <div class="order-alert">
      <div class="order-alert-header">
        <span>📱 NEW ORDER</span>
        <span>${escapeHtml(mission.code)}</span>
      </div>
      <div class="order-alert-title">${escapeHtml(mission.title)}</div>
      <div class="order-alert-items">
        ${escapeHtml(mission.customerName)} (${escapeHtml(mission.customerFlat)})<br/>
        Items: ${escapeHtml(itemsText)}<br/>
        Target: ${mission.timeLimitSec}s · Tip ₹${mission.baseTip}+
      </div>
      <button id="btn-accept" class="pixel-btn urgent" style="width:100%; margin-top:4px;">
        PICK UP ORDER ▸
      </button>
    </div>
  `;
  document.getElementById('btn-accept')?.addEventListener('click', onAccept);
}

/**
 * Persistent Dark Store HUD — builds DOM once per scene entry, then patches
 * text/classes in place so CSS animations & toasts never restart or flicker.
 */
export function showDarkStoreHUD(
  mission: MissionDef,
  timeRemaining: number,
  collectedIds: string[],
  bagPacked: boolean,
  hintText: string,
): void {
  const el = rootEl();
  if (currentHudMode !== 'darkstore') {
    currentHudMode = 'darkstore';
    activeCallKey = '';
    el.innerHTML = `
      <div class="hud-bar">
        <div class="hud-chip">
          <span class="hud-label" id="ds-title"></span>
          <div class="hud-checklist" id="ds-checklist"></div>
          <div id="ds-pack-prompt" style="color:#ffe37a; font-size:15px; display:none;">▸ Pack at Counter!</div>
        </div>
        <div class="hud-chip" style="text-align:right; align-items:flex-end;">
          <span class="hud-label">TIME LEFT</span>
          <span class="hud-value" id="ds-timer"></span>
        </div>
      </div>
      <div class="hud-banner" id="ds-hint"></div>
      <div id="toast-layer" class="toast-layer"></div>
    `;
  }

  const titleEl = document.getElementById('ds-title');
  if (titleEl) titleEl.textContent = `DARK STORE · ${mission.code}`;

  const checklistEl = document.getElementById('ds-checklist');
  if (checklistEl) {
    checklistEl.innerHTML = mission.orderItems
      .map((item) => {
        const done = collectedIds.includes(item.id);
        return `<div class="hud-item ${done ? 'done' : ''}">${done ? '✓' : '□'} ${escapeHtml(item.shortLabel)}</div>`;
      })
      .join('');
  }

  const packEl = document.getElementById('ds-pack-prompt');
  if (packEl) {
    packEl.style.display =
      collectedIds.length === mission.orderItems.length && !bagPacked ? 'block' : 'none';
  }

  const timerEl = document.getElementById('ds-timer');
  if (timerEl) {
    timerEl.textContent = `${Math.max(0, Math.ceil(timeRemaining))}s`;
    timerEl.classList.toggle('urgent', timeRemaining < 20);
  }

  const hintEl = document.getElementById('ds-hint');
  if (hintEl) hintEl.textContent = hintText;
}

/**
 * Persistent Road HUD — builds DOM once per ride, updates numbers in place,
 * and mounts/unmounts `.phone-popup` ONLY when the call state changes so the
 * slide-in animation plays once cleanly instead of restarting every 80ms!
 */
export function showRoadHUD(
  mission: MissionDef,
  timeRemaining: number,
  progress: number,
  speedKmh: number,
  nearMisses: number,
  activeCall: PhoneCallBeat | null,
): void {
  const el = rootEl();
  if (currentHudMode !== 'road') {
    currentHudMode = 'road';
    activeCallKey = '';
    el.innerHTML = `
      <div class="hud-bar">
        <div class="hud-chip">
          <span class="hud-label">CONTROLS</span>
          <span class="hud-value" style="font-size:clamp(9px,1vw,12px);">HONK [SPACE]</span>
        </div>
        <div class="hud-chip" style="text-align:right; align-items:flex-end;">
          <span class="hud-label" id="rd-dodges">TIME LEFT · 0 DODGES</span>
          <span class="hud-value" id="rd-timer">0s</span>
        </div>
      </div>
      <div class="road-center-hud">
        <div class="speedo-card">
          <div class="speedo-top">
            <span class="hud-label">SPEEDOMETER</span>
            <span class="speedo-num speedo-zone-green" id="rd-speed">0 <span style="font-size:0.55em;">KM/H</span></span>
          </div>
          <div class="speedo-bar-track">
            <div class="speedo-bar-fill speedo-fill-green" id="rd-speed-fill"></div>
          </div>
        </div>
        <div class="distance-wrap">
          <span class="hud-label" id="rd-dist-label"></span>
          <div class="distance-track">
            <div class="distance-fill" id="rd-dist-fill" style="width:0%;"></div>
          </div>
        </div>
      </div>
      <div class="phone-slot" id="rd-call-slot"></div>
      <div class="hud-banner">← → WEAVE · ↑ BOOST · ↓ BRAKE · SPACE HONK</div>
      <div id="toast-layer" class="toast-layer"></div>
    `;
  }

  const pct = Math.min(100, Math.max(0, Math.round(progress * 100)));
  const distLeft = Math.max(0, Math.round(mission.roadDistanceM * (1 - progress)));
  const roundedSpeed = Math.round(speedKmh);
  const zone = roundedSpeed <= 30 ? 'green' : roundedSpeed <= 60 ? 'orange' : 'red';
  const speedPct = Math.min(100, Math.max(4, Math.round((roundedSpeed / 92) * 100)));

  const speedEl = document.getElementById('rd-speed');
  if (speedEl) {
    speedEl.innerHTML = `${roundedSpeed} <span style="font-size:0.55em;">KM/H</span>`;
    speedEl.className = `speedo-num speedo-zone-${zone}`;
  }

  const speedFillEl = document.getElementById('rd-speed-fill');
  if (speedFillEl) {
    speedFillEl.style.width = `${speedPct}%`;
    speedFillEl.className = `speedo-bar-fill speedo-fill-${zone}`;
  }

  const dodgesEl = document.getElementById('rd-dodges');
  if (dodgesEl) dodgesEl.textContent = `TIME LEFT · ${nearMisses} DODGES`;

  const timerEl = document.getElementById('rd-timer');
  if (timerEl) {
    timerEl.textContent = `${Math.max(0, Math.ceil(timeRemaining))}s`;
    timerEl.classList.toggle('urgent', timeRemaining < 20);
  }

  const distLabelEl = document.getElementById('rd-dist-label');
  if (distLabelEl) {
    distLabelEl.textContent = `${distLeft}m TO ${mission.customerFlat.toUpperCase()}`;
  }

  const distFillEl = document.getElementById('rd-dist-fill');
  if (distFillEl) distFillEl.style.width = `${pct}%`;

  // Mount/unmount phone popup ONLY when call state actually transitions
  const nextCallKey = activeCall ? `${activeCall.callerName}:${activeCall.line}` : '';
  if (nextCallKey !== activeCallKey) {
    activeCallKey = nextCallKey;
    const callSlot = document.getElementById('rd-call-slot');
    if (callSlot) {
      if (activeCall) {
        callSlot.innerHTML = `
          <div class="phone-popup">
            ${makePortraitEl(activeCall.portraitKey, activeCall.avatarInitials)}
            <div class="phone-meta">
              <span class="phone-caller-name">📞 ${escapeHtml(activeCall.callerName)}</span>
              <span class="phone-text">"${escapeHtml(activeCall.line)}"</span>
            </div>
          </div>
        `;
      } else {
        callSlot.innerHTML = '';
      }
    }
  }
}

export function showApartmentHUD(
  mission: MissionDef,
  timeRemaining: number,
  hintText: string,
): void {
  const el = rootEl();
  if (currentHudMode !== 'apartment') {
    currentHudMode = 'apartment';
    activeCallKey = '';
    el.innerHTML = `
      <div class="hud-bar">
        <div class="hud-chip">
          <span class="hud-label">DELIVER TO</span>
          <span class="hud-value" id="ap-flat"></span>
        </div>
        <div class="hud-chip" style="text-align:right; align-items:flex-end;">
          <span class="hud-label">TIME LEFT</span>
          <span class="hud-value" id="ap-timer"></span>
        </div>
      </div>
      <div class="hud-banner" id="ap-hint"></div>
      <div id="toast-layer" class="toast-layer"></div>
    `;
  }

  const flatEl = document.getElementById('ap-flat');
  if (flatEl) flatEl.textContent = mission.customerFlat.toUpperCase();

  const timerEl = document.getElementById('ap-timer');
  if (timerEl) {
    timerEl.textContent = `${Math.max(0, Math.ceil(timeRemaining))}s`;
    timerEl.classList.toggle('urgent', timeRemaining < 20);
  }

  const hintEl = document.getElementById('ap-hint');
  if (hintEl) hintEl.textContent = hintText;
}

export function spawnToast(text: string): void {
  const layer = ensureToastLayer();
  const node = document.createElement('div');
  node.className = 'toast-badge';
  node.textContent = text;
  layer.appendChild(node);
  window.setTimeout(() => node.remove(), 900);
}

export function showMissionScorecard(
  mission: MissionDef,
  timeRemaining: number,
  nearMisses: number,
  tipEarned: number,
  onNext: () => void,
  onMenu: () => void,
): void {
  currentHudMode = '';
  activeCallKey = '';
  const el = rootEl();
  const onTime = timeRemaining > 0;
  const reply = onTime ? mission.onTimeReply : mission.lateReply;

  el.innerHTML = `
    <div class="modal-backdrop">
      <div class="scorecard">
        <div class="scorecard-top">
          ${makePortraitEl(mission.portraitKey, mission.avatarInitials)}
          <div>
            <span class="brand-pill" style="margin-bottom:6px; background:${onTime ? '#57a773' : '#f59e42'}; color:${onTime ? '#fff3d6' : '#23171c'};">
              ${onTime ? 'DELIVERED ON TIME!' : 'DELIVERED LATE'}
            </span>
            <div style="font-family:'Press Start 2P',monospace; font-size:clamp(10px,1.2vw,14px); color:#fff3d6; margin-bottom:4px;">
              ${escapeHtml(mission.customerName)} · ${escapeHtml(mission.customerFlat)}
            </div>
            <div style="font-size:clamp(16px,1.75vw,21px); color:#fbd38d; line-height:1.15;">
              "${escapeHtml(reply)}"
            </div>
          </div>
        </div>
        <div class="score-grid">
          <div class="score-stat">
            <span class="hud-label">TIME LEFT</span>
            <div class="hud-value" style="margin-top:4px;">${Math.max(0, Math.ceil(timeRemaining))}s</div>
          </div>
          <div class="score-stat">
            <span class="hud-label">NEAR MISSES</span>
            <div class="hud-value" style="margin-top:4px;">${nearMisses}</div>
          </div>
          <div class="score-stat">
            <span class="hud-label">TIP EARNED</span>
            <div class="hud-value" style="margin-top:4px; color:#8ee09e;">₹${tipEarned}</div>
          </div>
        </div>
        <div class="scorecard-actions">
          <button id="btn-menu" class="pixel-btn secondary">TITLE</button>
          <button id="btn-next" class="pixel-btn">NEXT ORDER ▸</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-next')?.addEventListener('click', onNext);
  document.getElementById('btn-menu')?.addEventListener('click', onMenu);
}

export function showClinicMoment(onContinue: () => void, onMenu: () => void): void {
  currentHudMode = '';
  activeCallKey = '';
  const el = rootEl();
  el.innerHTML = `
    <div class="clinic-layer">
      <div class="clinic-missed-call">
        <div class="hud-label" style="color:#76c2ff; margin-bottom:4px;">MISSED CALL · MAA</div>
        <div style="font-size:clamp(15px,1.6vw,19px); color:#fff3d6; line-height:1.15;">
          "Did you reach safely, beta? Don't rush through red lights — call me when free."
        </div>
      </div>
      <div class="clinic-footer">
        <div class="clinic-message">
          <span class="brand-pill" style="background:rgba(35,23,28,0.88); color:#fbd38d; border-color:#fbd38d; margin-bottom:8px;">
            NEARBY CLINIC
          </span>
          <div>
            Behind every "10-minute delivery" countdown is someone's son, daughter, or friend weaving through evening traffic. Take a breath—the groceries can wait two minutes.
          </div>
        </div>
        <div style="display:flex; gap:10px; flex-shrink:0;">
          <button id="btn-clinic-menu" class="pixel-btn secondary">TITLE</button>
          <button id="btn-clinic-go" class="pixel-btn">RIDE SAFE ▸</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-clinic-go')?.addEventListener('click', onContinue);
  document.getElementById('btn-clinic-menu')?.addEventListener('click', onMenu);
}

export function showCelebrationOverlay(onContinue: () => void): void {
  currentHudMode = '';
  activeCallKey = '';
  const el = rootEl();
  el.innerHTML = `
    <div class="celebration-overlay">
      <span class="brand-pill" style="background:#f4b41a; color:#23171c; margin-bottom:10px;">
        3 / 3 STORIES EXPERIENCED
      </span>
      <h2 class="celebration-title">FINAL CUTSCENE UNLOCKED</h2>
      <p class="celebration-sub">
        The evening rush is slowing down. Take one last breather outside the dark store.
      </p>
      <button id="btn-celeb-go" class="pixel-btn" style="margin-top:8px;">
        STEP OUTSIDE ▸
      </button>
    </div>
  `;
  document.getElementById('btn-celeb-go')?.addEventListener('click', onContinue);
}

export function showSmokeInteractiveHUD(
  progress: number,
  fHeld: boolean,
  inFlame: boolean,
): void {
  const el = rootEl();
  if (currentHudMode !== 'smoke') {
    currentHudMode = 'smoke';
    activeCallKey = '';
    el.innerHTML = `
      <div class="scene-tag">OUTSIDE DARK STORE · 7:12 PM</div>
      <div class="smoke-hud">
        <div class="smoke-meter-label" id="sm-label">MOVE CIGARETTE TO LIGHTER · HOLD [F]</div>
        <div class="distance-track" style="height:12px;">
          <div class="distance-fill" id="sm-fill" style="width:0%; background:linear-gradient(90deg, #f59e42, #ff5e2b);"></div>
        </div>
      </div>
    `;
  }

  const labelEl = document.getElementById('sm-label');
  if (labelEl) {
    if (progress >= 1) {
      labelEl.textContent = 'LIT.';
    } else if (fHeld && inFlame) {
      labelEl.textContent = 'LIGHTING... KEEP HOLDING [F]';
    } else if (inFlame) {
      labelEl.textContent = 'HOLD [F] TO SPARK LIGHTER';
    } else {
      labelEl.textContent = 'MOVE CIGARETTE OVER LIGHTER · HOLD [F]';
    }
  }

  const fillEl = document.getElementById('sm-fill');
  if (fillEl) {
    fillEl.style.width = `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`;
  }
}

export function showDevFinaleOverlay(
  hasCameo: boolean,
  onEnableNotifications: () => Promise<NotificationPermission | 'unsupported'>,
  onContinue: () => void,
  onMenu: () => void,
): void {
  currentHudMode = '';
  activeCallKey = '';
  const el = rootEl();
  const initialPerm = 'Notification' in window ? Notification.permission : 'unsupported';

  el.innerHTML = `
    <div class="dev-finale-layer">
      <div class="comic-bubble ${hasCameo ? 'tail-right' : ''}" style="left:${hasCameo ? '6%' : '14%'}; top:10%; max-width:56%;">
        <span class="comic-speaker">DEVELOPER · THANKS FOR PLAYING</span>
        Thank You for Playing! I'd love your thoughts and what you want too see in the future! Turn on notifications so you're pinged whenever I add new content.
      </div>

      <div class="dev-finale-footer">
        <div class="dev-notif-box">
          <button id="btn-notify" class="pixel-btn" style="background:#5c9ce6; color:#fff3d6;">
            ${initialPerm === 'granted'
      ? 'NOTIFICATIONS ON ✓'
      : initialPerm === 'unsupported'
        ? 'NOTIFICATIONS UNAVAILABLE'
        : 'ALLOW NOTIFICATIONS 🔔'
    }
          </button>
          <span id="notif-status" class="controls-hint">
            ${initialPerm === 'granted'
      ? 'You will be notified on new updates.'
      : 'Click Allow in your browser prompt for update alerts.'
    }
          </span>
        </div>

        <div style="display:flex; gap:10px;">
          <button id="btn-dev-menu" class="pixel-btn secondary">TITLE</button>
          <button id="btn-dev-more" class="pixel-btn">KEEP RIDING ▸</button>
        </div>
      </div>
    </div>
  `;

  const notifyBtn = document.getElementById('btn-notify') as HTMLButtonElement | null;
  const statusEl = document.getElementById('notif-status');
  notifyBtn?.addEventListener('click', async () => {
    const res = await onEnableNotifications();
    if (res === 'granted') {
      if (notifyBtn) notifyBtn.textContent = 'NOTIFICATIONS ON ✓';
      if (statusEl) statusEl.textContent = 'Subscribed! Sent a test notification.';
    } else if (res === 'denied') {
      if (notifyBtn) notifyBtn.textContent = 'BLOCKED IN BROWSER';
      if (statusEl) statusEl.textContent = 'Blocked — enable in browser site settings if you change your mind.';
    } else if (res === 'unsupported') {
      if (statusEl) statusEl.textContent = 'Browser notifications are not supported here.';
    }
  });

  document.getElementById('btn-dev-more')?.addEventListener('click', onContinue);
  document.getElementById('btn-dev-menu')?.addEventListener('click', onMenu);
}

const DEV911_ITEMS: { key: string; label: string }[] = [
  { key: 'title', label: '/dev911/title — Title Phone' },
  { key: 'chai', label: '/dev911/chai — Chai Tapri' },
  { key: 'momo', label: '/dev911/momo — Momo Date' },
  { key: 'metro', label: '/dev911/metro — Metro & Dog' },
  { key: 'store', label: '/dev911/store — Dark Store' },
  { key: 'road', label: '/dev911/road — Traffic Rider' },
  { key: 'apartment', label: '/dev911/apartment — Apartment' },
  { key: 'clinic', label: '/dev911/clinic — Clinic Moment' },
  { key: 'celebration', label: '/dev911/celebration — Celebration' },
  { key: 'smoke', label: '/dev911/smoke — Smoke Break' },
  { key: 'finale', label: '/dev911/finale — Dev Cameo' },
];

export function showDev911Menu(onPick: (routeKey: string) => void): void {
  currentHudMode = '';
  activeCallKey = '';
  const el = rootEl();
  el.innerHTML = `
    <div class="modal-backdrop">
      <div class="scorecard" style="width:min(86%, 620px); max-height:90%; overflow:auto;">
        <span class="brand-pill" style="margin:0;">DEV911 · SCENE JUMP</span>
        <div style="display:grid; grid-template-columns:repeat(2,1fr); gap:8px;">
          ${DEV911_ITEMS.map(
            (item) =>
              `<button class="pixel-btn secondary dev911-btn" data-key="${item.key}" style="padding:8px 10px; font-size:9px; text-align:left;">${escapeHtml(item.label)}</button>`,
          ).join('')}
        </div>
      </div>
    </div>
  `;
  el.querySelectorAll<HTMLButtonElement>('.dev911-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.key;
      if (k) {
        clearOverlay();
        onPick(k);
      }
    });
  });
}
