import React, { useState, useEffect } from 'react';
import { Users, Eye, TrendingUp, Sparkles, Activity } from 'lucide-react';
import { getVisitorStats, VisitorStats } from '../utils/visitorService';

interface VisitorCounterProps {
  variant?: 'compact' | 'badge' | 'full';
  className?: string;
}

export const VisitorCounter: React.FC<VisitorCounterProps> = ({
  variant = 'full',
  className = '',
}) => {
  const [stats, setStats] = useState<VisitorStats>(() => getVisitorStats());

  useEffect(() => {
    // Initial fetch
    setStats(getVisitorStats());

    // Small periodic simulation of active visitors fluctuation
    const interval = setInterval(() => {
      setStats((prev) => {
        const delta = Math.floor(Math.random() * 5) - 2;
        const newActive = Math.max(35, Math.min(120, prev.activeOnline + delta));
        return {
          ...prev,
          activeOnline: newActive,
        };
      });
    }, 12000);

    return () => clearInterval(interval);
  }, []);

  // Compact variant for Navbar or Mobile Header
  if (variant === 'compact') {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/90 border border-slate-700/80 text-[11px] text-slate-300 shadow-xs ${className}`}
        title="Live Active Users on Toll Calculator India"
      >
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
        </span>
        <span className="font-bold text-white font-mono">{stats.activeOnline}</span>
        <span className="text-slate-400 hidden xs:inline">Live</span>
      </div>
    );
  }

  // Badge variant
  if (variant === 'badge') {
    return (
      <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 text-white border border-slate-800 text-xs shadow-xs ${className}`}>
        <Users className="w-3.5 h-3.5 text-amber-400" />
        <span className="text-slate-400">Visitors:</span>
        <span className="font-mono font-bold text-amber-400">
          {stats.totalVisitors.toLocaleString('en-IN')}
        </span>
        <span className="text-slate-500">|</span>
        <span className="flex items-center gap-1 text-emerald-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          {stats.activeOnline} Online
        </span>
      </div>
    );
  }

  // Full variant (ideal for Footer / Dashboard)
  return (
    <div className={`bg-slate-950/80 backdrop-blur-sm border border-slate-800 rounded-2xl p-4 sm:p-5 text-white ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-md shadow-amber-500/20">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-slate-100">Live Highway Portal Activity</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                सक्रिय पोर्टल
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              भारत भर के ड्राइवरों और यात्रियों द्वारा उपयोग किया जा रहा रियल-टाइम टोल कैलकुलेटर
            </p>
          </div>
        </div>

        {/* Live Active Pulse */}
        <div className="flex items-center gap-2 self-start sm:self-auto bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </span>
          <span className="text-xs text-slate-300">
            अभी ऑनलाइन: <strong className="text-emerald-400 font-mono text-sm">{stats.activeOnline}</strong> चालक / उपयोगकर्ता
          </span>
        </div>
      </div>

      {/* Grid of 3 Odometer Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3">
        {/* Total Visitors */}
        <div className="bg-slate-900/90 rounded-xl p-3 border border-slate-800/80 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
              Total Visitors (कुल आगंतुक)
            </div>
            <div className="font-mono font-extrabold text-base sm:text-lg text-amber-400 tracking-tight">
              {stats.totalVisitors.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Today's Visitors */}
        <div className="bg-slate-900/90 rounded-xl p-3 border border-slate-800/80 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center shrink-0">
            <Eye className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
              Today's Visitors (आज के विज़िटर्स)
            </div>
            <div className="font-mono font-extrabold text-base sm:text-lg text-sky-400 tracking-tight">
              {stats.todayVisitors.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Trips Calculated */}
        <div className="bg-slate-900/90 rounded-xl p-3 border border-slate-800/80 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
              Toll Trips Calculated (सर्च किए गए रूट)
            </div>
            <div className="font-mono font-extrabold text-base sm:text-lg text-emerald-400 tracking-tight">
              {stats.tripsCalculated.toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
