'use client';

import React from 'react';
import { Place } from '@/lib/types';
import { MUMBAI_MINI_TRAILS, MiniTrail } from '@/lib/trails';
import { X, Compass, Clock, Train, Coins, ArrowRight } from 'lucide-react';

interface MiniTrailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  allPlaces: Place[];
  onSelectPlace: (place: Place) => void;
}

const MOOD_BADGE: Record<MiniTrail['mood'], { label: string; color: string }> = {
  date: { label: '💘 DATE TRAIL', color: 'bg-rose-100 text-rose-900 border-rose-300' },
  solo: { label: '🧘 SOLO PEACE', color: 'bg-teal-100 text-teal-900 border-teal-300' },
  friends: { label: '🍻 FRIENDS', color: 'bg-amber-100 text-amber-900 border-amber-300' },
  sunset: { label: '🌅 SUNSET', color: 'bg-orange-100 text-orange-900 border-orange-300' },
};

export default function MiniTrailsModal({
  isOpen,
  onClose,
  allPlaces,
  onSelectPlace,
}: MiniTrailsModalProps) {
  if (!isOpen) return null;

  const placeMap = new Map(allPlaces.map((p) => [p.id, p]));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-sumi/60 backdrop-blur-sm animate-in fade-in duration-150 font-sans">
      <div className="relative w-full max-w-2xl bg-wabi rounded-t-3xl sm:rounded-3xl border-t-2 sm:border-2 border-sumi shadow-riso max-h-[88dvh] flex flex-col overflow-hidden pb-safe">
        {/* Header */}
        <div className="bg-sumi text-wabi px-4 py-3.5 sm:px-5 sm:py-4 border-b-2 border-sumi flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-400 text-sumi flex items-center justify-center border border-white/20">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-mono font-bold text-amber-300 uppercase tracking-wider block">
                CURATED 2-HOUR SPOT CHAINS
              </span>
              <h2 className="font-display font-normal text-xl sm:text-2xl text-white">
                Mumbai Mini Trails
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Close trails"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Trails List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 space-y-3.5">
          {MUMBAI_MINI_TRAILS.map((trail) => {
            const moodMeta = MOOD_BADGE[trail.mood];
            return (
              <div
                key={trail.id}
                className="bg-white rounded-2xl border-2 border-sumi shadow-riso-sm p-3.5 sm:p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-mono font-black border mb-1 ${moodMeta.color}`}>
                      {moodMeta.label}
                    </span>
                    <h3 className="font-sans font-bold text-base sm:text-lg text-sumi leading-snug">
                      {trail.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">{trail.tagline}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-700 bg-wabi-100/80 px-2.5 py-1.5 rounded-xl border border-sumi/15">
                  <span className="flex items-center gap-1 font-bold">
                    <Clock className="w-3 h-3 text-vermilion" />
                    {trail.duration}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-bold">
                    <Coins className="w-3 h-3 text-amber-600" />
                    {trail.budgetEstimate}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-bold text-rose-800">
                    <Train className="w-3 h-3" />
                    {trail.startStation}
                  </span>
                </div>

                {/* Stops */}
                <div className="space-y-2">
                  {trail.stops.map((stop, idx) => {
                    const placeObj = placeMap.get(stop.placeId);
                    return (
                      <button
                        key={stop.placeId}
                        type="button"
                        disabled={!placeObj}
                        onClick={() => {
                          if (placeObj) {
                            onSelectPlace(placeObj);
                            onClose();
                          }
                        }}
                        className="w-full text-left flex items-center justify-between gap-3 p-2.5 rounded-xl border border-sumi/20 bg-wabi/60 hover:bg-amber-50 hover:border-sumi transition-all active:scale-[0.99] disabled:opacity-50"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-sumi text-wabi font-mono font-black text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-mono font-black text-vermilion">
                                {stop.timeSlot}
                              </span>
                              <span className="font-bold text-xs sm:text-sm text-sumi truncate">
                                {placeObj?.name || stop.placeId}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 line-clamp-1 mt-0.5">
                              {stop.note}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
