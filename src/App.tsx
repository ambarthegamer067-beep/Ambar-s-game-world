/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Car,
  Wrench,
  Building2,
  Map as MapIcon,
  Camera,
  Sun,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Coins,
  Maximize2,
  Minimize2,
  Smartphone,
  Siren,
  Star,
  Footprints,
  ShoppingBag,
  Flame,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  BMW_CATALOG,
  SHAHDOL_MISSIONS,
  SHAHDOL_PROPERTIES,
  formatINR,
} from './game/bmwCatalog';
import {
  SaveState,
  getEmpireIncomePerMin,
  getEmpireLevel,
  loadSave,
  persistSave,
} from './game/saveSystem';
import {
  CameraMode,
  HudSnapshot,
  ShahdolGameEngine,
  TimeOfDay,
  getModelById,
} from './game/engine';
import { ShahdolMinimap } from './components/ShahdolMapView';
import { EmpireModal, ModalTab } from './components/EmpireModal';
import { MarketModal } from './components/MarketModal';
import { MarketItem } from './game/marketItems';

interface ToastMsg {
  id: number;
  text: string;
  tone: 'cash' | 'info' | 'warn';
}

const DEFAULT_HUD: HudSnapshot = {
  speedKmh: 0,
  gear: 'N',
  rpmRatio: 0.1,
  boost: 100,
  drifting: false,
  driftScore: 0,
  x: 0,
  z: 42,
  heading: 0,
  district: 'Jay Stambh Chowk',
  nearbyPropertyId: null,
  nearbyMissionId: null,
  activeMission: null,
  cameraMode: 'chase',
  timeOfDay: 'golden',
  wantedLevel: 0,
  escapeTimer: 0,
  policeDistance: null,
  isOnFoot: false,
  canEnterCar: false,
  nearMarket: false,
  driftActive: false,
  arrestPhase: 'none',
  jailTimer: 0,
};

const TIME_LABELS: Record<TimeOfDay, string> = {
  golden: 'Golden',
  day: 'Day',
  dusk: 'Dusk',
  night: 'Night',
};

const CAMERA_MODES: CameraMode[] = ['chase', 'far', 'sport', 'hood', 'cockpit', 'drone', 'orbit'];

const CAM_LABELS: Record<CameraMode, string> = {
  chase: 'Chase',
  far: 'Far',
  sport: 'Sport',
  hood: 'Hood',
  cockpit: 'Cockpit',
  drone: 'Drone',
  orbit: 'Orbit',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ShahdolGameEngine | null>(null);

  const [save, setSave] = useState<SaveState>(() => loadSave());
  const saveRef = useRef(save);
  saveRef.current = save;

  const [started, setStarted] = useState(false);
  const [modalTab, setModalTab] = useState<ModalTab | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(DEFAULT_HUD);
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth && window.innerWidth < 768 : false
  );
  const [dismissRotate, setDismissRotate] = useState(false);
  const [verticalMode, setVerticalMode] = useState(false);
  const [marketOpen, setMarketOpen] = useState(false);
  const [bailPasses, setBailPasses] = useState(0);
  const [marketCounts, setMarketCounts] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const toggleVerticalMode = () => {
    setVerticalMode((v) => !v);
    window.setTimeout(() => window.dispatchEvent(new Event('resize')), 40);
    window.setTimeout(() => window.dispatchEvent(new Event('resize')), 180);
  };

  useEffect(() => {
    const checkOrient = () => {
      setIsPortrait(window.innerHeight > window.innerWidth && window.innerWidth < 768);
    };
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    window.addEventListener('resize', checkOrient);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('resize', checkOrient);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  const toggleLandscapeFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        const orient = screen.orientation as unknown as { lock?: (o: string) => Promise<void> };
        if (orient?.lock) await orient.lock('landscape').catch(() => {});
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen or orientation lock not allowed in this frame
    }
  };

  // Touch state ref for mobile driving
  const touchRef = useRef({ throttle: 0, steer: 0, drift: false, boost: false });

  const showToast = useCallback((text: string, tone: ToastMsg['tone'] = 'info') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateSave = useCallback((updater: (prev: SaveState) => SaveState) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSave(next);
      return next;
    });
  }, []);

  // Store interact callback in ref so engine always reads latest React state
  const interactRef = useRef<() => void>(() => {});
  interactRef.current = () => {
    if (hud.nearbyMissionId) {
      const mission = SHAHDOL_MISSIONS.find((m) => m.id === hud.nearbyMissionId);
      if (mission) {
        engineRef.current?.startMission(mission);
        showToast(`Event Started: ${mission.name}`, 'info');
      }
      return;
    }
    if (hud.nearbyPropertyId) {
      const prop = SHAHDOL_PROPERTIES.find((p) => p.id === hud.nearbyPropertyId);
      if (prop) {
        setModalTab(saveRef.current.ownedPropertyIds.includes(prop.id) ? 'showroom' : 'empire');
      }
      return;
    }
    if (hud.nearMarket) {
      setMarketOpen(true);
    }
  };

  // Mount Three.js Shahdol World ONCE
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const initialSave = saveRef.current;
    const initialModel = getModelById(initialSave.activeCarId);
    const initialColor = initialSave.carColors[initialModel.id] || initialModel.defaultColor;
    const initialTune = initialSave.carTunes[initialModel.id] || 0;

    const engine = new ShahdolGameEngine(
      container,
      initialModel,
      initialColor,
      initialTune,
      initialSave.ownedPropertyIds,
      {
        onHudUpdate: (snap) => setHud(snap),
        onPickupCash: (amount, label) => {
          updateSave((s) => ({ ...s, cash: s.cash + amount, xp: s.xp + 60 }));
          showToast(`+${formatINR(amount)} · ${label}`, 'cash');
        },
        onMissionComplete: (mission, reward) => {
          updateSave((s) => ({
            ...s,
            cash: s.cash + reward,
            xp: s.xp + 320,
            completedMissionIds: s.completedMissionIds.includes(mission.id)
              ? s.completedMissionIds
              : [...s.completedMissionIds, mission.id],
          }));
          showToast(`Completed ${mission.name} · +${formatINR(reward)}`, 'cash');
        },
        onMissionFail: (mission) => {
          showToast(`Time expired on ${mission.name}`, 'warn');
        },
        onPoliceEscape: (reward) => {
          updateSave((s) => ({ ...s, cash: s.cash + reward, xp: s.xp + 200 }));
          showToast(`Escaped MP Police · +${formatINR(reward)}`, 'cash');
        },
        onPoliceBust: (fine) => {
          updateSave((s) => ({ ...s, cash: Math.max(0, s.cash - fine) }));
          showToast(`MP Police Challan · -${formatINR(fine)}`, 'warn');
        },
        onTopSpeedRecord: (kmh) => {
          if (kmh > saveRef.current.topSpeedKmh) {
            updateSave((s) => ({ ...s, topSpeedKmh: Math.max(s.topSpeedKmh, kmh) }));
          }
        },
        onBestDriftRecord: (score) => {
          if (score > saveRef.current.bestDriftScore) {
            updateSave((s) => ({ ...s, bestDriftScore: Math.max(s.bestDriftScore, score) }));
          }
        },
        onDistanceDelta: (km) => {
          updateSave((s) => ({ ...s, distanceKm: s.distanceKm + km, xp: s.xp + 12 }));
        },
        onInteract: () => interactRef.current(),
        onContextLost: () => setContextLost(true),
      }
    );

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast, updateSave]);

  // Sync play/pause state with engine
  useEffect(() => {
    engineRef.current?.setPlaying(started);
  }, [started]);

  useEffect(() => {
    engineRef.current?.setPaused(modalTab !== null || marketOpen);
  }, [modalTab, marketOpen]);

  // Passive Shahdol Empire income ticker
  useEffect(() => {
    if (!started) return;
    const id = window.setInterval(() => {
      const ratePerMin = getEmpireIncomePerMin(saveRef.current);
      if (ratePerMin > 0) {
        updateSave((s) => ({
          ...s,
          pendingIncome: s.pendingIncome + Math.round(ratePerMin / 30),
        }));
      }
    }, 2000);
    return () => window.clearInterval(id);
  }, [started, updateSave]);

  // Hotkeys for modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!started) {
        if (e.code === 'Enter' || e.code === 'Space') setStarted(true);
        return;
      }
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === 'Escape') {
        setModalTab(null);
        setMarketOpen(false);
      } else if (e.code === 'KeyG') {
        setMarketOpen(false);
        setModalTab((prev) => (prev === 'showroom' ? null : 'showroom'));
      } else if (e.code === 'KeyM') {
        setMarketOpen(false);
        setModalTab((prev) => (prev === 'map' ? null : 'map'));
      } else if (e.code === 'KeyP') {
        setMarketOpen(false);
        setModalTab((prev) => (prev === 'empire' ? null : 'empire'));
      } else if (e.code === 'KeyB') {
        setModalTab(null);
        setMarketOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started]);

  const handleBuyCar = (carId: string, paintHex: string) => {
    const model = getModelById(carId);
    if (save.cash < model.price || save.ownedCarIds.includes(carId)) return;
    updateSave((s) => ({
      ...s,
      cash: s.cash - model.price,
      ownedCarIds: [...s.ownedCarIds, carId],
      activeCarId: carId,
      carColors: { ...s.carColors, [carId]: paintHex },
      carTunes: { ...s.carTunes, [carId]: 0 },
      xp: s.xp + 250,
    }));
    engineRef.current?.swapActiveBMW(model, paintHex, 0);
    engineRef.current?.playCashChime();
    showToast(`Purchased ${model.name}! Delivered to Shahdol.`, 'cash');
  };

  const handleSelectActiveCar = (carId: string) => {
    const model = getModelById(carId);
    const color = save.carColors[carId] || model.defaultColor;
    const tune = save.carTunes[carId] || 0;
    updateSave((s) => ({ ...s, activeCarId: carId }));
    engineRef.current?.swapActiveBMW(model, color, tune);
    showToast(`Now driving ${model.name}`, 'info');
  };

  const handleChangePaint = (carId: string, paintHex: string, cost: number) => {
    if (save.cash < cost) return;
    updateSave((s) => ({
      ...s,
      cash: s.cash - cost,
      carColors: { ...s.carColors, [carId]: paintHex },
    }));
    if (carId === save.activeCarId) engineRef.current?.updateCarPaint(paintHex);
    if (cost > 0) engineRef.current?.playCashChime();
    showToast('Paint finish updated', 'info');
  };

  const handleUpgradeTune = (carId: string, level: number, cost: number) => {
    if (save.cash < cost) return;
    updateSave((s) => ({
      ...s,
      cash: s.cash - cost,
      carTunes: { ...s.carTunes, [carId]: level },
      xp: s.xp + 120,
    }));
    if (carId === save.activeCarId) engineRef.current?.updateCarTune(level);
    engineRef.current?.playCashChime();
    showToast(`Upgraded to Tune Stage ${level}`, 'cash');
  };

  const handleBuyProperty = (propId: string) => {
    const prop = SHAHDOL_PROPERTIES.find((p) => p.id === propId);
    if (!prop || save.ownedPropertyIds.includes(propId) || save.cash < prop.cost) return;
    const nextOwned = [...save.ownedPropertyIds, propId];
    updateSave((s) => ({
      ...s,
      cash: s.cash - prop.cost,
      ownedPropertyIds: nextOwned,
      propertyLevels: { ...s.propertyLevels, [propId]: 1 },
      xp: s.xp + 500,
    }));
    engineRef.current?.updateOwnedProperties(nextOwned);
    engineRef.current?.playCashChime();
    showToast(`Acquired ${prop.name}!`, 'cash');
  };

  const handleUpgradeProperty = (propId: string) => {
    const prop = SHAHDOL_PROPERTIES.find((p) => p.id === propId);
    if (!prop) return;
    const lvl = save.propertyLevels[propId] || 1;
    if (lvl >= 3) return;
    const cost = Math.round((prop.cost || 6000000) * (0.65 * lvl));
    if (save.cash < cost) return;
    updateSave((s) => ({
      ...s,
      cash: s.cash - cost,
      propertyLevels: { ...s.propertyLevels, [propId]: lvl + 1 },
      xp: s.xp + 280,
    }));
    engineRef.current?.playCashChime();
    showToast(`${prop.name} upgraded to Tier ${lvl + 1}`, 'cash');
  };

  const handleCollectIncome = () => {
    if (save.pendingIncome < 1000) return;
    const amt = save.pendingIncome;
    updateSave((s) => ({ ...s, cash: s.cash + amt, pendingIncome: 0 }));
    engineRef.current?.playCashChime();
    showToast(`Collected ${formatINR(amt)} Empire Revenue`, 'cash');
  };

  const handleTouch = (patch: Partial<typeof touchRef.current>) => {
    touchRef.current = { ...touchRef.current, ...patch };
    engineRef.current?.setTouchControls(touchRef.current);
  };

  const handleBuyMarketItem = (item: MarketItem) => {
    if (save.cash < item.price) return;
    updateSave((s) => ({
      ...s,
      cash: s.cash - item.price + (item.effectKind === 'cash_perk' ? item.effectValue : 0),
      xp: s.xp + (item.effectKind === 'xp' ? item.effectValue : 40),
    }));
    setMarketCounts((prev) => ({ ...prev, [item.id]: (prev[item.id] || 0) + 1 }));
    if (item.effectKind === 'bail_pass') {
      setBailPasses((p) => p + item.effectValue);
    }
    engineRef.current?.grantMarketBoost(item.effectKind);
    showToast(`${item.icon} ${item.name} · ${item.effectLabel}`, 'cash');
  };

  const handlePayBail = () => {
    if (bailPasses > 0) {
      setBailPasses((p) => Math.max(0, p - 1));
      engineRef.current?.payBail();
      showToast('VIP Bail Pass used · Free from Shahdol Central Jail!', 'cash');
      return;
    }
    if (save.cash >= 50000) {
      updateSave((s) => ({ ...s, cash: Math.max(0, s.cash - 50000) }));
      engineRef.current?.payBail();
      showToast('Paid ₹50,000 Bail · Released from Shahdol Central Jail', 'info');
    } else {
      engineRef.current?.payBail();
      showToast('Released on Shahdol bond!', 'info');
    }
  };

  const activeModel = getModelById(save.activeCarId);
  const incomePerMin = getEmpireIncomePerMin(save);
  const empireLevel = getEmpireLevel(save.xp, save.ownedCarIds.length, save.ownedPropertyIds.length);
  const nearbyProp = hud.nearbyPropertyId
    ? SHAHDOL_PROPERTIES.find((p) => p.id === hud.nearbyPropertyId)
    : null;
  const nearbyMission = hud.nearbyMissionId
    ? SHAHDOL_MISSIONS.find((m) => m.id === hud.nearbyMissionId)
    : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#06090f] flex items-center justify-center">
      <div
        className={`relative h-full overflow-hidden bg-[#0b0e14] transition-all duration-200 ${
          verticalMode
            ? 'w-full max-w-[430px] border-x border-white/15 shadow-2xl'
            : 'w-full'
        }`}
      >
      {/* Isolated WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0b0e14] p-6 text-center">
          <h2 className="text-xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
            Graphics Context Interrupted
          </h2>
          <p className="text-sm text-slate-400 mt-2 max-w-sm">
            Reload the page to resume driving across Shahdol, Madhya Pradesh.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-5 py-2 rounded-lg bg-[#1c69d4] text-white text-sm font-semibold cursor-pointer"
          >
            Reload Game
          </button>
        </div>
      )}

      {/* LANDING TITLE OVERLAY (Transparent over live orbiting 3D BMW in Shahdol!) */}
      {!started && !contextLost && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 bg-gradient-to-t from-black/75 via-transparent to-black/40 pointer-events-none">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-xs font-medium tracking-widest text-amber-200/90 uppercase">
                Shahdol · Madhya Pradesh
              </span>
              <h1
                className="text-3xl sm:text-5xl font-bold tracking-tight text-white mt-1"
                style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
              >
                Shahdol BMW Empire
              </h1>
              <div className="h-1 w-28 m-stripe-bar mt-2.5 rounded-full" />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="max-w-md">
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                Drive all {BMW_CATALOG.length} BMW models across an open-world Shahdol map featuring Jay Stambh Chowk, Virateshwar Mandir, Mohan Ram Talab, Railway Station, and NH-43 Bypass.
              </p>
              <div className="mt-2.5 text-xs text-slate-300/85">
                WASD Drive/Walk · Space Drift · Shift Boost · F Exit/Enter Car · G Showroom · M Map · E Interact
              </div>
            </div>

            <button
              onClick={() => setStarted(true)}
              className="pointer-events-auto px-8 py-3.5 rounded-xl bg-[#1c69d4] hover:bg-[#1758b3] text-white text-base font-bold tracking-wide shadow-xl transition-transform hover:scale-[1.02] cursor-pointer whitespace-nowrap"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Drive Now
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE DRIVING HUD */}
      {started && !contextLost && (
        <>
          {/* Subtle alternating Red/Blue Siren Edge Tint during MP Police Chase */}
          {hud.wantedLevel > 0 && (
            <div
              className="pointer-events-none absolute inset-0 z-10 border-4 animate-pulse"
              style={{
                borderColor: 'rgba(239, 68, 68, 0.5)',
                boxShadow:
                  'inset 28px 0 60px -24px rgba(239, 68, 68, 0.35), inset -28px 0 60px -24px rgba(59, 130, 246, 0.38)',
              }}
            />
          )}
          {/* TOP-LEFT: Minimal Empire Status */}
          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-10 flex flex-col gap-2 pointer-events-auto">
            <div className="px-3.5 py-2.5 rounded-xl bg-[#0b111c]/88 border border-white/12 shadow-lg min-w-[200px]">
              <div className="flex items-center justify-between gap-4">
                <span className="text-base font-bold text-emerald-400 font-mono tabular-nums">
                  {formatINR(save.cash)}
                </span>
                <span className="text-[11px] font-medium text-slate-300 font-mono tabular-nums">
                  Lv.{empireLevel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 text-[11px] text-slate-400 mt-0.5">
                <span className="truncate max-w-[140px]">{activeModel.name}</span>
                <span className="font-mono tabular-nums text-sky-300">+{formatINR(incomePerMin)}/m</span>
              </div>
              <div className="text-[11px] text-amber-200/90 mt-1 pt-1 border-t border-white/10 truncate">
                {hud.district}
              </div>
            </div>

            {save.pendingIncome >= 20000 && (
              <button
                onClick={handleCollectIncome}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md cursor-pointer"
              >
                <Coins className="w-3.5 h-3.5" />
                Collect {formatINR(save.pendingIncome)}
              </button>
            )}
          </div>

          {/* TOP-RIGHT: Live Shahdol Minimap */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 pointer-events-auto">
            <ShahdolMinimap
              x={hud.x}
              z={hud.z}
              heading={hud.heading}
              ownedPropertyIds={save.ownedPropertyIds}
              activeMission={hud.activeMission}
              onExpand={() => setModalTab('map')}
            />
          </div>

          {/* TOP-CENTER: Active Mission Bar, Wanted Alert, or Contextual Interaction Prompt */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2 pointer-events-none">
            {hud.wantedLevel > 0 && (
              <div className="flex items-center gap-2.5 px-4 py-1.5 rounded-xl bg-[#0b111c]/92 border border-red-500/60 shadow-xl">
                <Siren className="w-4 h-4 text-red-400 animate-pulse" />
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3].map((lvl) => (
                    <Star
                      key={lvl}
                      className={`w-4 h-4 ${
                        lvl <= hud.wantedLevel
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs font-semibold text-red-200 font-mono tabular-nums">
                  {hud.policeDistance !== null && hud.policeDistance > 115
                    ? `Escaping ${hud.escapeTimer.toFixed(1)}s`
                    : `MP Police ${hud.policeDistance !== null ? `${hud.policeDistance}m` : 'Chasing!'}`}
                </span>
              </div>
            )}

            {hud.activeMission && (
              <div className="pointer-events-auto flex items-center gap-4 px-4 py-2.5 rounded-xl bg-[#0b111c]/92 border border-emerald-500/45 shadow-xl">
                <div>
                  <div className="text-xs font-semibold text-emerald-400">
                    {hud.activeMission.mission.name}
                  </div>
                  <div className="text-[11px] text-slate-300 font-mono tabular-nums mt-0.5">
                    {hud.activeMission.mission.type === 'sprint' &&
                      hud.activeMission.mission.checkpoints &&
                      `Checkpoint ${hud.activeMission.checkpointIndex + 1}/${hud.activeMission.mission.checkpoints.length} · ${hud.activeMission.timeRemaining.toFixed(1)}s`}
                    {hud.activeMission.mission.type === 'speed_trap' &&
                      `Hit ${hud.activeMission.mission.targetSpeedKmh} km/h · Best ${hud.activeMission.peakSpeed} km/h`}
                    {hud.activeMission.mission.type === 'drift' &&
                      `Drift ${hud.activeMission.driftProgress} / ${hud.activeMission.mission.targetDriftScore} pts`}
                  </div>
                </div>
                <button
                  onClick={() => engineRef.current?.cancelMission()}
                  className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Cancel Event"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {hud.isOnFoot && hud.canEnterCar && (
              <button
                onClick={() => engineRef.current?.toggleOnFoot()}
                className="pointer-events-auto flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1c69d4] hover:bg-[#1758b3] border border-sky-300/60 text-xs font-semibold text-white shadow-lg cursor-pointer"
              >
                <Car className="w-3.5 h-3.5" />
                Press F · Enter {activeModel.name}
              </button>
            )}

            {hud.isOnFoot && !hud.canEnterCar && (
              <div className="px-3.5 py-1.5 rounded-lg bg-[#0b111c]/88 border border-white/12 text-[11px] font-medium text-sky-200 shadow-lg">
                Exploring on Foot · Shift to Sprint
              </div>
            )}

            {!hud.activeMission && !hud.isOnFoot && (nearbyMission || nearbyProp) && (
              <button
                onClick={() => interactRef.current()}
                className="pointer-events-auto px-4 py-2 rounded-lg bg-[#0b111c]/92 hover:bg-slate-900 border border-[#1c69d4]/70 text-xs font-semibold text-white shadow-lg cursor-pointer"
              >
                {nearbyMission
                  ? `Press E · Start ${nearbyMission.name} (${formatINR(nearbyMission.reward)})`
                  : `Press E · ${nearbyProp!.name} (${save.ownedPropertyIds.includes(nearbyProp!.id) ? 'Enter Showroom' : `Buy ${formatINR(nearbyProp!.cost)}`})`}
              </button>
            )}

            {!hud.activeMission && !nearbyMission && !nearbyProp && hud.nearMarket && hud.arrestPhase === 'none' && (
              <button
                onClick={() => setMarketOpen(true)}
                className="pointer-events-auto flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600/95 hover:bg-amber-500 border border-amber-200/70 text-xs font-bold text-slate-950 shadow-lg cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Press E · Shop Shahdol Bazaar
              </button>
            )}

            {toast && (
              <div
                key={toast.id}
                className={`px-4 py-2 rounded-lg text-xs font-semibold shadow-lg border ${
                  toast.tone === 'cash'
                    ? 'bg-emerald-950/92 border-emerald-500/50 text-emerald-300'
                    : toast.tone === 'warn'
                    ? 'bg-red-950/92 border-red-500/50 text-red-300'
                    : 'bg-[#0b111c]/92 border-white/15 text-slate-100'
                }`}
              >
                {toast.text}
              </div>
            )}
          </div>

          {/* BOTTOM-RIGHT: Digital Automotive Speedometer */}
          <div className="absolute bottom-3 right-3 sm:bottom-5 sm:right-5 z-10 pointer-events-none flex flex-col items-end gap-1.5">
            {hud.drifting && hud.driftScore > 20 && (
              <div className="px-3 py-1 rounded-md bg-amber-500/90 text-slate-950 text-xs font-bold font-mono tabular-nums">
                DRIFT +{hud.driftScore}
              </div>
            )}
            <div className="px-4 py-2.5 rounded-xl bg-[#0b111c]/88 border border-white/12 shadow-xl min-w-[148px]">
              <div className="flex items-baseline justify-between gap-3">
                <span
                  className="text-4xl font-bold leading-none text-white font-mono tabular-nums"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {hud.speedKmh}
                </span>
                <div className="text-right">
                  <div className="text-lg font-bold leading-none text-sky-400 font-mono">
                    {hud.gear}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">km/h</div>
                </div>
              </div>
              {/* RPM Bar */}
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${Math.round(hud.rpmRatio * 100)}%`,
                    background:
                      hud.rpmRatio > 0.85
                        ? '#ef4444'
                        : hud.rpmRatio > 0.65
                        ? '#f59e0b'
                        : '#38bdf8',
                  }}
                />
              </div>
              {/* Boost Bar */}
              <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1.5">
                <span>Boost</span>
                <span className="font-mono tabular-nums">{Math.round(hud.boost)}%</span>
              </div>
              <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden mt-0.5">
                <div
                  className="h-full bg-[#1c69d4]"
                  style={{ width: `${Math.round(hud.boost)}%` }}
                />
              </div>
            </div>
          </div>

          {/* PORTRAIT ROTATE SUGGESTION (mobile vertical view only) */}
          {isPortrait && !dismissRotate && (
            <div className="fixed top-2 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0b111c]/95 border border-amber-400/50 text-[11px] text-amber-100 shadow-xl whitespace-nowrap">
              <Smartphone className="w-3.5 h-3.5 rotate-90 text-amber-300" />
              <span>Rotate horizontal for full view</span>
              <button
                onClick={toggleLandscapeFullscreen}
                className="px-2 py-0.5 rounded bg-[#1c69d4] text-white font-semibold cursor-pointer"
              >
                Landscape
              </button>
              <button
                onClick={() => setDismissRotate(true)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* BOTTOM-CENTER: Collapsible Horizontal Control Dock + 7 Camera Angle Switcher */}
          <div className={`${verticalMode ? 'hidden' : 'hidden md:flex'} flex-col items-center absolute bottom-3 left-1/2 -translate-x-1/2 z-10 pointer-events-auto`}>
            <button
              onClick={() => setDockCollapsed((c) => !c)}
              className="flex items-center gap-1 px-2.5 py-0.5 rounded-t-lg bg-[#0b111c]/88 border border-b-0 border-white/12 text-[10px] text-slate-400 hover:text-white cursor-pointer"
            >
              {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              <span>{dockCollapsed ? 'Show Controls' : 'Hide'}</span>
            </button>
            {!dockCollapsed && (
              <div className="flex flex-col items-center gap-1.5">
                {/* Camera Angle Strip (One-Click All 7 Angles) */}
                <div className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-[#0b111c]/88 border border-white/12 shadow-lg">
                  <Camera className="w-3.5 h-3.5 text-sky-400 mx-1 shrink-0" />
                  {CAMERA_MODES.map((mode) => (
                    <button
                      key={mode}
                      onClick={() => engineRef.current?.setCameraMode(mode)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        hud.cameraMode === mode
                          ? 'bg-[#1c69d4] text-white'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {CAM_LABELS[mode]}
                    </button>
                  ))}
                  <span className="text-[10px] text-slate-500 px-1 hidden lg:inline">Drag to look</span>
                </div>

                {/* Main Horizontal Action Row */}
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0b111c]/90 border border-white/12 shadow-xl">
                  <button
                    onClick={() => setModalTab('showroom')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1c69d4] hover:bg-[#1758b3] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Car className="w-3.5 h-3.5" /> Showroom
                  </button>
                  <button
                    onClick={() => setModalTab('garage')}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    <Wrench className="w-3.5 h-3.5" /> Garage
                  </button>
                  <button
                    onClick={() => setModalTab('empire')}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    <Building2 className="w-3.5 h-3.5" /> Empire
                  </button>
                  <button
                    onClick={() => setModalTab('map')}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    <MapIcon className="w-3.5 h-3.5" /> Map
                  </button>
                  <button
                    onClick={() => setMarketOpen(true)}
                    title="Shahdol Main Bazaar (B)"
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      hud.nearMarket
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-amber-700/85 hover:bg-amber-600 text-amber-50'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" /> Market
                  </button>
                  <div className="w-px h-5 bg-white/12 mx-0.5" />
                  <button
                    onPointerDown={() => engineRef.current?.setDriftHold(true)}
                    onPointerUp={() => engineRef.current?.setDriftHold(false)}
                    onPointerLeave={() => engineRef.current?.setDriftHold(false)}
                    onDoubleClick={() => engineRef.current?.toggleDrift()}
                    title="Hold to Drift (Space) · Double-click to Lock"
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap select-none transition-colors ${
                      hud.driftActive
                        ? 'bg-orange-500 text-slate-950 shadow-lg'
                        : 'bg-orange-600/90 hover:bg-orange-500 text-white'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" /> DRIFT
                  </button>
                  <button
                    onClick={() => engineRef.current?.toggleOnFoot()}
                    disabled={hud.isOnFoot && !hud.canEnterCar}
                    title={hud.isOnFoot ? 'Enter BMW (F)' : 'Exit BMW (F)'}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      hud.isOnFoot
                        ? hud.canEnterCar
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-slate-900 text-slate-500 cursor-not-allowed'
                        : 'bg-slate-800 hover:bg-slate-700 text-amber-200'
                    }`}
                  >
                    {hud.isOnFoot ? <Car className="w-3.5 h-3.5" /> : <Footprints className="w-3.5 h-3.5" />}
                    {hud.isOnFoot ? 'Enter' : 'Exit'}
                  </button>
                  <button
                    onClick={toggleVerticalMode}
                    title={verticalMode ? 'Switch to Horizontal (Landscape)' : 'Switch to Vertical (Portrait)'}
                    className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      verticalMode
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <Smartphone className={`w-3.5 h-3.5 ${verticalMode ? '' : 'rotate-90'}`} />
                    {verticalMode ? 'Horizontal' : 'Vertical'}
                  </button>
                  <button
                    onClick={() => engineRef.current?.cycleTimeOfDay()}
                    title="Time of Day (L)"
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs cursor-pointer whitespace-nowrap"
                  >
                    <Sun className="w-3.5 h-3.5" /> {TIME_LABELS[hud.timeOfDay]}
                  </button>
                  <button
                    onClick={toggleLandscapeFullscreen}
                    title="Fullscreen Landscape"
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
                    aria-label="Fullscreen Landscape"
                  >
                    {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => engineRef.current?.resetToRoad()}
                    title="Reset to Jay Stambh (R)"
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
                    aria-label="Reset"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      const next = !muted;
                      setMuted(next);
                      engineRef.current?.setMuted(next);
                    }}
                    title="Toggle Sound"
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
                    aria-label="Toggle Sound"
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* COMPACT VERTICAL / MOBILE RACING CONTROLS (Left: Steer, Center: Cam/Menu, Right: Pedals) */}
          <div className={`${verticalMode ? 'flex' : 'md:hidden flex'} absolute bottom-3 left-3 z-10 flex-col gap-1.5 pointer-events-auto`}>
            <div className="flex flex-wrap gap-1 max-w-[180px]">
              <button
                onClick={() => setModalTab('showroom')}
                className="px-2 py-1 rounded bg-[#1c69d4] text-white text-[10px] font-semibold"
              >
                BMWs
              </button>
              <button
                onClick={() => setModalTab('empire')}
                className="px-2 py-1 rounded bg-slate-900/90 border border-white/15 text-white text-[10px] font-semibold"
              >
                Empire
              </button>
              <button
                onClick={() => engineRef.current?.cycleCamera()}
                className="px-2 py-1 rounded bg-slate-900/90 border border-white/15 text-sky-300 text-[10px] font-semibold"
              >
                {CAM_LABELS[hud.cameraMode]}
              </button>
              <button
                onClick={() => engineRef.current?.toggleOnFoot()}
                className={`px-2 py-1 rounded text-[10px] font-semibold ${
                  hud.isOnFoot
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-600 text-white'
                }`}
              >
                {hud.isOnFoot ? 'Enter' : 'Exit'}
              </button>
              <button
                onClick={() => setMarketOpen(true)}
                className="px-2 py-1 rounded bg-amber-500 text-slate-950 text-[10px] font-bold"
              >
                Market
              </button>
              <button
                onClick={toggleVerticalMode}
                className="px-2 py-1 rounded bg-sky-700 text-white text-[10px] font-semibold"
              >
                {verticalMode ? 'Horiz' : 'Vert'}
              </button>
              <button
                onClick={toggleLandscapeFullscreen}
                className="px-1.5 py-1 rounded bg-slate-900/90 border border-white/15 text-slate-200 text-[10px]"
                aria-label="Fullscreen Landscape"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            </div>
            <div className="flex gap-2">
              <button
                onPointerDown={() => handleTouch({ steer: 1 })}
                onPointerUp={() => handleTouch({ steer: 0 })}
                onPointerLeave={() => handleTouch({ steer: 0 })}
                className="w-14 h-12 rounded-xl bg-slate-900/82 border border-white/25 text-white text-xl font-bold active:bg-[#1c69d4]"
              >
                ◀
              </button>
              <button
                onPointerDown={() => handleTouch({ steer: -1 })}
                onPointerUp={() => handleTouch({ steer: 0 })}
                onPointerLeave={() => handleTouch({ steer: 0 })}
                className="w-14 h-12 rounded-xl bg-slate-900/82 border border-white/25 text-white text-xl font-bold active:bg-[#1c69d4]"
              >
                ▶
              </button>
            </div>
          </div>

          <div className={`${verticalMode ? 'flex' : 'md:hidden flex'} absolute bottom-28 right-3 z-10 flex-col items-end gap-2 pointer-events-auto`}>
            <button
              onPointerDown={() => engineRef.current?.setDriftHold(true)}
              onPointerUp={() => engineRef.current?.setDriftHold(false)}
              onPointerLeave={() => engineRef.current?.setDriftHold(false)}
              className={`px-4 h-10 rounded-xl border border-white/25 text-xs font-extrabold tracking-wide ${
                hud.driftActive ? 'bg-orange-400 text-slate-950' : 'bg-orange-600/90 text-white'
              }`}
            >
              🔥 DRIFT
            </button>
            <div className="flex gap-2">
              <button
                onPointerDown={() => handleTouch({ throttle: -1, drift: true })}
                onPointerUp={() => handleTouch({ throttle: 0, drift: false })}
                onPointerLeave={() => handleTouch({ throttle: 0, drift: false })}
                className="w-14 h-12 rounded-xl bg-red-600/85 border border-white/25 text-white text-[11px] font-bold"
              >
                BRK
              </button>
              <button
                onPointerDown={() => handleTouch({ throttle: 1, boost: true })}
                onPointerUp={() => handleTouch({ throttle: 0, boost: false })}
                onPointerLeave={() => handleTouch({ throttle: 0, boost: false })}
                className="w-16 h-12 rounded-xl bg-emerald-600/90 border border-white/25 text-white text-xs font-bold"
              >
                GAS
              </button>
            </div>
          </div>
        </>
      )}

      {/* DRAMATIC POLICE ARREST / BUSTED PRISON BARS SLAM CUTSCENE */}
      {started && hud.arrestPhase === 'busted' && (
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden arrest-strobe flex items-center justify-center">
          {/* Slamming steel prison bars */}
          <div className="prison-bars-slam absolute inset-0 flex justify-evenly">
            {Array.from({ length: 11 }).map((_, idx) => (
              <div
                key={idx}
                className="w-2.5 sm:w-3.5 h-full bg-gradient-to-r from-zinc-950 via-zinc-700 to-zinc-950 shadow-2xl border-x border-black"
              />
            ))}
          </div>
          <div className="relative z-10 px-8 py-4 rounded-2xl bg-black/82 border-2 border-red-500/80 text-center shadow-2xl">
            <div className="flex items-center justify-center gap-2 text-red-400 mb-1">
              <ShieldAlert className="w-6 h-6 animate-pulse" />
              <span className="text-xs font-bold tracking-widest uppercase">MP Police · Shahdol</span>
            </div>
            <div
              className="text-4xl sm:text-6xl font-black tracking-wider text-red-500 drop-shadow-lg"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              BUSTED
            </div>
            <div className="text-xs sm:text-sm text-amber-200 mt-1">
              Taking you to Shahdol Central Jail...
            </div>
          </div>
        </div>
      )}

      {/* SHAHDOL CENTRAL JAIL RELEASE / BAIL OVERLAY */}
      {started && hud.arrestPhase === 'jail' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 pointer-events-auto">
          <div className="w-full max-w-sm rounded-2xl bg-[#0f131c]/95 border-2 border-red-500/60 shadow-2xl p-5 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-red-500/20 border border-red-400/50 mb-3">
              <ShieldAlert className="w-6 h-6 text-red-400" />
            </div>
            <h2
              className="text-xl font-bold text-white tracking-wide"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Shahdol Central Jail
            </h2>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              MP Police ne aapko pakad liya hai! Release hone ka wait karein ya turant bail pay karein.
            </p>
            <div className="mt-4 py-2 rounded-lg bg-black/50 border border-white/10 text-amber-300 font-mono text-2xl font-bold tabular-nums">
              {hud.jailTimer}s
            </div>
            <button
              onClick={handlePayBail}
              className="mt-4 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer shadow-lg"
            >
              {bailPasses > 0 ? `Use Free Bail Pass (${bailPasses} left)` : 'Pay ₹50,000 Bail · Niklo'}
            </button>
          </div>
        </div>
      )}

      {/* SHAHDOL MAIN BAZAAR MARKET MODAL */}
      {marketOpen && (
        <MarketModal
          cash={save.cash}
          bailPasses={bailPasses}
          boughtCounts={marketCounts}
          onBuy={handleBuyMarketItem}
          onClose={() => setMarketOpen(false)}
        />
      )}

      {/* EMPIRE / SHOWROOM / GARAGE / MAP MODAL */}
      {modalTab && (
        <EmpireModal
          tab={modalTab}
          onChangeTab={setModalTab}
          onClose={() => setModalTab(null)}
          save={save}
          playerPos={{ x: hud.x, z: hud.z, heading: hud.heading }}
          activeMission={hud.activeMission}
          onBuyCar={handleBuyCar}
          onSelectActiveCar={handleSelectActiveCar}
          onChangePaint={handleChangePaint}
          onUpgradeTune={handleUpgradeTune}
          onBuyProperty={handleBuyProperty}
          onUpgradeProperty={handleUpgradeProperty}
          onCollectIncome={handleCollectIncome}
          onTeleport={(tx, tz, h) => engineRef.current?.teleportTo(tx, tz, h)}
          onStartMission={(mid) => {
            const m = SHAHDOL_MISSIONS.find((item) => item.id === mid);
            if (m) engineRef.current?.startMission(m);
          }}
        />
      )}
      </div>
    </div>
  );
}
