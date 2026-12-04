import React from 'react';
import { ArrowLeftRight, AlertTriangle, X } from 'lucide-react';
import { Batter, LineupSlotRole } from '../types/game';
import {
  ALL_LINEUP_ROLES,
  canBatterPlaySlot,
  formatNaturalPosition,
  planSlotReassignment,
  resolveLineupSlotRole,
} from '../utils/positions';

interface PositionSwapModalProps {
  lineup: Batter[];
  batterIndex: number;
  onSelectRole: (targetRole: LineupSlotRole) => void;
  onClose: () => void;
}

const ROLE_LABEL: Record<LineupSlotRole, string> = {
  C: 'C（捕手）',
  IF: 'IF（內野手）',
  OF: 'OF（外野手）',
  DH: 'DH（指定打擊）',
};

const ROLE_BADGE: Record<LineupSlotRole, string> = {
  C: 'bg-purple-500/25 text-purple-200 border-purple-400/50',
  IF: 'bg-amber-500/25 text-amber-200 border-amber-400/50',
  OF: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
  DH: 'bg-rose-500/25 text-rose-200 border-rose-400/50',
};

export const PositionSwapModal: React.FC<PositionSwapModalProps> = ({
  lineup,
  batterIndex,
  onSelectRole,
  onClose,
}) => {
  const batter = lineup[batterIndex];
  if (!batter) return null;

  const currentRole = resolveLineupSlotRole(batter);
  const naturalPos = formatNaturalPosition(batter);
  const eligibleRoles = ALL_LINEUP_ROLES.filter((r) => canBatterPlaySlot(batter.position, r));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="dg-panel max-w-md w-full p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-black text-base text-cyan-300 flex items-center gap-1.5">
              <ArrowLeftRight className="w-4 h-4" />
              調整守備位置 — 第 {batterIndex + 1} 棒【{batter.name}】
            </h3>
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              原生守位：
              <strong className={batter.convertedToUt ? 'text-cyan-300' : 'text-white'}>
                {naturalPos}
              </strong>
              {' • '}目前站位：<strong className="text-amber-300">{currentRole}</strong>
            </p>
            <p className="text-[11px] text-slate-300 mt-1">{batter.passiveDesc}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="dg-btn p-1.5 bg-white/10 text-slate-300 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          {eligibleRoles.length <= 1 ? (
            <div className="p-3 rounded bg-black/30 border border-white/10 text-xs text-[var(--text-muted)]">
              【{batter.name}】為專職 <strong>{naturalPos}</strong> 打者，僅可擔任{' '}
              <strong>{currentRole}</strong> 格位。
            </div>
          ) : (
            eligibleRoles.map((role) => {
              const isCurrent = role === currentRole;
              const plan = isCurrent ? null : planSlotReassignment(lineup, batterIndex, role);
              const disabled = isCurrent || !plan;
              const touchesSensitive = Boolean(plan?.changes.some((c) => c.isSlotSensitive));

              return (
                <button
                  key={role}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onSelectRole(role);
                    onClose();
                  }}
                  className={`dg-btn w-full p-3 text-left flex flex-col gap-1.5 text-xs ${
                    isCurrent
                      ? 'bg-amber-500/15 border-amber-400/60 opacity-90 cursor-default'
                      : plan
                      ? 'bg-cyan-950/50 border-cyan-400/55 hover:bg-cyan-900/60'
                      : 'bg-black/30 border-white/10 opacity-45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] font-black ${ROLE_BADGE[role]}`}
                      >
                        {role}
                      </span>
                      <span className="font-bold text-white">
                        {isCurrent ? `維持 ${ROLE_LABEL[role]}` : `改守 ${ROLE_LABEL[role]}`}
                      </span>
                    </div>
                    {isCurrent ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 font-bold">
                        目前站位
                      </span>
                    ) : plan ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                        可切換
                      </span>
                    ) : (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                        無法切換
                      </span>
                    )}
                  </div>

                  {!isCurrent && plan && plan.changes.length > 0 && (
                    <div className="text-[11px] text-cyan-200/90 leading-relaxed">
                      連動調度：
                      {plan.changes.map((c, idx) => (
                        <span key={c.batterId}>
                          {idx > 0 ? '、' : ''}
                          【{c.batterName}】{c.fromRole} → <strong>{c.toRole}</strong>
                        </span>
                      ))}
                    </div>
                  )}

                  {!isCurrent && touchesSensitive && (
                    <div className="text-[10px] text-amber-300 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      此調度會同時變動隊中另一位工具人的站位被動
                    </div>
                  )}

                  {!isCurrent && !plan && (
                    <div className="text-[11px] text-rose-300/90">
                      陣中目前無其他隊友可接手原守位 {currentRole}（須維持 1C + 4IF + 3OF + 1DH）
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="dg-btn w-full py-2 text-xs bg-[var(--bg-panel-alt)]"
        >
          關閉
        </button>
      </div>
    </div>
  );
};
