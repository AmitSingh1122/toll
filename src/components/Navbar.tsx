import React from 'react';
import { Compass, ArrowUpRight, Printer, Fuel, Search, Wrench, HelpCircle } from 'lucide-react';

interface NavbarProps {
  onOpenDirectory: () => void;
  onOpenRules: () => void;
  onOpenFuelSettings: () => void;
  onOpenPrint: () => void;
  onOpenMechanics?: () => void;
  onOpenContact?: () => void;
  fuelPrice?: number;
  autoUpdateDailyRates?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenDirectory,
  onOpenRules,
  onOpenFuelSettings,
  onOpenPrint,
  onOpenMechanics,
  onOpenContact,
  fuelPrice,
}) => {
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header className="fixed top-3 inset-x-0 z-40 px-3 sm:px-6 pointer-events-none">
      <div className="max-w-6xl mx-auto pointer-events-auto">
        <div className="rounded-full bg-white/90 backdrop-blur-md border border-slate-200/80 shadow-[0_12px_35px_-10px_rgba(15,23,42,0.14)] px-3.5 sm:px-6 h-14 sm:h-15 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
          >
            <span className="w-8 h-8 rounded-full bg-[#FF9F1C] text-white flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(255,159,28,0.6)] group-hover:scale-105 transition-transform">
              <Compass className="w-4 h-4" />
            </span>
            <span className="font-extrabold text-base sm:text-lg tracking-tight text-[#171C28]">
              TollCalc<span className="text-[#FF9F1C]">.</span>
            </span>
          </a>

          {/* Zone 2: Clean Single-Line Text Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollToSection('planner-workspace')}
              className="hover:text-[#171C28] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Calculator
            </button>
            <button
              type="button"
              onClick={onOpenDirectory}
              className="hover:text-[#171C28] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Toll Plazas
            </button>
            {onOpenMechanics && (
              <button
                type="button"
                onClick={onOpenMechanics}
                className="hover:text-[#171C28] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Mechanics
              </button>
            )}
            <button
              type="button"
              onClick={onOpenFuelSettings}
              className="hover:text-[#171C28] transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
            >
              Fuel Rates{fuelPrice !== undefined ? ` (₹${fuelPrice})` : ''}
            </button>
            <button
              type="button"
              onClick={onOpenRules}
              className="hover:text-[#171C28] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              FASTag Rules
            </button>
          </nav>

          {/* Zone 3: Mobile quick icons + Primary Action CTA */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Compact mobile quick tools */}
            <button
              type="button"
              onClick={onOpenDirectory}
              className="md:hidden p-2 rounded-full text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              title="Nearby Tolls"
              aria-label="Nearby Tolls"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenFuelSettings}
              className="md:hidden p-2 rounded-full text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              title="Fuel Rates"
              aria-label="Fuel Rates"
            >
              <Fuel className="w-4 h-4" />
            </button>
            {onOpenMechanics && (
              <button
                type="button"
                onClick={onOpenMechanics}
                className="md:hidden p-2 rounded-full text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                title="Mechanics"
                aria-label="Mechanics"
              >
                <Wrench className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenRules}
              className="md:hidden p-2 rounded-full text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              title="FASTag Rules"
              aria-label="FASTag Rules"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenPrint}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-[#171C28] px-2 py-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
              title="Print Trip Toll Receipt"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Receipt</span>
            </button>

            {onOpenContact && (
              <button
                type="button"
                onClick={onOpenContact}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FF9F1C] hover:bg-[#F59E0B] text-white text-xs sm:text-sm font-bold shadow-[0_8px_20px_-4px_rgba(255,159,28,0.55)] transition cursor-pointer whitespace-nowrap shrink-0"
                title="संपर्क करें या सुझाव दें"
              >
                <span>Contact</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
