import React from 'react';
import Icon from '../../ui/Icon.jsx';
import { TTC_COPY } from './copy.js';

const STEPS = [
  { id: 1, label: 'เช็คของ', icon: 'box' },
  { id: 2, label: 'ตรวจ', icon: 'eye' },
  { id: 3, label: 'ใส่เงิน', icon: 'coin' },
  { id: 4, label: 'ยืนยัน', icon: 'send' },
];

const PATHS = {
  box: 'M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z',
  coin: 'M12 21a9 9 0 100-18 9 9 0 000 18zm3-12h-4.5a1.5 1.5 0 000 3h3a1.5 1.5 0 010 3H9m3-7.5V18',
  send: 'M5 12l5 5L20 7',
};

function StepIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]}/>
    </svg>
  );
}

function resolveStep({ allMatched, viewMode, resolutionBlocked, stockBlocked, netOk }) {
  if (!allMatched || viewMode === 'match' || resolutionBlocked) return 1;
  if (stockBlocked) return 2;
  if (!netOk) return 3;
  return 4;
}

function resolveHint(step, { stockBlocked, resolutionBlocked }) {
  switch (step) {
    case 1:
      if (resolutionBlocked) return TTC_COPY.stepResolutionHint;
      return TTC_COPY.stepPickHint;
    case 2:
      if (stockBlocked) return TTC_COPY.stepStockHint;
      return TTC_COPY.stepReviewHint;
    case 3:
      return TTC_COPY.stepNetHint;
    default:
      return TTC_COPY.stepReadyHint;
  }
}

export default function TikTokStepProgress({
  allMatched,
  viewMode,
  netOk,
  stockBlocked,
  resolutionBlocked,
}) {
  const current = resolveStep({
    allMatched,
    viewMode,
    resolutionBlocked,
    stockBlocked,
    netOk,
  });
  const hint = resolveHint(current, { stockBlocked, resolutionBlocked });

  return (
    <div className="ttc-step-bar shrink-0 px-4 py-2 border-b hairline flex items-center gap-3">
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 overflow-x-auto">
        {STEPS.map((s, i) => {
          const done = s.id < current;
          const active = s.id === current;
          return (
            <React.Fragment key={s.id}>
              {i > 0 && (
                <div className={'h-0.5 w-3 sm:w-6 rounded-full shrink-0 ' + (done ? 'bg-[#0a7a43]/50' : 'bg-hairline')}/>
              )}
              <div className={'flex items-center gap-1 shrink-0 ' + (active ? '' : done ? 'opacity-95' : 'opacity-45')}>
                <span className={
                  'flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-bold shrink-0 ' +
                  (done ? 'bg-[#0a7a43] text-white' : active ? 'bg-[#f42f68] text-white ring-2 ring-[#f42f68]/25' : 'bg-surface-soft border hairline text-muted')
                }>
                  {done ? <Icon name="check" size={14}/> : <StepIcon name={s.icon}/>}
                </span>
                <span className={'text-xs font-medium hidden sm:inline ' + (active ? 'text-ink font-semibold' : done ? 'text-[#0a7a43]' : 'text-muted')}>
                  {s.label}
                </span>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      <div className="h-4 w-px bg-hairline shrink-0 hidden sm:block"/>
      <p className="text-sm font-semibold text-ink leading-snug truncate min-w-0">{hint}</p>
    </div>
  );
}
