import React, { useEffect, useMemo, useState } from 'react';
import TikTokStepProgress from './TikTokStepProgress.jsx';
import TikTokOrderSummaryCard from './TikTokOrderSummaryCard.jsx';
import TikTokItemNavigator from './TikTokItemNavigator.jsx';
import TikTokMatchSidePanel from './TikTokMatchSidePanel.jsx';
import TikTokOrderReviewPane from './TikTokOrderReviewPane.jsx';
import TikTokConfirmActionBar from './TikTokConfirmActionBar.jsx';
import { buildTodoList } from './TikTokTodoGuide.jsx';
import { mapError } from '../../../lib/error-map.js';
import { persistTiktokConfirmMapping } from '../../../lib/tiktok-inventory-sync.js';
import {
  orderHasStockIssue,
  orderNeedsResolutionAck,
  defaultSubstitutionMeta,
} from './helpers.js';
import { TTC_COPY } from './copy.js';
import { useCan } from '../../../lib/perm-context.js';

export default function TikTokOrderConfirmPane({
  order,
  picks,
  setPicks,
  substitutionMeta,
  setSubstitutionMeta,
  matchConfirmed,
  setMatchConfirmed,
  net,
  setNet,
  deferNet,
  setDeferNet,
  saving,
  allMatched,
  netOk,
  onConfirm,
  catalog,
  catalogLoading,
  catalogError,
  onRetryCatalog,
  toast,
}) {
  const [activeItemId, setActiveItemId] = useState(null);
  const [viewMode, setViewMode] = useState('match');
  const canSaveMatch = useCan('pos.tiktok_confirm');
  const [matchConfirmBusy, setMatchConfirmBusy] = useState(null);

  const items = order?.items || [];
  const orderCtx = useMemo(() => ({ items, picks }), [items, picks]);

  useEffect(() => {
    if (!order?.id) return;
    const first = buildTodoList(items, picks, catalog, { items, picks }, substitutionMeta, matchConfirmed)[0];
    setActiveItemId(first?.id ?? items[0]?.id ?? null);
    setViewMode('match');
  }, [order?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!order) return null;

  const activeItem = items.find(it => it.id === activeItemId) ?? null;
  const activePick = activeItem ? picks[activeItem.id] : null;
  const activeMatched = Boolean(activePick?.id);
  const stockBlocked = orderHasStockIssue(items, picks, catalog);
  const resolutionBlocked = orderNeedsResolutionAck(items, picks, substitutionMeta, matchConfirmed);
  const todo = buildTodoList(items, picks, catalog, orderCtx, substitutionMeta, matchConfirmed);

  const handlePick = (itemId, p) => {
    setPicks(prev => ({
      ...prev,
      [itemId]: {
        id: p.id,
        name: p.name,
        model_code: p.model_code,
        current_stock: p.current_stock,
      },
    }));
    setMatchConfirmed(prev => {
      const n = { ...prev };
      delete n[itemId];
      return n;
    });
    setSubstitutionMeta(prev => ({
      ...prev,
      [itemId]: defaultSubstitutionMeta(),
    }));
    const next = items.find(it => it.id !== itemId && !picks[it.id]?.id);
    if (next) {
      setActiveItemId(next.id);
      setViewMode('match');
      return;
    }
    setActiveItemId(itemId);
    const nextPicks = {
      ...picks,
      [itemId]: { id: p.id, name: p.name, model_code: p.model_code },
    };
    const nextMeta = { ...substitutionMeta, [itemId]: defaultSubstitutionMeta() };
    if (!orderNeedsResolutionAck(items, nextPicks, nextMeta, matchConfirmed)) {
      setViewMode('review');
    } else {
      setViewMode('match');
    }
  };

  const handleClear = (itemId) => {
    setPicks(prev => {
      const n = { ...prev };
      delete n[itemId];
      return n;
    });
    setSubstitutionMeta(prev => {
      const n = { ...prev };
      delete n[itemId];
      return n;
    });
    setMatchConfirmed(prev => {
      const n = { ...prev };
      delete n[itemId];
      return n;
    });
    setActiveItemId(itemId);
    setViewMode('match');
  };

  const handleSubstitutionChange = (itemId, patch) => {
    setSubstitutionMeta(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], ...patch },
    }));
    if (patch.substitute === true) {
      setMatchConfirmed(prev => {
        const n = { ...prev };
        delete n[itemId];
        return n;
      });
    }
  };

  const handleConfirmMatch = async (itemId) => {
    if (!canSaveMatch) { toast?.('ไม่มีสิทธิ์จับคู่ / ยืนยันออเดอร์ TikTok', 'error'); return; }
    const item = items.find(it => it.id === itemId);
    const pick = picks[itemId];
    if (!item || !pick?.id || matchConfirmBusy === itemId) return;
    setMatchConfirmBusy(itemId);
    try {
      await persistTiktokConfirmMapping(item, pick);
      setMatchConfirmed(prev => ({ ...prev, [itemId]: true }));
      const nextTodo = todo.find(t => t.id !== itemId);
      if (nextTodo) setActiveItemId(nextTodo.id);
      setSubstitutionMeta(prev => ({
        ...prev,
        [itemId]: defaultSubstitutionMeta(),
      }));
      toast?.(TTC_COPY.toastMatchSaved, 'success');
    } catch (e) {
      toast?.(TTC_COPY.toastMatchFailed + ': ' + mapError(e), 'error');
    } finally {
      setMatchConfirmBusy(null);
    }
  };

  const goToReview = () => {
    if (resolutionBlocked) return;
    setViewMode('review');
  };

  const backToMatch = (itemId) => {
    setViewMode('match');
    if (itemId) setActiveItemId(itemId);
    else if (!activeItemId && items[0]) setActiveItemId(items[0].id);
  };

  // Desktop (lg+): two columns, each scrolls on its own — order + item list
  // on the left, the selected item (or review) + guide + confirm on the
  // right. Mobile: one column that scrolls, action bar sticks to the bottom.
  return (
    <div className="ttc-cf flex flex-col h-full min-h-0 bg-surface-cream-strong">
      <TikTokStepProgress
        allMatched={allMatched}
        viewMode={viewMode}
        netOk={netOk}
        stockBlocked={stockBlocked}
        resolutionBlocked={resolutionBlocked}
      />

      <div className="ttc-confirm-grid flex-1 min-h-0 overflow-y-auto lg:overflow-hidden">
        <aside className="ttc-confirm-grid__left min-w-0 px-4 pt-2.5 pb-3 space-y-2.5 lg:min-h-0 lg:overflow-y-auto">
          <TikTokOrderSummaryCard order={order}/>
          <TikTokItemNavigator
            items={items}
            activeItemId={viewMode === 'match' ? activeItemId : null}
            picks={picks}
            orderCtx={orderCtx}
            catalog={catalog}
            substitutionMeta={substitutionMeta}
            matchConfirmed={matchConfirmed}
            disabled={saving}
            onSelect={(id) => backToMatch(id)}
            onClear={handleClear}
          />
        </aside>

        <section className="ttc-confirm-grid__right min-w-0 flex flex-col lg:min-h-0">
          <div className="px-3 pt-2.5 pb-2 lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
            {items.length ? (
              viewMode === 'review' ? (
                <TikTokOrderReviewPane
                  items={items}
                  picks={picks}
                  orderCtx={orderCtx}
                  catalog={catalog}
                  substitutionMeta={substitutionMeta}
                  matchConfirmed={matchConfirmed}
                  disabled={saving}
                  onSubstitutionChange={handleSubstitutionChange}
                  onChangeProduct={backToMatch}
                  onBackToMatch={() => backToMatch(null)}
                />
              ) : (
                <div className="ttc-match-side-panel-wrap" style={activeMatched ? undefined : { height: '100%', minHeight: 440 }}>
                  <TikTokMatchSidePanel
                    item={activeItem}
                    matched={activeMatched}
                    pick={activePick}
                    orderCtx={orderCtx}
                    disabled={saving}
                    catalog={catalog}
                    catalogLoading={catalogLoading}
                    catalogError={catalogError}
                    onRetryCatalog={onRetryCatalog}
                    onPick={(p) => activeItem && handlePick(activeItem.id, p)}
                    onClear={handleClear}
                    onGoToReview={goToReview}
                    allMatched={allMatched}
                    matchConfirmed={matchConfirmed}
                    substitutionMeta={substitutionMeta}
                    onConfirmMatch={handleConfirmMatch}
                    onSubstitutionChange={handleSubstitutionChange}
                    matchConfirmBusy={matchConfirmBusy === activeItem?.id}
                    resolutionBlocked={resolutionBlocked}
                  />
                </div>
              )
            ) : (
              <div className="glass-soft !bg-surface-strong/75 ring-1 ring-hairline shadow-sm rounded-lg p-6 text-sm text-muted text-center">
                ไม่มีรายการสินค้า
              </div>
            )}
          </div>

          <TikTokConfirmActionBar
            net={net}
            setNet={setNet}
            deferNet={deferNet}
            setDeferNet={setDeferNet}
            saving={saving}
            allMatched={allMatched}
            viewMode={viewMode}
            netOk={netOk}
            stockBlocked={stockBlocked}
            resolutionBlocked={resolutionBlocked}
            todo={todo}
            onJump={backToMatch}
            onGoReview={goToReview}
            onConfirm={onConfirm}
          />
        </section>
      </div>
    </div>
  );
}
