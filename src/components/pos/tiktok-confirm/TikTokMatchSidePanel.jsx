import React from 'react';
import Icon from '../../ui/Icon.jsx';
import PosProductMatcher from './PosProductMatcher.jsx';
import SkuThumb from './SkuThumb.jsx';
import {
  extractTikTokSkuKey,
  fmtTHB,
  resolvePickStock,
  stockShortfall,
  isTikTokSkuMismatch,
  needsMatchConfirm,
  needsSubstitutionOption,
  lineNeedsResolutionAck,
  skuMatchStatusMessage,
  resolvePickSkuMatchTier,
} from './helpers.js';
import { TTC_COPY, displayTiktokSkuLabel } from './copy.js';

function MatchCallout() {
  return (
    <div className="ttc-match-callout shrink-0 flex items-start gap-2 px-3 py-2 rounded-xl text-xs leading-relaxed">
      <Icon name="info" size={14} className="shrink-0 mt-0.5 text-primary"/>
      <span>{TTC_COPY.matchCallout}</span>
    </div>
  );
}

function MatchedCompactCard({
  item,
  pick,
  stock,
  shortfall,
  matchConfirmed,
  substitutionMeta,
  onClear,
  onConfirmMatch,
  onSubstitutionChange,
  matchConfirmBusy,
  disabled,
}) {
  const tiktokSku = displayTiktokSkuLabel(extractTikTokSkuKey(item));
  const meta = substitutionMeta?.[item.id];
  const confirmed = matchConfirmed?.[item.id];
  const substitute = meta?.substitute === true;
  const mismatch = isTikTokSkuMismatch(item, pick, matchConfirmed);
  const showConfirm = needsMatchConfirm(item, pick, matchConfirmed) && !substitute;
  const showSubst = needsSubstitutionOption(item, pick, meta, matchConfirmed);
  const needsResolution = lineNeedsResolutionAck(item, pick, meta, matchConfirmed);
  const { tier } = resolvePickSkuMatchTier(item, pick);
  const suffixOk = tier === 'suffix' && !mismatch && !needsResolution;
  const resolved = confirmed || substitute;

  return (
    <div
      className={
        'ttc-matched-compact ttc-bento rounded-xl border p-3 flex flex-col min-w-0 ' +
        (shortfall
          ? 'border-[#b3261e]/35 bg-[#fdecea]/70'
          : needsResolution
            ? 'border-amber-400/40 bg-amber-50/60'
            : 'border-[#0a7a43]/25 bg-[#e6f7ed]/60')
      }
    >
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0 sm:flex-1">
          <SkuThumb url={item.sku_image_url} sizeClass="w-10 h-10" iconSize={18}/>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">{TTC_COPY.colTiktok}</div>
            <div className="font-mono text-sm font-medium truncate" title={tiktokSku}>{tiktokSku}</div>
          </div>
        </div>
        <Icon name="chevron-r" size={16} className="text-muted shrink-0 hidden sm:block rotate-90 sm:rotate-0 self-center"/>
        <div className="flex items-center gap-2 min-w-0 sm:flex-1">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">{TTC_COPY.colStore}</div>
            <div className="font-mono text-sm font-semibold text-[#0a5a32] truncate" title={pick?.name}>
              {pick?.name || '—'}
            </div>
            <div className="text-[11px] text-muted tabular-nums mt-0.5">
              {stock != null ? TTC_COPY.stock(stock) : TTC_COPY.stockUnknown}
            </div>
          </div>
          {!shortfall && resolved && (
            <Icon name="check" size={18} className="text-[#0a7a43] shrink-0"/>
          )}
          {needsResolution && !shortfall && !resolved && (
            <Icon name="alert" size={18} className="text-amber-700 shrink-0"/>
          )}
          {!shortfall && !needsResolution && !resolved && (
            <Icon name="check" size={18} className="text-[#0a7a43] shrink-0"/>
          )}
        </div>
      </div>
      {suffixOk && (
        <div className="text-xs text-[#0a5a32] mt-2 leading-relaxed flex items-start gap-1.5">
          <Icon name="check" size={14} className="shrink-0 mt-0.5"/>
          {TTC_COPY.suffixSameModel}
        </div>
      )}
      {(confirmed || substitute) && (
        <div className="ttc-choice-done mt-2">
          <Icon name="check" size={14}/>
          {confirmed ? TTC_COPY.matchConfirmedAutofill : TTC_COPY.substReadyReview}
          {substitute && !disabled && (
            <button type="button" className="ttc-choice-undo" onClick={() => onSubstitutionChange?.(item.id, { substitute: false, note: '' })}>
              <Icon name="x" size={12}/>
            </button>
          )}
        </div>
      )}
      {needsResolution && !disabled && (showConfirm || showSubst) && (
        <>
          <div className="ttc-choice-q">{TTC_COPY.resolveQuestion}</div>
          <div className="ttc-choice-grid">
            {showConfirm && onConfirmMatch && (
              <button
                type="button"
                className="ttc-choice ttc-choice--same"
                disabled={matchConfirmBusy}
                onClick={() => onConfirmMatch(item.id)}
              >
                {matchConfirmBusy ? <span className="spinner"/> : (
                  <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
                    <circle cx="24" cy="24" r="22" fill="#0a7a43"/>
                    <path d="M14 24.5l7 7 13-14" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
                <span className="ttc-choice__label">{TTC_COPY.confirmMatch}</span>
              </button>
            )}
            {showSubst && (
              <button
                type="button"
                className="ttc-choice ttc-choice--other"
                onClick={() => onSubstitutionChange?.(item.id, { substitute: true, note: meta?.note || '' })}
              >
                <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
                  <circle cx="24" cy="24" r="22" fill="#d97706"/>
                  <path d="M14 19h18l-5-5M34 29H16l5 5" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                <span className="ttc-choice__label">{TTC_COPY.substLong}</span>
                <span className="ttc-choice__sub">{TTC_COPY.substLongHint}</span>
              </button>
            )}
          </div>
        </>
      )}
      {substitute && !disabled && (
        <input
          type="text"
          className="input !text-xs w-full min-w-0 mt-1.5"
          placeholder="หมายเหตุ (ถ้ามี)"
          value={meta?.note || ''}
          onChange={e => onSubstitutionChange?.(item.id, { substitute: true, note: e.target.value })}
        />
      )}
      {shortfall && (
        <div className="text-xs text-[#b3261e] mt-2 leading-relaxed">
          {TTC_COPY.stockShortfall(shortfall.stock, shortfall.need)}
        </div>
      )}
      {onClear && !disabled && (
        <button
          type="button"
          className="btn-secondary !py-1.5 !px-3 !text-xs mt-2.5 w-full max-w-full"
          onClick={() => onClear(item.id)}
        >
          <Icon name="refresh" size={13}/> {TTC_COPY.changeProduct}
        </button>
      )}
    </div>
  );
}

export default function TikTokMatchSidePanel({
  item,
  matched,
  pick,
  orderCtx,
  disabled,
  catalog,
  catalogLoading,
  catalogError,
  onRetryCatalog,
  onPick,
  onClear,
  onGoToReview,
  allMatched,
  matchConfirmed,
  substitutionMeta,
  onConfirmMatch,
  onSubstitutionChange,
  matchConfirmBusy,
  resolutionBlocked,
}) {
  if (!item) {
    return (
      <div className="flex items-center justify-center h-full p-6 text-sm text-muted text-center">
        เลือกรายการทางซ้าย
      </div>
    );
  }

  const skuName = item.sku_name || item.product_name || '—';
  const skuKey = displayTiktokSkuLabel(extractTikTokSkuKey(item));
  const shortfall = matched ? stockShortfall(item, pick, catalog, orderCtx) : null;
  const stock = matched ? resolvePickStock(pick, catalog) : null;
  const canReview = allMatched && !resolutionBlocked;

  if (matched) {
    return (
      <div className="ttc-match-side-panel ttc-focus-pane flex flex-col p-3 gap-2">
        <div className={'ttc-focus-item-head shrink-0' + (shortfall ? '' : ' ttc-focus-item-head--matched')}>
          <SkuThumb url={item.sku_image_url} sizeClass="w-10 h-10" iconSize={18}/>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium leading-snug line-clamp-2">{skuName}</div>
            <div className="text-[11px] text-muted tabular-nums mt-0.5">
              {skuKey && <span className="font-mono">{skuKey} · </span>}
              ×{item.quantity} · {fmtTHB(item.unit_price)}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <MatchedCompactCard
            item={item}
            pick={pick}
            stock={stock}
            shortfall={shortfall}
            matchConfirmed={matchConfirmed}
            substitutionMeta={substitutionMeta}
            onClear={onClear}
            onConfirmMatch={onConfirmMatch}
            onSubstitutionChange={onSubstitutionChange}
            matchConfirmBusy={matchConfirmBusy}
            disabled={disabled}
          />
          {canReview && onGoToReview && !disabled && (
            <button
              type="button"
              className="btn-primary !py-2.5 !text-sm w-full shrink-0"
              onClick={onGoToReview}
            >
              ถัดไป → ตรวจสอบ
              <Icon name="chevron-r" size={16} className="ml-1 inline"/>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="ttc-match-side-panel ttc-focus-pane flex flex-col h-full min-h-0 p-3 gap-2">
      <MatchCallout/>
      <div className="ttc-focus-item-head shrink-0">
        <SkuThumb url={item.sku_image_url} sizeClass="w-12 h-12" iconSize={20}/>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold leading-snug line-clamp-2 break-words">{skuName}</div>
          <div className="text-[11px] text-muted tabular-nums mt-0.5">
            {skuKey && <span className="font-mono text-ink/70">{skuKey} · </span>}
            ×{item.quantity} · {fmtTHB(item.unit_price)}
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        <PosProductMatcher
          item={item}
          catalog={catalog}
          catalogLoading={catalogLoading}
          catalogError={catalogError}
          onRetryCatalog={onRetryCatalog}
          onPick={onPick}
          disabled={disabled}
          layout="focus"
          recommendLimit={10}
        />
      </div>
    </div>
  );
}
