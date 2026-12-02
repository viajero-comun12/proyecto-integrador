import React from 'react';
import Card from '../atomos/Card';

export function StatCard({
  title,
  value,
  subtext,
  icon: Icon,
  color = 'emerald',
  className = ''
}) {
  const colorMap = {
    emerald: {
      bg: 'bg-emerald-50 text-emerald-600',
      border: 'border-emerald-100'
    },
    blue: {
      bg: 'bg-blue-50 text-blue-600',
      border: 'border-blue-100'
    },
    amber: {
      bg: 'bg-amber-50 text-amber-600',
      border: 'border-amber-100'
    },
    rose: {
      bg: 'bg-rose-50 text-rose-600',
      border: 'border-rose-100'
    },
    purple: {
      bg: 'bg-purple-50 text-purple-600',
      border: 'border-purple-100'
    },
    maroon: {
      bg: 'bg-[#fdf2f6] text-[#910048]',
      border: 'border-[#910048]/20'
    },
    navy: {
      bg: 'bg-[#eff6ff] text-[#002d72]',
      border: 'border-[#002d72]/20'
    },
    gold: {
      bg: 'bg-[#fffbeb] text-[#996f00]',
      border: 'border-[#EAAA00]/40'
    },
    slate: {
      bg: 'bg-slate-100 text-slate-700',
      border: 'border-slate-200'
    }
  };

  const scheme = colorMap[color] || colorMap.emerald;

  return (
    <Card className={`overflow-hidden relative ${className}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">{title}</p>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">{value}</div>
          {subtext && <p className="text-xs text-slate-500 mt-1">{subtext}</p>}
        </div>
        {Icon && (
          <div className={`p-3 rounded-xl ${scheme.bg} flex items-center justify-center`}>
            <Icon className="w-6 h-6" />
          </div>
        )}
      </div>
    </Card>
  );
}

export default StatCard;

