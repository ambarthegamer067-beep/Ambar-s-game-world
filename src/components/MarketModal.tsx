import { ShoppingBag, X } from 'lucide-react';
import { SHAHDOL_MARKET_ITEMS, MarketItem } from '../game/marketItems';
import { formatINR } from '../game/bmwCatalog';

interface MarketModalProps {
  cash: number;
  bailPasses: number;
  boughtCounts: Record<string, number>;
  onBuy: (item: MarketItem) => void;
  onClose: () => void;
}

export function MarketModal({ cash, bailPasses, boughtCounts, onBuy, onClose }: MarketModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-6">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-[#0d1420] border border-amber-500/35 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#141c2b]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2
                className="text-lg sm:text-xl font-bold text-white leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Shahdol Main Bazaar
              </h2>
              <p className="text-xs text-amber-200/80">
                New Market · Indira Chowk · “Bhaiya sabji, chai, mithai le lo!”
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-sm font-bold text-emerald-400 font-mono tabular-nums">
                {formatINR(cash)}
              </div>
              {bailPasses > 0 && (
                <div className="text-[10px] text-amber-300 font-semibold">
                  Bail Pass ×{bailPasses}
                </div>
              )}
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Close Market"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Items Grid */}
        <div className="p-4 sm:p-5 overflow-y-auto empire-scroll grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {SHAHDOL_MARKET_ITEMS.map((item) => {
            const affordable = cash >= item.price;
            const qty = boughtCounts[item.id] || 0;
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-[#131d2d] border border-white/10 hover:border-amber-400/40 transition-colors flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl leading-none" role="img" aria-hidden="true">
                        {item.icon}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-white leading-snug">{item.name}</div>
                        <div className="text-[11px] text-slate-400">{item.stall}</div>
                      </div>
                    </div>
                    {qty > 0 && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                        ×{qty}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">{item.description}</p>
                  <div className="mt-1.5 text-[11px] italic text-amber-200/85">
                    “{item.vendorLine}”
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
                  <div>
                    <div className="text-xs font-bold text-emerald-400 font-mono tabular-nums">
                      {formatINR(item.price)}
                    </div>
                    <div className="text-[10px] text-sky-300 font-medium">{item.effectLabel}</div>
                  </div>
                  <button
                    onClick={() => onBuy(item)}
                    disabled={!affordable}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      affordable
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {affordable ? 'Kharido' : 'Low ₹'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
