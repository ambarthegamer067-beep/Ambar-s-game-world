import { useMemo, useState } from 'react';
import {
  X,
  Search,
  Check,
  Car,
  Gauge,
  Building2,
  MapPin,
  Wrench,
  Coins,
  Navigation,
} from 'lucide-react';
import {
  BMW_CATALOG,
  BMW_PAINTS,
  BMWCategory,
  CATEGORY_LABELS,
  SHAHDOL_PROPERTIES,
  TUNE_STAGES,
  formatINR,
  getTuneCost,
} from '../game/bmwCatalog';
import { SaveState, getEmpireIncomePerMin } from '../game/saveSystem';
import { ActiveMissionState } from '../game/engine';
import { BMWPreview3D } from './BMWPreview3D';
import { ShahdolFullMap } from './ShahdolMapView';

export type ModalTab = 'showroom' | 'garage' | 'empire' | 'map';

interface EmpireModalProps {
  tab: ModalTab;
  onChangeTab: (tab: ModalTab) => void;
  onClose: () => void;
  save: SaveState;
  playerPos: { x: number; z: number; heading: number };
  activeMission: ActiveMissionState | null;
  onBuyCar: (carId: string, paintHex: string) => void;
  onSelectActiveCar: (carId: string) => void;
  onChangePaint: (carId: string, paintHex: string, cost: number) => void;
  onUpgradeTune: (carId: string, level: number, cost: number) => void;
  onBuyProperty: (propId: string) => void;
  onUpgradeProperty: (propId: string) => void;
  onCollectIncome: () => void;
  onTeleport: (x: number, z: number, heading?: number) => void;
  onStartMission: (missionId: string) => void;
}

export function EmpireModal({
  tab,
  onChangeTab,
  onClose,
  save,
  playerPos,
  activeMission,
  onBuyCar,
  onSelectActiveCar,
  onChangePaint,
  onUpgradeTune,
  onBuyProperty,
  onUpgradeProperty,
  onCollectIncome,
  onTeleport,
  onStartMission,
}: EmpireModalProps) {
  const [category, setCategory] = useState<BMWCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [selectedCarId, setSelectedCarId] = useState(save.activeCarId);
  const [previewPaintHex, setPreviewPaintHex] = useState<string | null>(null);

  const incomePerMin = getEmpireIncomePerMin(save);

  const listModels = useMemo(() => {
    const pool =
      tab === 'garage'
        ? BMW_CATALOG.filter((m) => save.ownedCarIds.includes(m.id))
        : BMW_CATALOG;
    return pool.filter((m) => {
      if (tab === 'showroom' && category !== 'all' && m.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          m.name.toLowerCase().includes(q) ||
          m.series.toLowerCase().includes(q) ||
          m.chassisCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tab, category, search, save.ownedCarIds]);

  const selectedModel =
    BMW_CATALOG.find((m) => m.id === selectedCarId) ||
    listModels[0] ||
    BMW_CATALOG[0];

  const isOwned = save.ownedCarIds.includes(selectedModel.id);
  const isDriving = save.activeCarId === selectedModel.id;
  const savedColor = save.carColors[selectedModel.id] || selectedModel.defaultColor;
  const displayColor = previewPaintHex || savedColor;
  const tuneLevel = save.carTunes[selectedModel.id] || 0;
  const tuneStage = TUNE_STAGES[tuneLevel] || TUNE_STAGES[0];
  const nextTuneStage = TUNE_STAGES[tuneLevel + 1];
  const nextTuneCost = nextTuneStage ? getTuneCost(selectedModel, nextTuneStage.level) : 0;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-black/70">
      <div className="w-full max-w-[1260px] h-[90vh] max-h-[820px] flex flex-col rounded-2xl overflow-hidden border border-white/15 bg-[#0d131d] shadow-2xl">
        {/* BMW M stripe hairline */}
        <div className="h-1 w-full m-stripe-bar shrink-0" />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 bg-[#0b1019] shrink-0">
          <div className="flex items-center gap-6">
            <h2
              className="text-lg font-bold tracking-wide text-white whitespace-nowrap"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Shahdol BMW Empire
            </h2>
            <nav className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-white/10">
              {(
                [
                  { id: 'showroom', label: `Showroom (${BMW_CATALOG.length})`, icon: Car },
                  { id: 'garage', label: `Garage (${save.ownedCarIds.length})`, icon: Wrench },
                  { id: 'empire', label: `Properties (${save.ownedPropertyIds.length}/${SHAHDOL_PROPERTIES.length})`, icon: Building2 },
                  { id: 'map', label: 'Shahdol Map', icon: MapPin },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => {
                    onChangeTab(id);
                    setPreviewPaintHex(null);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    tab === id
                      ? 'bg-[#1c69d4] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">{id === 'showroom' ? 'Cars' : id === 'garage' ? 'Garage' : id === 'empire' ? 'Empire' : 'Map'}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right leading-tight">
              <div className="text-sm font-bold text-emerald-400 font-mono tabular-nums">
                {formatINR(save.cash)}
              </div>
              <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                +{formatINR(incomePerMin)}/min
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 p-4 sm:p-5 overflow-hidden">
          {tab === 'map' && (
            <ShahdolFullMap
              x={playerPos.x}
              z={playerPos.z}
              heading={playerPos.heading}
              ownedPropertyIds={save.ownedPropertyIds}
              completedMissionIds={save.completedMissionIds}
              activeMission={activeMission}
              onTeleport={(tx, tz, h) => {
                onTeleport(tx, tz, h);
                onClose();
              }}
              onStartMission={(mid) => {
                onStartMission(mid);
                onClose();
              }}
            />
          )}

          {tab === 'empire' && (
            <div className="h-full flex flex-col gap-4 overflow-y-auto empire-scroll pr-1">
              {/* Collect Income Banner */}
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-900/90 border border-white/10">
                <div>
                  <div className="text-xs text-slate-400">Empire Revenue Stream</div>
                  <div className="text-2xl font-bold text-white font-mono tabular-nums">
                    {formatINR(save.pendingIncome)}{' '}
                    <span className="text-sm font-normal text-slate-400">ready to collect</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {save.ownedPropertyIds.length} Shahdol showrooms · {save.ownedCarIds.length} BMWs in fleet · Earning {formatINR(incomePerMin)}/min
                  </div>
                </div>
                <button
                  onClick={onCollectIncome}
                  disabled={save.pendingIncome < 1000}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Coins className="w-4 h-4" />
                  Collect Earnings
                </button>
              </div>

              {/* Property Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {SHAHDOL_PROPERTIES.map((prop) => {
                  const owned = save.ownedPropertyIds.includes(prop.id);
                  const lvl = save.propertyLevels[prop.id] || 1;
                  const currentIncome = Math.round(prop.incomePerMin * (1 + (lvl - 1) * 0.75));
                  const upgradeCost = Math.round((prop.cost || 6000000) * (0.65 * lvl));
                  const canAffordBuy = save.cash >= prop.cost;
                  const canAffordUpgrade = save.cash >= upgradeCost;

                  return (
                    <div
                      key={prop.id}
                      className={`flex flex-col justify-between p-4 rounded-xl border ${
                        owned
                          ? 'bg-slate-900/95 border-[#1c69d4]/50'
                          : 'bg-slate-900/70 border-white/10'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span>{prop.district}</span>
                          <span>{owned ? `Tier ${lvl}/3` : 'Available'}</span>
                        </div>
                        <h3 className="text-base font-bold text-white mt-1">{prop.name}</h3>
                        <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                          {prop.description}
                        </p>
                        <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                          <span className="text-slate-400">Passive Income</span>
                          <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                            +{formatINR(currentIncome)}/min
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex gap-2">
                        {!owned ? (
                          <button
                            onClick={() => onBuyProperty(prop.id)}
                            disabled={!canAffordBuy}
                            className="flex-1 py-2 rounded-lg text-xs font-semibold bg-[#f59e0b] hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 transition-colors cursor-pointer"
                          >
                            Buy · {formatINR(prop.cost)}
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                onTeleport(prop.spawnX, prop.spawnZ, prop.spawnAngle);
                                onClose();
                              }}
                              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                            >
                              <Navigation className="w-3.5 h-3.5" /> Visit
                            </button>
                            {lvl < 3 ? (
                              <button
                                onClick={() => onUpgradeProperty(prop.id)}
                                disabled={!canAffordUpgrade}
                                className="flex-1 py-2 rounded-lg text-xs font-semibold bg-[#1c69d4] hover:bg-[#1758b3] disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer"
                              >
                                Upgrade · {formatINR(upgradeCost)}
                              </button>
                            ) : (
                              <div className="flex-1 py-2 text-center rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-xs font-semibold text-emerald-400">
                                Max Level
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(tab === 'showroom' || tab === 'garage') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full min-h-0">
              {/* Left: Search, Filters & BMW List */}
              <div className="lg:col-span-5 flex flex-col min-h-0 gap-3">
                <div className="relative shrink-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search BMW models (M5, X7, E46, i7...)"
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#1c69d4]"
                  />
                </div>

                {tab === 'showroom' && (
                  <div className="flex flex-wrap gap-1 shrink-0">
                    {(Object.keys(CATEGORY_LABELS) as Array<BMWCategory | 'all'>).map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setCategory(cat)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          category === cat
                            ? 'bg-slate-100 text-slate-950'
                            : 'bg-slate-900 text-slate-400 hover:text-white border border-white/10'
                        }`}
                      >
                        {CATEGORY_LABELS[cat]}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex-1 overflow-y-auto empire-scroll pr-1 space-y-2">
                  {listModels.map((m) => {
                    const owned = save.ownedCarIds.includes(m.id);
                    const driving = save.activeCarId === m.id;
                    const active = selectedModel.id === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => {
                          setSelectedCarId(m.id);
                          setPreviewPaintHex(null);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#16243a] border-[#1c69d4]'
                            : 'bg-slate-900/75 border-white/10 hover:bg-slate-800/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3 h-3 rounded-sm shrink-0 border border-white/25"
                              style={{ backgroundColor: save.carColors[m.id] || m.defaultColor }}
                            />
                            <span className="text-sm font-semibold text-white truncate">
                              {m.name}
                            </span>
                          </div>
                          <span className="text-xs font-mono tabular-nums shrink-0 text-slate-300">
                            {driving ? (
                              <span className="text-sky-400 font-semibold">Driving</span>
                            ) : owned ? (
                              <span className="text-emerald-400 font-semibold">Owned</span>
                            ) : (
                              formatINR(m.price)
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-between mt-1 text-[11px] text-slate-400">
                          <span>
                            {m.chassisCode} · {m.year} · {m.horsepower} hp
                          </span>
                          <span className="font-mono tabular-nums">{m.topSpeedKmh} km/h</span>
                        </div>
                      </button>
                    );
                  })}
                  {listModels.length === 0 && (
                    <div className="text-center py-10 text-xs text-slate-500">
                      No BMW models match your search.
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Live 3D Turntable Inspector + Buy / Tune / Paint */}
              <div className="lg:col-span-7 flex flex-col min-h-0 overflow-y-auto empire-scroll pr-1 gap-4">
                <div className="relative h-56 sm:h-64 rounded-xl overflow-hidden border border-white/10 bg-[radial-gradient(circle_at_50%_40%,#1e2e47_0%,#0b1018_75%)] shrink-0">
                  <BMWPreview3D model={selectedModel} colorHex={displayColor} />
                  <div className="absolute top-3 left-3.5 pointer-events-none">
                    <div className="text-[11px] text-slate-300">
                      {selectedModel.series} · {selectedModel.chassisCode} · {selectedModel.year}
                    </div>
                    <div
                      className="text-xl font-bold text-white tracking-wide"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {selectedModel.name}
                    </div>
                  </div>
                  <div className="absolute bottom-2.5 right-3 text-[10px] text-slate-400 pointer-events-none">
                    Drag to rotate 360°
                  </div>
                </div>

                {/* Specs Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
                  {[
                    { label: 'Engine', value: selectedModel.engine.split(' ').slice(0, 2).join(' ') },
                    { label: 'Power', value: `${selectedModel.horsepower + tuneLevel * 45} hp` },
                    { label: 'Top Speed', value: `${selectedModel.topSpeedKmh + tuneStage.speedBonus} km/h` },
                    { label: 'Rental Income', value: `+${formatINR(selectedModel.passiveIncomePerMin)}/m` },
                  ].map((s) => (
                    <div key={s.label} className="p-2.5 rounded-lg bg-slate-900/85 border border-white/10">
                      <div className="text-[11px] text-slate-400">{s.label}</div>
                      <div className="text-sm font-bold text-white font-mono tabular-nums mt-0.5 truncate">
                        {s.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Paint Selector */}
                <div className="shrink-0">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-slate-300">Exterior Paint Finish</span>
                    <span className="text-slate-400">
                      {BMW_PAINTS.find((p) => p.hex.toLowerCase() === displayColor.toLowerCase())?.name || 'Custom'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {BMW_PAINTS.map((p) => {
                      const active = displayColor.toLowerCase() === p.hex.toLowerCase();
                      return (
                        <button
                          key={p.id}
                          onClick={() => {
                            setPreviewPaintHex(p.hex);
                            if (isOwned && savedColor.toLowerCase() !== p.hex.toLowerCase() && p.price === 0) {
                              onChangePaint(selectedModel.id, p.hex, 0);
                            }
                          }}
                          title={`${p.name} (${p.price === 0 ? 'Free' : formatINR(p.price)})`}
                          className={`w-7 h-7 rounded-md border transition-transform cursor-pointer flex items-center justify-center ${
                            active ? 'border-white scale-110 ring-2 ring-[#1c69d4]' : 'border-white/25 hover:scale-105'
                          }`}
                          style={{ backgroundColor: p.hex }}
                        >
                          {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                        </button>
                      );
                    })}
                  </div>
                  {isOwned && displayColor.toLowerCase() !== savedColor.toLowerCase() && (
                    <button
                      onClick={() => {
                        const preset = BMW_PAINTS.find((p) => p.hex.toLowerCase() === displayColor.toLowerCase());
                        onChangePaint(selectedModel.id, displayColor, preset?.price || 150000);
                        setPreviewPaintHex(null);
                      }}
                      disabled={
                        save.cash <
                        (BMW_PAINTS.find((p) => p.hex.toLowerCase() === displayColor.toLowerCase())?.price || 0)
                      }
                      className="mt-2 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                    >
                      Apply Paint ·{' '}
                      {formatINR(
                        BMW_PAINTS.find((p) => p.hex.toLowerCase() === displayColor.toLowerCase())?.price || 0
                      )}
                    </button>
                  )}
                </div>

                {/* Performance Tuning (when owned) */}
                {isOwned && (
                  <div className="p-3.5 rounded-xl bg-slate-900/85 border border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
                    <div>
                      <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Gauge className="w-3.5 h-3.5 text-sky-400" />
                        Performance Tune · {tuneStage.name}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {nextTuneStage
                          ? `Next: ${nextTuneStage.name} (+${nextTuneStage.speedBonus - tuneStage.speedBonus} km/h top speed)`
                          : 'Fully built to M Track Pack specification'}
                      </div>
                    </div>
                    {nextTuneStage && (
                      <button
                        onClick={() => onUpgradeTune(selectedModel.id, nextTuneStage.level, nextTuneCost)}
                        disabled={save.cash < nextTuneCost}
                        className="px-4 py-2 rounded-lg bg-[#e7222e] hover:bg-red-600 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Upgrade · {formatINR(nextTuneCost)}
                      </button>
                    )}
                  </div>
                )}

                {/* Primary CTA Bar */}
                <div className="flex items-center gap-3 mt-auto pt-2 shrink-0">
                  {!isOwned ? (
                    <button
                      onClick={() => onBuyCar(selectedModel.id, displayColor)}
                      disabled={save.cash < selectedModel.price}
                      className="flex-1 py-3 rounded-xl bg-[#1c69d4] hover:bg-[#1758b3] disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                      {save.cash >= selectedModel.price
                        ? `Buy ${selectedModel.name} · ${formatINR(selectedModel.price)}`
                        : `Need ${formatINR(selectedModel.price - save.cash)} more`}
                    </button>
                  ) : isDriving ? (
                    <button
                      onClick={onClose}
                      className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer"
                    >
                      Drive Now in Shahdol
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        onSelectActiveCar(selectedModel.id);
                        onClose();
                      }}
                      className="flex-1 py-3 rounded-xl bg-[#1c69d4] hover:bg-[#1758b3] text-white text-sm font-bold cursor-pointer"
                    >
                      Deliver & Drive in Shahdol
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
