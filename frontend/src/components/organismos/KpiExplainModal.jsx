import React from 'react';
import { ArrowRight, Calculator, HelpCircle, Sparkles } from 'lucide-react';
import Modal from '../moleculas/Modal';
import Button from '../atomos/Button';

/**
 * Modal explicativo de KPIs inspirado en los paneles de transparencia analítica:
 * explica en lenguaje claro qué mide el número, cómo se calcula y qué acción tomar.
 */
export function KpiExplainModal({ item, onClose, onNavigate }) {
  if (!item) return null;

  return (
    <Modal
      isOpen={Boolean(item)}
      onClose={onClose}
      title={item.title}
      subtitle={item.subtitle}
      maxWidth="max-w-xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cerrar
          </Button>
          {item.targetTab && (
            <Button
              variant="primary"
              size="sm"
              icon={ArrowRight}
              onClick={() => {
                onClose();
                onNavigate?.(item.targetTab);
              }}
            >
              {item.actionLabel || 'Ir al módulo'}
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {/* Cifra destacada */}
        <div className="rounded-2xl bg-[#910048] p-4 sm:p-5 text-white flex items-center justify-between gap-4 border-b-4 border-[#EAAA00]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE68A]">
              Valor actual en EcoRAEE Cloud
            </p>
            <p className="text-3xl font-black mt-1 leading-none">
              {item.value}
              {item.unit && <span className="ml-1.5 text-sm font-bold text-[#EAAA00]">{item.unit}</span>}
            </p>
          </div>
          {item.tag && (
            <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-white/15 border border-white/25 text-white shrink-0">
              {item.tag}
            </span>
          )}
        </div>

        {/* ¿Qué mide? */}
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#001d4a]">
            <HelpCircle className="w-4 h-4 text-[#910048]" />
            <span>¿Qué mide este indicador?</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.what}</p>
        </div>

        {/* ¿Cómo se calcula? */}
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#001d4a]">
            <Calculator className="w-4 h-4 text-[#001d4a]" />
            <span>¿Cómo se calcula?</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 font-mono leading-relaxed">{item.formula}</p>
        </div>

        {/* ¿Por qué importa? */}
        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3.5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-900">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>¿Por qué importa para la decisión?</span>
          </div>
          <p className="text-xs sm:text-sm text-emerald-900/85 leading-relaxed">{item.why}</p>
        </div>
      </div>
    </Modal>
  );
}

export default KpiExplainModal;
