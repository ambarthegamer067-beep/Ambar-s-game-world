import { Navigation, Flag, Building2 } from 'lucide-react';
import {
  SHAHDOL_LANDMARKS,
  SHAHDOL_MISSIONS,
  SHAHDOL_PROPERTIES,
  formatINR,
} from '../game/bmwCatalog';
import { ActiveMissionState } from '../game/engine';

interface MinimapProps {
  x: number;
  z: number;
  heading: number;
  ownedPropertyIds: string[];
  activeMission: ActiveMissionState | null;
  onExpand: () => void;
}

const MAP_EXTENT = 500;
const toPct = (v: number) => ((v + MAP_EXTENT) / (MAP_EXTENT * 2)) * 100;

export function ShahdolMinimap({
  x,
  z,
  heading,
  ownedPropertyIds,
  activeMission,
  onExpand,
}: MinimapProps) {
  return (
    <button
      onClick={onExpand}
      title="Open Shahdol Map (M)"
      className="relative w-36 h-36 sm:w-40 sm:h-40 rounded-xl overflow-hidden border border-white/15 bg-[#0f1722]/90 shadow-lg cursor-pointer hover:border-[#3b82f6]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3b82f6]"
    >
      <svg viewBox="-500 -500 1000 1000" className="w-full h-full">
        {/* Terrain base */}
        <rect x="-500" y="-500" width="1000" height="1000" fill="#18221b" />
        {/* Son River NW */}
        <line x1="-540" y1="-210" x2="-240" y2="-510" stroke="#1e5f88" strokeWidth="70" />
        {/* Mohan Ram Talab */}
        <rect x="-231" y="137" width="132" height="96" rx="6" fill="#1d6896" />
        {/* Banganga Mela Ground */}
        <circle cx="155" cy="145" r="56" fill="#2c333c" />
        {/* Railway line */}
        <line x1="-289" y1="-480" x2="-289" y2="480" stroke="#52525b" strokeWidth="10" strokeDasharray="16 10" />
        {/* NH-43 Ring Bypass */}
        <rect x="-430" y="-430" width="860" height="860" fill="none" stroke="#64748b" strokeWidth="26" />
        <rect x="-430" y="-430" width="860" height="860" fill="none" stroke="#eab308" strokeWidth="3" strokeDasharray="24 20" />
        {/* Main City Roads */}
        <line x1="0" y1="-430" x2="0" y2="430" stroke="#475569" strokeWidth="20" />
        <line x1="-430" y1="0" x2="430" y2="0" stroke="#475569" strokeWidth="20" />
        <line x1="-260" y1="-72" x2="0" y2="-72" stroke="#475569" strokeWidth="15" />
        <line x1="0" y1="-200" x2="290" y2="-200" stroke="#475569" strokeWidth="15" />
        <line x1="225" y1="0" x2="225" y2="335" stroke="#475569" strokeWidth="15" />
        <line x1="0" y1="325" x2="255" y2="325" stroke="#475569" strokeWidth="15" />
        {/* Jay Stambh Roundabout */}
        <circle cx="0" cy="0" r="26" fill="#475569" />
        <circle cx="0" cy="0" r="10" fill="#e5c17d" />
        {/* Landmarks dots */}
        <circle cx="270" cy="330" r="14" fill="#ea580c" />
        <circle cx="-255" cy="-72" r="12" fill="#eab308" />
        <circle cx="275" cy="-200" r="12" fill="#94a3b8" />
        {/* Shahdol Central Jail */}
        <rect x="-195" y="308" width="60" height="52" rx="4" fill="#991b1b" stroke="#fef08a" strokeWidth="4" />
        {/* Properties */}
        {SHAHDOL_PROPERTIES.map((p) => (
          <rect
            key={p.id}
            x={p.x - 14}
            y={p.z - 14}
            width="28"
            height="28"
            rx="4"
            fill={ownedPropertyIds.includes(p.id) ? '#1c69d4' : '#f59e0b'}
            stroke="#0f172a"
            strokeWidth="4"
          />
        ))}
        {/* Mission target checkpoint */}
        {activeMission && (
          <circle
            cx={activeMission.nextX}
            cy={activeMission.nextZ}
            r="26"
            fill="rgba(34,197,94,0.35)"
            stroke="#4ade80"
            strokeWidth="8"
          />
        )}
        {/* Player Arrow */}
        <g transform={`translate(${x}, ${z}) rotate(${(-heading * 180) / Math.PI})`}>
          <polygon points="0,-32 22,22 0,10 -22,22" fill="#38bdf8" stroke="#0b1220" strokeWidth="5" />
        </g>
      </svg>
      <div className="absolute bottom-1 left-0 right-0 text-center text-[10px] font-medium tracking-wide text-slate-200/90 bg-black/55 py-0.5">
        Shahdol MP · Map
      </div>
    </button>
  );
}

interface FullMapProps {
  x: number;
  z: number;
  heading: number;
  ownedPropertyIds: string[];
  completedMissionIds: string[];
  activeMission: ActiveMissionState | null;
  onTeleport: (x: number, z: number, heading?: number) => void;
  onStartMission: (missionId: string) => void;
}

export function ShahdolFullMap({
  x,
  z,
  heading,
  ownedPropertyIds,
  completedMissionIds,
  activeMission,
  onTeleport,
  onStartMission,
}: FullMapProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
      {/* Interactive SVG Map */}
      <div className="lg:col-span-8 relative rounded-xl overflow-hidden border border-white/10 bg-[#121a16] min-h-[380px]">
        <svg viewBox="-500 -500 1000 1000" className="w-full h-full">
          <rect x="-500" y="-500" width="1000" height="1000" fill="#18221b" />
          {/* Subtle coordinate grid */}
          {[-250, 0, 250].map((v) => (
            <g key={v} opacity="0.14">
              <line x1={v} y1="-500" x2={v} y2="500" stroke="#94a3b8" strokeWidth="2" />
              <line x1="-500" y1={v} x2="500" y2={v} stroke="#94a3b8" strokeWidth="2" />
            </g>
          ))}
          {/* Son River */}
          <line x1="-560" y1="-190" x2="-220" y2="-530" stroke="#1b5c85" strokeWidth="76" />
          <text x="-370" y="-330" fill="#bae6fd" fontSize="24" fontWeight="600" transform="rotate(-45 -370 -330)">Son River</text>
          {/* Mohan Ram Talab */}
          <rect x="-231" y="137" width="132" height="96" rx="8" fill="#1d6896" />
          <text x="-165" y="190" textAnchor="middle" fill="#e0f2fe" fontSize="18" fontWeight="600">Mohan Ram Talab</text>
          {/* Shahdol Central Jail */}
          <rect x="-197" y="308" width="64" height="54" rx="6" fill="#7f1d1d" stroke="#facc15" strokeWidth="3" />
          <text x="-165" y="340" textAnchor="middle" fill="#fef08a" fontSize="15" fontWeight="700">Central Jail</text>
          {/* Banganga Ground */}
          <circle cx="155" cy="145" r="56" fill="#2d343d" stroke="#facc15" strokeWidth="3" strokeDasharray="10 8" />
          <text x="155" y="150" textAnchor="middle" fill="#fef08a" fontSize="17" fontWeight="600">Banganga</text>
          {/* Railway tracks */}
          <line x1="-289" y1="-480" x2="-289" y2="480" stroke="#71717a" strokeWidth="8" strokeDasharray="18 12" />
          {/* NH-43 Bypass Ring */}
          <rect x="-430" y="-430" width="860" height="860" fill="none" stroke="#475569" strokeWidth="24" />
          <rect x="-430" y="-430" width="860" height="860" fill="none" stroke="#eab308" strokeWidth="3" strokeDasharray="24 18" />
          <text x="0" y="-452" textAnchor="middle" fill="#fde68a" fontSize="20" fontWeight="700">NH-43 Rewa Bypass</text>
          <text x="0" y="470" textAnchor="middle" fill="#fde68a" fontSize="20" fontWeight="700">NH-43 South Bypass · Burhar</text>
          {/* Main Town Avenues */}
          <line x1="0" y1="-430" x2="0" y2="430" stroke="#475569" strokeWidth="18" />
          <line x1="-430" y1="0" x2="430" y2="0" stroke="#475569" strokeWidth="18" />
          <line x1="-260" y1="-72" x2="0" y2="-72" stroke="#475569" strokeWidth="13" />
          <line x1="0" y1="-200" x2="290" y2="-200" stroke="#475569" strokeWidth="13" />
          <line x1="225" y1="0" x2="225" y2="335" stroke="#475569" strokeWidth="13" />
          <line x1="0" y1="325" x2="255" y2="325" stroke="#475569" strokeWidth="13" />
          {/* Jay Stambh Roundabout */}
          <circle cx="0" cy="0" r="24" fill="#475569" />
          <circle cx="0" cy="0" r="10" fill="#eab308" />

          {/* Mission Start Beacons */}
          {SHAHDOL_MISSIONS.map((m) => (
            <g key={m.id} className="cursor-pointer" onClick={() => onStartMission(m.id)}>
              <circle cx={m.startX} cy={m.startZ} r="16" fill={m.type === 'sprint' ? '#2563eb' : m.type === 'speed_trap' ? '#dc2626' : '#9333ea'} opacity="0.9" stroke="#f8fafc" strokeWidth="3" />
            </g>
          ))}

          {/* Active Checkpoint */}
          {activeMission && (
            <circle cx={activeMission.nextX} cy={activeMission.nextZ} r="28" fill="rgba(34,197,94,0.3)" stroke="#4ade80" strokeWidth="6" />
          )}

          {/* Player Marker */}
          <g transform={`translate(${x}, ${z}) rotate(${(-heading * 180) / Math.PI})`}>
            <polygon points="0,-30 20,20 0,10 -20,20" fill="#38bdf8" stroke="#090d16" strokeWidth="5" />
          </g>
        </svg>

        {/* Overlay Clickable Landmark & Property Pins */}
        {SHAHDOL_PROPERTIES.map((p) => {
          const owned = ownedPropertyIds.includes(p.id);
          return (
            <button
              key={p.id}
              onClick={() => onTeleport(p.spawnX, p.spawnZ, p.spawnAngle)}
              style={{ left: `${toPct(p.x)}%`, top: `${toPct(p.z)}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap border transition-transform hover:scale-105 cursor-pointer ${
                owned
                  ? 'bg-[#1c69d4] border-white/60 text-white'
                  : 'bg-[#f59e0b] border-slate-900 text-slate-950'
              }`}
              title={`Fast Travel to ${p.name}`}
            >
              {owned ? 'BMW' : 'Buy'} · {p.district.split(' · ')[0]}
            </button>
          );
        })}

        {SHAHDOL_LANDMARKS.filter((l) => ['jay_stambh', 'virateshwar', 'railway_station', 'university', 'collectorate'].includes(l.id)).map((l) => (
          <button
            key={l.id}
            onClick={() => onTeleport(l.x + 28, l.z + 28, 0)}
            style={{ left: `${toPct(l.x)}%`, top: `${toPct(l.z)}%` }}
            className="absolute -translate-x-1/2 translate-y-2 px-1.5 py-0.5 rounded bg-slate-950/85 border border-white/15 text-[10px] text-slate-200 whitespace-nowrap hover:bg-slate-800 cursor-pointer"
          >
            {l.shortName}
          </button>
        ))}

        {/* Legend bar */}
        <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-4 px-3 py-1.5 rounded-lg bg-slate-950/90 border border-white/10 text-[11px] text-slate-300">
          <span>Blue · Owned Showroom</span>
          <span>Amber · For Sale</span>
          <span>Arrow · Your BMW</span>
          <span>Click any pin to fast travel</span>
        </div>
      </div>

      {/* Right Column: Fast Travel & Shahdol Events */}
      <div className="lg:col-span-4 flex flex-col gap-4 overflow-y-auto empire-scroll pr-1">
        <div>
          <h3 className="text-xs font-semibold text-slate-400 tracking-wide mb-2.5 flex items-center gap-1.5">
            <Flag className="w-3.5 h-3.5" /> Shahdol Events & Missions
          </h3>
          <div className="space-y-2">
            {SHAHDOL_MISSIONS.map((m) => {
              const done = completedMissionIds.includes(m.id);
              const isCurrent = activeMission?.mission.id === m.id;
              return (
                <div
                  key={m.id}
                  className="p-3 rounded-lg bg-slate-900/90 border border-white/10 flex flex-col gap-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-white">{m.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {m.type === 'sprint' ? 'Checkpoint Sprint' : m.type === 'speed_trap' ? 'Top Speed Trap' : 'Drift Challenge'}
                        {' · '}
                        <span className="text-emerald-400 font-mono tabular-nums">{formatINR(m.reward)}</span>
                        {done && <span className="text-sky-400"> · Completed</span>}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 leading-snug">{m.description}</p>
                  <button
                    onClick={() => onStartMission(m.id)}
                    className={`mt-1 w-full py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                        : 'bg-[#1c69d4] hover:bg-[#1859b5] text-white'
                    }`}
                  >
                    {isCurrent ? 'Active Event' : 'Start Event'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-slate-400 tracking-wide mb-2.5 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" /> Quick Travel Landmarks
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {SHAHDOL_LANDMARKS.map((l) => (
              <button
                key={l.id}
                onClick={() => onTeleport(l.x + (l.type === 'lake' ? 80 : 28), l.z + 24, 0)}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-left text-xs text-slate-200 cursor-pointer truncate"
              >
                <Navigation className="w-3 h-3 text-sky-400 shrink-0" />
                <span className="truncate">{l.shortName}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
