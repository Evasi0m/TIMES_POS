// Vite ES-module entry. Shims the three globals the legacy CDN script
// relied on (React, ReactDOM, supabase) so the existing app code below runs
// unchanged after `npm run build`.
//
// Long-term plan: split this single file into src/components/, src/views/,
// src/lib/ — see Phase 4 of the code-review plan. Today the goal is just
// "Vite builds + tests run" without rewriting the whole app at once.
import React from 'react';
import * as ReactDOM from 'react-dom/client';
import { createPortal } from 'react-dom';
import { createClient } from '@supabase/supabase-js';
import { registerSW } from 'virtual:pwa-register';
import {
  drainQueue, queueSale, onQueueChange,
  onDrainStateChange, getDrainState,
  listQueuedSales, deleteQueuedSale,
} from './lib/offline-queue.js';
import { onOnlineChange, isOnline } from './lib/online-status.js';
import { mapError } from './lib/error-map.js';
import { runSelfHeal, manualReset } from './lib/sw-self-heal.js';
import {
  setSwRegistration,
  startUpdatePolling,
  checkStaleAfterReset,
} from './lib/app-update.js';
import { refreshUpdateLogState } from './lib/update-log.js';
import AppUpdateGate from './components/ui/AppUpdateGate.jsx';
import UpdateLogButton from './components/ui/UpdateLogButton.jsx';
import UpdateLogModal from './components/ui/UpdateLogModal.jsx';
import { fetchAll, fetchAllFromTable } from './lib/sb-paginate.js';
import { sb } from './lib/supabase-client.js';
import {
  dateISOBangkok,
  startOfDayBangkok,
  endOfDayBangkok,
  hourBangkok,
  bangkokDateKey,
  isoFromTimestamptz,
  dateOfIsoBangkok,
  addDaysBangkok,
  monthStartBangkok,
  prevMonthRangeBangkok,
  fmtThaiDateShort,
  fmtThaiRange,
  fmtDate,
  fmtDateTime,
  fmtTimeBangkok,
} from './lib/date.js';
import { syncServerClock, todayISO, serverNowISO, serverNowDate } from './lib/server-clock.js';
import { saleLineSku, saleLineCartCaption, saleLineSearchText, saleLineIsSubstitution, saleLineSubstitutionCaption } from './lib/sale-line-display.js';
import { substitutionBadgeStyle } from './lib/substitution-badge-style.js';
import {
  BRAND_RULES, SERIES_RULES, SERIES_SUBS, MATERIAL_MAP, COLOR_MAP, PRICE_PRESETS,
  classifyBrand, classifySeries, parseCasioModel, enrichProduct,
  matchSubType, getEffectivePrice, filterProducts, sortProducts,
} from './lib/product-classify.js';
import { navForRole, canNavigate, landingView } from './lib/nav-config.js';
import { ROLE_META, effectivePermissions, can as canPerm } from './lib/permissions.js';
import { PermProvider, usePerms, useCan } from './lib/perm-context.js';
import {
  ECOMMERCE_DEFAULT_VIEW,
  ECOMMERCE_PLATFORMS,
  ECOMMERCE_VIEWS,
  ecommercePageMeta,
  ecommercePlatformActive,
  isEcommerceView,
  routableViews,
} from './lib/ecommerce-nav.js';
import EcommerceBrandIcon from './components/ecommerce/EcommerceBrandIcon.jsx';
import {
  EXPENSE_CATEGORIES, EXPENSE_CAT_MAP, staffComputed, realNetProfit,
} from './lib/expense-calc.js';
import {
  estimateNetReceivedPerUnit,
  mergePaylaterConfig,
  DEFAULT_PAYLATER_CONFIG,
} from './lib/money.js';
import { mergeCustomerPriceConfig } from './lib/customer-price.js';
import { bahtText } from './lib/baht-text.js';
import { fullBuyerValid } from './lib/tax-buyer.js';
import { ECOMMERCE_CHANNELS, excludePendingTikTok, isApiImportedOrder } from './lib/ecommerce-channels.js';
import { normalizePlatformOrderNo, findDuplicatePlatformOrder, matchesPlatformOrderNo } from './lib/platform-order.js';
import { findPendingTikTokOverlap, formatOverlapWarning } from './lib/tiktok-checkout-guard.js';
import {
  vatFromGross,
  inputVatFromGross,
  returnVatFromGross,
  computeVatAggregates,
  computeCompliance,
  salesCreditNoteLabel,
} from './lib/vat-report.js';
import { downloadStructuredCsv } from './lib/csv.js';
import {
  EXPORT_BRAND_OPTIONS,
  filterByExportScope,
  downloadProductStockCsv,
  stockExportFilename,
  exportScopeLabel,
} from './lib/product-stock-export.js';
import {
  verifyCurrentUserPassword,
  exporterDisplayName,
  PRODUCTS_EXPORT_PENDING_KEY,
} from './lib/export-auth.js';
import { logStockExport, fetchStockExportLogs } from './lib/stock-export-log.js';
import StockAdjustModal from './components/products/StockAdjustModal.jsx';
import BigSellerExportModal from './components/products/BigSellerExportModal.jsx';
import MergeProductsModal from './components/products/MergeProductsModal.jsx';
import { findSimilarToName } from './lib/product-duplicates.js';
import PosCartSwapSheet from './components/pos/PosCartSwapSheet.jsx';
import Pager from './components/ui/Pager.jsx';
import ReceiveLinesEditor from './components/movement/ReceiveLinesEditor.jsx';
import { pageCount } from './lib/pagination.js';
import BulkStockAdjustView from './components/products/BulkStockAdjustView.jsx';
import ProductCatalogCard from './components/products/ProductCatalogCard.jsx';
import ProductBrandPickerSheet from './components/products/ProductBrandPickerSheet.jsx';
import ProductFilterSheet from './components/products/ProductFilterSheet.jsx';
import StockHistoryPanel from './components/products/StockHistoryPanel.jsx';
import ProductTikTokMappingPanel from './components/products/ProductTikTokMappingPanel.jsx';
import { PRODUCT_EDITOR_UI, PRODUCT_COST_HISTORY_UI } from './lib/product-editor-ui.js';
import Icon from './components/ui/Icon.jsx';
import Modal from './components/ui/Modal.jsx';
import { useMountedToggle } from './lib/use-mounted-toggle.js';
import TikTokMatchPromptModal from './components/ecommerce/TikTokMatchPromptModal.jsx';
import TikTokReceiveMatchCard from './components/ecommerce/TikTokReceiveMatchCard.jsx';
import TikTokLinkedBadge from './components/ecommerce/TikTokLinkedBadge.jsx';
import TikTokMappingEditorHost from './components/ecommerce/TikTokMappingEditorHost.jsx';
import RolePermissionsEditor from './components/settings/RolePermissionsEditor.jsx';
import ProductThumb from './components/ui/ProductThumb.jsx';
import { useRealtimeInvalidate, createDebouncedInvalidate } from './lib/use-realtime-invalidate.js';
import { subscribeTable } from './lib/realtime-bus.js';
import { fetchReceiveCostTimeline } from './lib/receive-cost.js';
import {
  getProductListBundle,
  invalidateProductCatalogCache,
  patchProductStockInCache,
} from './lib/product-catalog-cache.js';
import { searchProducts, searchPosProducts, findPosBarcode, needsBrowseCatalog } from './lib/product-search.js';
import { applyNameSearch, rankByName, nameSearchFetchLimit } from './lib/name-search.js';
import { refreshOfflineCatalog, searchOfflineCatalog, deductOfflineStock } from './lib/offline-catalog.js';
import { loadPosDraft, savePosDraft, clearPosDraft, refreshCartLines } from './lib/pos-draft.js';
import {
  getSalesHistoryBundle,
  getCachedSalesHistoryBundle,
  patchOrderInCache,
  removeOrderFromCache,
  invalidateSalesHistoryCache,
} from './lib/sales-history-cache.js';
import {
  buildSalesHistoryExportRows,
  downloadSalesHistoryXlsx,
  SALES_HISTORY_EXPORT_COLUMNS,
  defaultSalesHistoryExportColumns,
  loadSalesHistoryExportColumns,
  saveSalesHistoryExportColumns,
  salesHistoryExportFilename,
} from './lib/sales-history-export.js';
import {
  SALE_ORDER_ITEM_DETAIL_SELECT,
  SALE_ORDER_ITEM_SUMMARY_SELECT,
} from './lib/sale-query-select.js';
import { useNumberTween } from './lib/use-number-tween.js';
import { useBarcodeScanner, getPreferredFacing, setPreferredFacing } from './lib/use-barcode-scanner.js';
import { playScanBeep, playScanError, vibrateScan, vibrateError } from './lib/barcode-feedback.js';
import KindTabs from './components/movement/KindTabs.jsx';
import SlidingSegment from './components/ui/SlidingSegment.jsx';
import CostPercentToggle from './components/movement/CostPercentToggle.jsx';
import MovementItemsPanel from './components/movement/MovementItemsPanel.jsx';
import { useRecentReceivesMap, findExistingCmgInvoices } from './lib/recent-receives.js';
import { mergeRpcLineItems } from './lib/ai-receive.js';
import SupplierForm from './components/movement/SupplierForm.jsx';
import SalePickerForReturn from './components/movement/SalePickerForReturn.jsx';
import VoidStockStatusBadge from './components/sales/VoidStockStatusBadge.jsx';
import OrderStatusBadge from './components/sales/OrderStatusBadge.jsx';
import PaymentMethodIcon from './components/sales/PaymentMethodIcon.jsx';
import ChannelBadge from './components/ui/mobile/ChannelBadge.jsx';
import MobileActionSheet from './components/ui/mobile/MobileActionSheet.jsx';
import BottomSheet from './components/ui/mobile/BottomSheet.jsx';
import MobilePageBand from './components/ui/mobile/MobilePageBand.jsx';
import MobileIconButton from './components/ui/mobile/MobileIconButton.jsx';
import { PAYMENT_METHOD_LABELS as PAYMENT_LABELS } from './lib/payment-method-label.js';
import { fetchVoidStockStatusMap } from './lib/sale-void-stock-status.js';
import {
  TIKTOK_CANCEL_RETURN_EVENT,
  TIKTOK_CANCEL_RETURN_PREFILL_KEY,
  isTikTokCancelledVoid,
  fetchTikTokCancelReturnMeta,
  recommendedGoodsReturned,
  normalizeReturnLookupSale,
} from './lib/tiktok-cancel-return.js';
import InsightsView from './views/InsightsView.jsx';
import CustomerPriceView from './views/CustomerPriceView.jsx';
import AISettings from './components/settings/AISettings.jsx';
import TelegramSettings from './components/settings/TelegramSettings.jsx';
import CustomerPriceSettings from './components/settings/CustomerPriceSettings.jsx';
import InvoiceRequestView from './views/InvoiceRequestView.jsx';
import ECommerceView from './views/ECommerceView.jsx';
import FullTaxInvoiceA4 from './components/invoice/FullTaxInvoiceA4.jsx';
import BulkReceiveView from './components/ai/BulkReceiveView.jsx';
import OAuthConsentView from './views/OAuthConsentView.jsx';
import { readAuthorizationId } from './lib/oauth-consent.js';
import PendingNetBell from './components/pos/PendingNetBell.jsx';
import DeferNetButton from './components/pos/DeferNetButton.jsx';
import TikTokPosBadges from './components/pos/TikTokPosBadges.jsx';
import { usePendingTikTokOrderCount } from './hooks/usePendingTikTokOrderCount.js';
import { useTikTokMirrorCatalog } from './hooks/useTikTokMirrorCatalog.js';
import { useTikTokProductMappings } from './hooks/useTikTokProductMappings.js';
import {
  buildSyncLine,
  fetchPosStocks,
  fetchTikTokMappings,
  formatMirrorToast,
  getTikTokConnectionStatus,
  isTikTokLineReady,
  mirrorStockAfterManualAdjust,
  mirrorStockToTikTok,
  persistTiktokMatchMapping,
  runReturnMirrorWithFeedback,
  runReturnVoidMirrorWithFeedback,
  runSaleMirrorWithFeedback,
  runSaleVoidMirrorWithFeedback,
  runVoidMirrorWithFeedback,
} from './lib/tiktok-inventory-sync.js';
import { logMirrorBackgroundError, mappingRowFromTiktokSku } from './lib/tiktok-mirror-helpers.js';
import AnimatedLogo from './components/ui/AnimatedLogo.jsx';
import './styles.css';
import './styles/app-update-gate.css';

// `supabase.createClient(...)` from the CDN UMD bundle becomes a one-method
// shim around the real ES-module export. Same shape, no other code changes.
const supabase = { createClient };

// Register the service worker (from src/sw.js, emitted by vite-plugin-pwa).
// One-click update: onRegisteredSW wires registration into app-update.js;
// version.json polling + reg.update() on focus keep clients current.
registerSW({
  immediate: true,
  onRegisterError(err) { console.warn('[sw] register failed', err); },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    setSwRegistration(registration);
    const bump = () => { try { registration.update(); } catch {} };
    window.addEventListener('focus', bump);
    setInterval(bump, 30 * 60 * 1000);
  },
});
startUpdatePolling(undefined, () => { refreshUpdateLogState().catch(() => {}); });
checkStaleAfterReset().catch(() => {});

// Self-heal: if the previously-installed SW is broken (e.g. the May 2026
// `bad-precaching-response` incident, where a hardcoded `/` precache entry
// 404'd on the GitHub Pages subpath and left every device with a stuck
// controller), this detects it 3s after boot and force-unregisters + reloads
// ONCE per hour. Without this, fixing the SW upstream doesn't help cashiers
// whose devices already cached the broken one.
runSelfHeal().catch((e) => console.warn('[sw-heal] failed', e));
// Expose for the manual "ล้าง cache" button in Settings (super_admin only).
window._manualReset = manualReset;

// Drain the offline-sale queue any time the browser comes back online.
// Errors are mapped to Thai via mapError() and surfaced to OfflineBanner
// through the offline-queue's drain-state pub/sub — so a queue that gets
// stuck on a server-side bug (signature mismatch, RLS denial, etc.) shows
// the error and a retry button instead of looping "กำลัง sync…" forever.
let _draining = false;
async function tryDrain() {
  if (_draining || !isOnline() || !window._sb) return;
  _draining = true;
  try {
    await syncServerClock(window._sb);
    await drainQueue(window._sb, mapError);
  } finally { _draining = false; }
}
onOnlineChange((on) => { if (on) tryDrain(); });
window.addEventListener('focus', tryDrain);

// Expose offline-queue helpers + Supabase client to the legacy script
// below. (The script accesses `sb` lexically; we also stash it on window
// so the SW-aware drainer can use it.)
window._tryDrain = tryDrain;
window._queueSale = queueSale;
window._isOnline = isOnline;
window._onQueueChange = onQueueChange;
window._onOnlineChange = onOnlineChange;
window._onDrainStateChange = onDrainStateChange;
window._getDrainState = getDrainState;
window._listQueuedSales = listQueuedSales;
window._deleteQueuedSale = deleteQueuedSale;

// === BEGIN legacy app body (extracted verbatim from legacy-index.html) =====
//   The block below is the contents of `src/app.legacy.jsx`, inlined so it
//   shares this module's lexical scope (and therefore the `supabase`,
//   `React`, `ReactDOM` shims declared above). To regenerate after editing
//   `app.legacy.jsx`, run:
//     scripts/build-main.sh        (or copy-paste manually)


// Supabase client + auth-storage adapter live in src/lib/supabase-client.js
// so non-main.jsx modules (InsightsView, Telegram settings) can import them.
// The "remember me" flag (pos.remember) still chooses localStorage vs
// sessionStorage for the auth session.
const REMEMBER_KEY = 'pos.remember';
// Hand the client to the SW-aware queue drainer (set up in the prelude above).
window._sb = sb;
// Drain on first load too in case the user opened a queued tab while online.
queueMicrotask(() => window._tryDrain?.());

const { useState, useEffect, useMemo, useCallback, useRef } = React;

// Round to satang precision (2 decimals) to avoid JS float drift on currency math.
// Use everywhere prices are added/multiplied/discounted before storing or comparing.
const roundMoney = (n) => Math.round(((Number(n) || 0) + Number.EPSILON) * 100) / 100;
// Currency formatter — historically prefixed with "฿" but the user
// requested a clean numeric display, so we render just the number
// (still with Thai locale grouping + 2-decimal cap).
const fmtTHB = (n) => roundMoney(n).toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
// Same as fmtTHB but without the ฿ prefix — used in tables where the column
// header already implies currency and we want a denser tabular look.
const fmtMoney = (n) => roundMoney(n).toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
// fmtDate / fmtDateTime / Bangkok date helpers → src/lib/date.js

// bahtText + fullBuyerValid → src/lib/baht-text.js, src/lib/tax-buyer.js

// True when the viewport is at or below Tailwind's `lg` breakpoint
// (1024px) — used to suppress page-entry auto-focus on phones/tablets
// so the iOS keyboard doesn't pop up uninvited when the user lands on
// a view. Desktop still gets auto-focus for fast keyboard workflows.
// `matchMedia` is preferred over `innerWidth` because it stays in sync
// with the browser's media-query evaluation (orientation, zoom, etc.).
const isMobileViewport = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(max-width: 1023px)').matches;
const CHANNELS = [
  { v: "store",    label: "หน้าร้าน" },
  { v: "tiktok",   label: "TikTok" },
  { v: "shopee",   label: "Shopee" },
  { v: "lazada",   label: "Lazada" },
  { v: "thaimart", label: "Thaimart" },
  { v: "facebook", label: "Facebook" },
];
const PAYMENTS = [
  { v: "transfer", label: "โอนเงิน" },
  { v: "card",     label: "บัตร" },
  { v: "paylater", label: "paylater" },
  { v: "cod",      label: "เก็บปลายทาง" },
];
// Channels where paylater is not a valid payment method (offline / social
// channels with no installment integration). Filtered out of the dropdown
// and auto-reset if the cashier switches to one of these channels while
// 'paylater' is already selected.
const PAYLATER_BLOCKED_CHANNELS = new Set(["store", "facebook", "thaimart"]);
// ECOMMERCE_CHANNELS — see lib/ecommerce-channels.js (POS manual checkout channels)
// Payments on e-commerce channels where the cashier is required to enter
// the platform-deducted "net received" total before checkout. Pay-later
// is included because the cashier can estimate it via the auto-fill
// button (paylater fee config) — making it required ensures P&L stays
// accurate instead of falling back to grand_total. COD remains optional
// since the actual remit happens only after the courier delivers.
const NET_RECEIVED_REQUIRED_PAYMENTS = new Set(['transfer', 'card', 'paylater']);
const requiresNetReceived = (channel, payment) =>
  ECOMMERCE_CHANNELS.has(channel) && NET_RECEIVED_REQUIRED_PAYMENTS.has(payment);
const UNITS = ["เรือน", "เส้น", "ก้อน", "ใบ"];
const RETURN_REASONS = ["ชำรุด", "ผิดรุ่น/ผิดสี", "ลูกค้าเปลี่ยนใจ", "ขายผิดราคา", "อื่นๆ"];
const VAT_RATE_DEFAULT = 7;

// Defensive guard for cost snapshots / catalog cost_price.
// By design, products.cost_price + sale_order_items.cost_price are
// stored as Gross (VAT-incl) — the same basis as receive_order_items.unit_price.
// A 2026-05-24 data-quality audit found ~141 products + ~177 sale snapshots
// stored as ex-VAT or double-VAT, causing apples-to-oranges profit math.
// Those rows were normalized in migrations `normalize_product_cost_to_gross_vat_incl`
// and `normalize_sale_item_cost_snapshots_to_gross`, and a trigger
// `tg_sync_product_cost_from_receive` keeps future inserts aligned. This
// JS helper is the *belt-and-braces* fallback used in profit calculations
// so any straggler still gets snapped back at render time:
//   - snap ≈ recv/1.07 (within ฿0.50) → return recv  (ex-VAT → Gross)
//   - snap ≈ recv*1.07 (within ฿0.50) → return recv  (double-VAT → Gross)
//   - otherwise → return snap unchanged
function normalizeCostToGross(snapCost, latestRecvPrice) {
  const c = Number(snapCost) || 0;
  const r = Number(latestRecvPrice) || 0;
  if (c <= 0 || r <= 0) return c;
  // Already matches the Gross receive — nothing to do.
  if (Math.abs(c - r) < 0.5) return c;
  if (Math.abs(c - r / 1.07) < 0.5) return r;
  if (Math.abs(c - r * 1.07) < 0.5) return r;
  return c;
}

// "ใหม่" badge window — products created in the last NEW_PRODUCT_DAYS days
// get a red "ใหม่" pill rendered next to their name on the catalog and
// POS search lists. Tunable in one place so the threshold stays
// consistent everywhere it's surfaced.
const NEW_PRODUCT_DAYS = 30;
const NEW_PRODUCT_WINDOW_MS = NEW_PRODUCT_DAYS * 24 * 60 * 60 * 1000;
const isNewProduct = (p) => {
  if (!p?.created_at) return false;
  const t = new Date(p.created_at).getTime();
  return Number.isFinite(t) && (Date.now() - t) < NEW_PRODUCT_WINDOW_MS;
};

// VAT-inclusive pricing (retail standard in Thailand): the displayed grand_total already includes VAT.
// Returns { vat, exVat } where roundMoney(vat) + roundMoney(exVat) == roundMoney(grand).
function vatBreakdown(grandTotal, vatRate = VAT_RATE_DEFAULT) {
  const r = (Number(vatRate) || 0) / 100;
  const g = roundMoney(grandTotal);
  if (r <= 0) return { vat: 0, exVat: g };
  const exVat = roundMoney(g / (1 + r));
  const vat = roundMoney(g - exVat);
  return { vat, exVat };
}

// All intermediate steps are rounded to 2 decimals so cascading discount + qty
// don't accumulate float drift (e.g. 0.1 + 0.2 != 0.3).
function applyDiscounts(unitPrice, qty, d1v, d1t, d2v, d2t) {
  let s1 = roundMoney(unitPrice);
  if (d1t === 'percent') s1 = roundMoney(s1 * (1 - (Number(d1v)||0) / 100));
  else if (d1t === 'baht') s1 = roundMoney(s1 - (Number(d1v)||0));
  let s2 = s1;
  if (d2t === 'percent') s2 = roundMoney(s2 * (1 - (Number(d2v)||0) / 100));
  else if (d2t === 'baht') s2 = roundMoney(s2 - (Number(d2v)||0));
  return roundMoney(Math.max(0, s2) * (Number(qty) || 0));
}
function applyOrderDiscount(subtotal, value, type) {
  if (type === 'percent') return Math.max(0, subtotal * (1 - (Number(value)||0)/100));
  if (type === 'baht') return Math.max(0, subtotal - (Number(value)||0));
  if (type === 'net') return Math.max(0, subtotal - (Number(value)||0));
  return subtotal;
}


/* =========================================================
   THEME — light / dark toggle
   - Persisted in localStorage (`ux.theme`).
   - Applied on script load (before React mounts) so the very first
     paint is already on the correct theme — no flash of wrong colours.
   - Sets `data-theme` on <html>; CSS tokens in styles.legacy.css
     (:root vs :root[data-theme="dark"]) flip every brand colour.
   - Also keeps <meta name="theme-color"> aligned so iOS Safari's
     address bar / PWA status bar matches the active theme.
========================================================= */
const THEME_KEY = 'ux.theme';
const THEME_COLOURS = { light: '#f8f4ec', dark: '#090807' };
const getTheme = () => {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'dark' ? 'dark' : 'light';   // default + invalid → light
  } catch { return 'light'; }
};
const applyTheme = (id) => {
  const t = id === 'dark' ? 'dark' : 'light';
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLOURS[t]);
};
// Boot — runs once, synchronously, before React renders.
applyTheme(getTheme());
function useTheme() {
  const [id, setId] = useState(getTheme);
  const setTheme = useCallback((next) => {
    const t = next === 'dark' ? 'dark' : 'light';
    try { localStorage.setItem(THEME_KEY, t); } catch {}
    applyTheme(t);
    setId(t);
  }, []);
  return [id, setTheme];
}

/* =========================================================
   FONT SIZE — UX-50+ accessibility setting
   - Persisted in localStorage so the choice survives reloads.
   - Applied on script load (before first render) so the very first paint
     is already at the user's preferred size — no flash of wrong size.
   - Sets inline font-size on <html>; rem-based Tailwind classes scale.
========================================================= */
const FONT_SIZE_KEY = 'ux.fontSize';
const FONT_SIZES = [
  { id: 'sm', label: 'ปกติ',    px: 16 },
  { id: 'lg', label: 'ใหญ่',    px: 18 },
  { id: 'xl', label: 'ใหญ่มาก', px: 20 },
];
const getFontSize = () => {
  try {
    const v = localStorage.getItem(FONT_SIZE_KEY);
    return FONT_SIZES.some(s => s.id === v) ? v : 'sm';
  } catch { return 'sm'; }
};
const applyFontSize = (id) => {
  const size = FONT_SIZES.find(s => s.id === id) || FONT_SIZES[0];
  if (typeof document !== 'undefined') {
    document.documentElement.style.fontSize = `${size.px}px`;
    document.documentElement.dataset.fontSize = size.id;
  }
};
// Apply immediately on script load — runs once before any component renders.
applyFontSize(getFontSize());
function useFontSize() {
  const [id, setId] = useState(getFontSize);
  const setSize = useCallback((newId) => {
    try { localStorage.setItem(FONT_SIZE_KEY, newId); } catch {}
    applyFontSize(newId);
    setId(newId);
  }, []);
  return [id, setSize];
}

/* =========================================================
   SIDEBAR START — desktop rail vs full-width preference
   - Persisted in localStorage (`ux.sidebarStart`).
   - `collapsed` (default): icon rail on load, hover to expand.
   - `expanded`: full width on load, manual collapse button on sidebar.
========================================================= */
const SIDEBAR_START_KEY = 'ux.sidebarStart';
const SIDEBAR_START_MODES = [
  { id: 'collapsed', label: 'ย่อเหลือไอคอน' },
  { id: 'expanded',  label: 'แสดงเต็ม' },
];
const getSidebarStart = () => {
  try {
    const v = localStorage.getItem(SIDEBAR_START_KEY);
    return SIDEBAR_START_MODES.some(m => m.id === v) ? v : 'collapsed';
  } catch { return 'collapsed'; }
};
const applySidebarStart = (id) => {
  const mode = SIDEBAR_START_MODES.some(m => m.id === id) ? id : 'collapsed';
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.sidebarStart = mode;
  }
};
applySidebarStart(getSidebarStart());
function useSidebarStart() {
  const [id, setId] = useState(getSidebarStart);
  const setMode = useCallback((next) => {
    const mode = SIDEBAR_START_MODES.some(m => m.id === next) ? next : 'collapsed';
    try { localStorage.setItem(SIDEBAR_START_KEY, mode); } catch {}
    applySidebarStart(mode);
    setId(mode);
  }, []);
  return [id, setMode];
}

// Compact 3-button picker. Pass `align="start|center"` to control wrap.
function FontSizePicker() {
  const [size, setSize] = useFontSize();
  return (
    <div className="rounded-lg bg-surface-soft p-1.5 border hairline">
      <div className="text-xs text-muted-soft uppercase tracking-wider px-1 pb-1 inline-flex items-center gap-1">
        <Icon name="edit" size={12}/> ขนาดตัวอักษร
      </div>
      <div className="flex gap-1">
        {FONT_SIZES.map(s => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSize(s.id)}
            className={"flex-1 px-2 py-2 rounded-md font-medium transition border " +
              (size === s.id
                ? "bg-primary text-on-primary border-primary shadow-sm"
                : "bg-surface-strong text-muted border-hairline hover:text-ink hover:bg-surface-strong/90")}
            aria-pressed={size === s.id}
            style={{ fontSize: s.px === 16 ? '12px' : s.px === 18 ? '14px' : '16px' }}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* =========================================================
   TOAST
========================================================= */
const ToastCtx = React.createContext({ push: ()=>{} });
// Phase 4.1: each toast carries a `closing` flag flipped ~200ms before unmount,
// so the .toast-out keyframe gets a chance to play before React removes the node.
// UX-50+: errors stay on screen ~2x longer than info/success so older users have
// enough time to read them before they disappear.
function ToastProvider({ children }) {
  const [list, setList] = useState([]);
  const push = useCallback((msg, type = 'info', opts = {}) => {
    const id = Date.now()+Math.random();
    setList(l => [...l, { id, msg, type, closing: false }]);
    const visibleMs = opts.durationMs ?? (type === 'error' ? 6500 : 3300);
    // Stage 1: mark closing → triggers .toast-out keyframe.
    setTimeout(() => setList(l => l.map(t => t.id === id ? { ...t, closing: true } : t)), visibleMs);
    // Stage 2: unmount once exit animation has played out.
    setTimeout(() => setList(l => l.filter(t => t.id !== id)), visibleMs + 350);
  }, []);
  // Stable value: consumers put `toast` in effect deps, and a fresh object on
  // every toast re-ran those effects (reloads, tab resets, retry loops).
  const value = useMemo(() => ({ push }), [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-[120] space-y-3 max-w-[calc(100vw-32px)] pointer-events-none">
        {list.map(t => (
          <div key={t.id} className={"lg-toast " +
              (t.closing ? "toast-out " : "toast-in ") +
              (t.type==='error'?'lg-toast-error':t.type==='success'?'lg-toast-success':'lg-toast-info')}>
            <Icon name={t.type==='error'?'alert':t.type==='success'?'check':'bell'} size={18} strokeWidth={2.2}/>
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
const useToast = () => React.useContext(ToastCtx);

/* =========================================================
   MODAL / SHEET
========================================================= */
/* Skeleton primitives.
 *   <Skeleton w="120px" h="14px" />   one shimmering block
 *   <SkeletonRows n={6} />            list-shaped placeholder
 * Less visually noisy than a centered spinner — the eye sees the layout
 * immediately and just waits for content to fill in. */
function Skeleton({ w = '100%', h = '14px', className = '', style }) {
  return <span className={"skeleton " + className} style={{ width: w, height: h, ...(style || {}) }} aria-hidden="true" />;
}
function SkeletonRows({ n = 5, label = 'กำลังโหลด' }) {
  return (
    <div className="p-4 space-y-3" role="status" aria-live="polite" aria-label={label}>
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="grid grid-cols-12 gap-3 items-center">
          <Skeleton w="100%" h="12px" className="col-span-4" />
          <Skeleton w="80%"  h="12px" className="col-span-3" />
          <Skeleton w="60%"  h="12px" className="col-span-2" />
          <Skeleton w="50%"  h="12px" className="col-span-2" />
          <Skeleton w="40%"  h="12px" className="col-span-1" />
        </div>
      ))}
    </div>
  );
}

/* Modal — extracted to src/components/ui/Modal.jsx */

/* =========================================================
   BARCODE SCANNER MODAL — camera-based fallback for mobile/tablet.
   Desktop still uses USB scanners; this is mobile-only UX.

   - mode='single'      → fires onScan once, then closes.
   - mode='continuous'  → keeps camera live, fires onScan per accepted code,
                          shows a hit log; user closes manually.
   The hook (`useBarcodeScanner`) drives the camera + decoder; this
   component only handles UI, animation, feedback, and torch/facing toggles.
========================================================= */
function BarcodeScannerModal({ open, onClose, onScan, mode = 'single', title }) {
  const { render, closing } = useMountedToggle(open, 220);
  const videoRef = useRef(null);
  const [facing, setFacing] = useState(getPreferredFacing());
  const [hits, setHits] = useState([]); // continuous mode log: [{code, at}]
  const [flashHit, setFlashHit] = useState(false);
  // Latch the latest onScan so the hook closure is stable.
  const onScanRef = useRef(onScan);
  useEffect(() => { onScanRef.current = onScan; }, [onScan]);
  // Persistent lock across modal open/close cycles. The component instance
  // itself never unmounts (only inner JSX via `render`), so refs survive.
  // Semantics:
  //   - On a successful scan we set lockedCode = that code. Subsequent
  //     detections of the SAME code are silently ignored — the camera is
  //     still aimed at the just-scanned item and we don't want to fire again
  //     when the user reopens the modal to scan a DIFFERENT product.
  //   - The lock auto-releases the moment we detect a DIFFERENT code (=
  //     user has moved the camera away to a new item) OR after 15 seconds
  //     have elapsed (safety net so the user is never stuck if they really
  //     do want to rescan the same barcode in a low-barcode environment).
  const lockedRef = useRef({ code: null, at: 0 });
  const LOCK_TIMEOUT_MS = 15000;

  const handleDetect = useCallback(async (code) => {
    const now = Date.now();
    const lock = lockedRef.current;
    // Same code while still locked — ignore silently. No beep, no callback,
    // so cart quantity never increments by accident.
    if (lock.code === code && now - lock.at < LOCK_TIMEOUT_MS) return;
    // Different code seen (or lock expired) — release before processing.
    if (lock.code !== null) lockedRef.current = { code: null, at: 0 };

    // Forward to consumer. Consumer returns true on confirmed hit (product
    // found + added) or false on miss/error so we don't lock unmatched codes.
    let success = true;
    try {
      const r = onScanRef.current?.(code);
      if (r && typeof r.then === 'function') {
        const awaited = await r;
        if (awaited === false) success = false;
      } else if (r === false) {
        success = false;
      }
    } catch { success = false; }
    if (!success) return; // miss feedback is the consumer's responsibility

    // Confirmed success: feedback + lock + close (single mode).
    playScanBeep();
    vibrateScan();
    setFlashHit(true);
    setTimeout(() => setFlashHit(false), 240);
    lockedRef.current = { code, at: Date.now() };
    if (mode === 'continuous') {
      setHits(h => [{ code, at: Date.now() }, ...h].slice(0, 4));
    } else {
      // single-shot: close after a short delay so the user sees the green flash.
      setTimeout(() => onClose?.(), 220);
    }
  }, [mode, onClose]);

  const { status, torchSupported, torchOn, toggleTorch } = useBarcodeScanner({
    videoRef,
    enabled: render,
    onDetect: handleDetect,
    facing,
  });

  const switchCamera = () => {
    const next = facing === 'environment' ? 'user' : 'environment';
    setFacing(next);
    setPreferredFacing(next);
  };

  if (!render) return null;
  return (
    <div
      className={"fixed inset-0 modal-overlay z-[110] flex items-end lg:items-center justify-center lg:p-6 " + (closing ? "overlay-out" : "overlay-in")}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || 'สแกนบาร์โค้ด'}
        className={"bg-black text-white rounded-t-2xl lg:rounded-2xl shadow-2xl w-full lg:max-w-md max-h-[92vh] flex flex-col overflow-hidden relative " + (closing ? "sheet-out" : "sheet-anim")}
        onClick={e => e.stopPropagation()}
      >
        {/* Camera viewport */}
        <div className="scanner-viewport">
          <video ref={videoRef} className="scanner-video" playsInline muted/>
          {/* Reticle overlay */}
          <div className={"scanner-reticle " + (flashHit ? "scanner-reticle--hit" : "")} aria-hidden="true">
            <div className="scanner-reticle-corner tl"/>
            <div className="scanner-reticle-corner tr"/>
            <div className="scanner-reticle-corner bl"/>
            <div className="scanner-reticle-corner br"/>
            <div className="scanner-reticle-line"/>
          </div>

          {/* Toolbar */}
          <div className="scanner-toolbar">
            <div className="font-display text-base">{title || 'สแกนบาร์โค้ด'}</div>
            <div className="flex items-center gap-1.5">
              {torchSupported && (
                <button type="button" onClick={toggleTorch}
                  className={"scanner-icon-btn " + (torchOn ? "scanner-icon-btn--active" : "")}
                  aria-label="เปิด/ปิดไฟฉาย">
                  <Icon name="flashlight" size={18}/>
                </button>
              )}
              <button type="button" onClick={switchCamera} className="scanner-icon-btn" aria-label="สลับกล้อง">
                <Icon name="flip-cam" size={18}/>
              </button>
              <button type="button" onClick={onClose} className="scanner-icon-btn" aria-label="ปิด">
                <Icon name="x" size={18}/>
              </button>
            </div>
          </div>

          {/* Status overlay (loading / denied / unsupported / error) */}
          {status !== 'running' && (
            <div className="scanner-status">
              {status === 'starting' && (<><span className="spinner"/> กำลังเปิดกล้อง…</>)}
              {status === 'denied' && (
                <div className="text-center px-6">
                  <div className="mb-2"><Icon name="camera" size={36}/></div>
                  <div className="font-display text-lg mb-1">ไม่ได้รับสิทธิ์ใช้กล้อง</div>
                  <div className="text-sm opacity-80">เปิด permission กล้องในตั้งค่าเบราว์เซอร์ แล้วลองอีกครั้ง</div>
                </div>
              )}
              {status === 'unsupported' && (
                <div className="text-center px-6">
                  <div className="mb-2"><Icon name="alert" size={32}/></div>
                  <div className="font-display text-lg mb-1">เบราว์เซอร์ไม่รองรับ</div>
                  <div className="text-sm opacity-80">ลองใช้ Chrome / Safari เวอร์ชันใหม่บนมือถือ</div>
                </div>
              )}
              {status === 'error' && (
                <div className="text-center px-6">
                  <div className="mb-2"><Icon name="alert" size={32}/></div>
                  <div className="font-display text-lg mb-1">เปิดกล้องไม่สำเร็จ</div>
                  <div className="text-sm opacity-80">ตรวจสอบกล้องบนเครื่องแล้วลองอีกครั้ง</div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Hint / hit log */}
        <div className="bg-black/60 px-4 py-3 text-xs flex items-center justify-between gap-3 flex-shrink-0">
          <span className="opacity-80">
            {mode === 'continuous'
              ? 'วางบาร์โค้ดในกรอบ — กล้องจะปิดอัตโนมัติเมื่อสแกนสำเร็จ'
              : 'วางบาร์โค้ดในกรอบเพื่อสแกน'}
          </span>
          {mode === 'continuous' && hits.length > 0 && (
            <span className="font-mono text-xs opacity-90 truncate max-w-[55%]" title={hits[0].code}>
              ✓ {hits[0].code}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   CONFIRM / PROMPT DIALOG (replaces window.confirm / window.prompt)
   - useConfirm() returns confirm({...}) → Promise<boolean>
   - usePrompt()  returns prompt({...})  → Promise<string|null>  (null = cancelled)
========================================================= */
const DialogCtx = React.createContext({ confirm: ()=>Promise.resolve(false), prompt: ()=>Promise.resolve(null) });
function DialogProvider({ children }) {
  const [state, setState] = useState(null); // { kind:'confirm'|'prompt', title, message, label, defaultValue, danger, multiline, resolve }
  const [value, setValue] = useState("");

  const confirm = useCallback((opts) => new Promise((resolve) => {
    setState({ kind:'confirm', danger:false, ...opts, resolve });
  }), []);
  const prompt = useCallback((opts) => new Promise((resolve) => {
    setValue(opts?.defaultValue ?? "");
    setState({ kind:'prompt', danger:false, ...opts, resolve });
  }), []);

  const close = (result) => {
    if (!state) return;
    state.resolve(result);
    setState(null);
    setValue("");
  };

  const okLabel = state?.okLabel || (state?.kind==='prompt' ? 'ตกลง' : 'ยืนยัน');
  const cancelLabel = state?.cancelLabel || 'ยกเลิก';

  return (
    <DialogCtx.Provider value={{ confirm, prompt }}>
      {children}
      <Modal
        open={!!state}
        onClose={() => close(state?.kind==='prompt' ? null : false)}
        title={state?.title || (state?.kind==='prompt' ? 'กรอกข้อมูล' : 'ยืนยัน')}
        footer={
          <>
            <button className="btn-secondary" onClick={() => close(state?.kind==='prompt' ? null : false)}>{cancelLabel}</button>
            <button
              className={state?.danger ? "btn-danger" : "btn-primary"}
              onClick={() => close(state?.kind==='prompt' ? value : true)}
              autoFocus
            >{okLabel}</button>
          </>
        }
      >
        {state?.message && <div className="text-sm text-body whitespace-pre-line mb-3">{state.message}</div>}
        {state?.kind === 'prompt' && (
          <>
            {state.label && <label className="text-xs uppercase tracking-wider text-muted">{state.label}</label>}
            {state.multiline
              ? <textarea className="input mt-1 w-full" rows={3} value={value} onChange={e=>setValue(e.target.value)} autoFocus
                  onKeyDown={e=>{ if (e.key==='Enter' && (e.ctrlKey||e.metaKey)) close(value); if (e.key==='Escape') close(null); }}/>
              : <input className="input mt-1 w-full" value={value} onChange={e=>setValue(e.target.value)} autoFocus
                  onKeyDown={e=>{ if (e.key==='Enter') close(value); if (e.key==='Escape') close(null); }}/>}
          </>
        )}
      </Modal>
    </DialogCtx.Provider>
  );
}
const useConfirm = () => React.useContext(DialogCtx).confirm;
const usePrompt  = () => React.useContext(DialogCtx).prompt;

/* =========================================================
   LOGIN
========================================================= */
const LAST_EMAIL_KEY = "pos.lastEmail";
/* =========================================================
   DATE PICKER (single date + range — replaces native date input)
========================================================= */
const TH_MONTHS       = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
const TH_MONTHS_SHORT = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
const TH_WEEKDAYS     = ["อา","จ","อ","พ","พฤ","ศ","ส"];

// Calendar cells → Bangkok YYYY-MM-DD; parsing → Bangkok midnight.
const isoOfDate = dateISOBangkok;
const dateOfIso = dateOfIsoBangkok;

function DatePicker({ value, onChange, mode = 'single', placeholder = 'เลือกวันที่', className = '' }) {
  const [open, setOpen] = useState(false);
  const { render: renderPanel, closing: panelClosing } = useMountedToggle(open, 200);
  const initIso = mode === 'single' ? value : (value?.from || todayISO());
  const initDate = dateOfIso(initIso) || new Date();
  const [viewMonth, setViewMonth] = useState(() => new Date(initDate.getFullYear(), initDate.getMonth(), 1));
  const [pendingStart, setPendingStart] = useState(null);
  const [hoverIso, setHoverIso] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // Whenever the picker opens, jump to the month of the current value
  useEffect(() => {
    if (!open) return;
    const iso = mode === 'single' ? value : value?.from;
    const d = dateOfIso(iso) || new Date();
    setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    setPendingStart(null);
    setHoverIso(null);
  }, [open]);

  const todayIso = todayISO();

  // 6×7 grid starting from the Sunday on/before the 1st
  const firstDay = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const gridStart = new Date(firstDay);
  gridStart.setDate(gridStart.getDate() - firstDay.getDay());
  const grid = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    grid.push(d);
  }

  const isInRange = (d) => {
    if (mode !== 'range') return false;
    let lo, hi;
    if (pendingStart) {
      const a = pendingStart, b = hoverIso || pendingStart;
      lo = a < b ? a : b; hi = a < b ? b : a;
    } else if (value?.from && value?.to) {
      lo = value.from; hi = value.to;
    } else return false;
    const dIso = isoOfDate(d);
    return dIso >= lo && dIso <= hi;
  };

  const isEdge = (d) => {
    const dIso = isoOfDate(d);
    if (mode === 'single') return dIso === value;
    if (pendingStart) return dIso === pendingStart;
    return dIso === value?.from || dIso === value?.to;
  };

  const handlePick = (d) => {
    const iso = isoOfDate(d);
    if (mode === 'single') {
      onChange(iso); setOpen(false);
    } else {
      if (!pendingStart) {
        setPendingStart(iso);
      } else {
        const lo = pendingStart < iso ? pendingStart : iso;
        const hi = pendingStart < iso ? iso : pendingStart;
        onChange({ from: lo, to: hi });
        setPendingStart(null); setHoverIso(null); setOpen(false);
      }
    }
  };

  const presets = [
    { label: "วันนี้",        get: () => ({ from: todayIso, to: todayIso }) },
    { label: "เมื่อวาน",      get: () => { const iso = addDaysBangkok(todayIso, -1); return { from: iso, to: iso }; } },
    { label: "7 วันล่าสุด",   get: () => ({ from: addDaysBangkok(todayIso, -6), to: todayIso }) },
    { label: "30 วันล่าสุด",  get: () => ({ from: addDaysBangkok(todayIso, -29), to: todayIso }) },
    { label: "เดือนนี้",      get: () => ({ from: monthStartBangkok(todayIso), to: todayIso }) },
    { label: "เดือนก่อน",     get: () => prevMonthRangeBangkok(todayIso) },
  ];

  const display = mode === 'single'
    ? (value ? fmtThaiDateShort(value) : placeholder)
    : (value?.from ? fmtThaiRange(value.from, value.to) : placeholder);

  return (
    <div className={"relative " + className} ref={ref}>
      <button type="button" onClick={()=>setOpen(o=>!o)} className="input flex items-center gap-2.5 text-left hover:bg-surface-strong/95 transition-colors">
        <Icon name="calendar" size={18} className="text-body flex-shrink-0" strokeWidth={2}/>
        <span className={(mode==='single'?value:value?.from) ? "text-ink truncate" : "text-muted-soft truncate"}>{display}</span>
        <Icon name="chevron-d" size={16} className={"ml-auto text-muted flex-shrink-0 transition-transform " + (open?"rotate-180":"")}/>
      </button>
      {renderPanel && (
        <div className={"absolute z-50 mt-2 left-0 w-[320px] max-w-[calc(100vw-32px)] glass-strong rounded-xl p-3 " + (panelClosing?"fade-out":"fade-in")} style={{boxShadow:'var(--shadow-high)'}}>
          {mode === 'range' && (
            <div className="flex flex-wrap gap-1.5 mb-3 pb-3 border-b hairline">
              {presets.map(p => (
                <button key={p.label} type="button"
                  className="text-xs px-3 py-1.5 rounded-full glass-soft hover:bg-surface-strong/80 hover-lift transition font-medium"
                  onClick={()=>{ onChange(p.get()); setPendingStart(null); setOpen(false); }}>
                  {p.label}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between mb-2">
            <button type="button" className="btn-ghost !p-2 !min-h-0" onClick={()=>setViewMonth(m=>new Date(m.getFullYear(), m.getMonth()-1, 1))} aria-label="เดือนก่อน">
              <Icon name="chevron-l" size={18}/>
            </button>
            <button type="button" className="font-display text-lg btn-ghost !min-h-0 !py-1" onClick={()=>{ const [y,m]=todayIso.split('-').map(Number); setViewMonth(new Date(y, m-1, 1)); }}>
              {TH_MONTHS[viewMonth.getMonth()]} {viewMonth.getFullYear()+543}
            </button>
            <button type="button" className="btn-ghost !p-2 !min-h-0" onClick={()=>setViewMonth(m=>new Date(m.getFullYear(), m.getMonth()+1, 1))} aria-label="เดือนถัดไป">
              <Icon name="chevron-r" size={18}/>
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 mb-1">
            {TH_WEEKDAYS.map((w,i) => (
              <div key={i} className={"text-center text-xs py-1 font-medium " + ((i===0||i===6)?"text-primary/70":"text-muted")}>{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5" onMouseLeave={()=>setHoverIso(null)}>
            {grid.map((d, i) => {
              const dIso = isoOfDate(d);
              const inMonth = d.getMonth() === viewMonth.getMonth();
              const isToday = dIso === todayIso;
              const inRange = isInRange(d);
              const edge = isEdge(d);
              const cls =
                "h-9 rounded-md text-sm transition-all relative tabular-nums " +
                (edge
                  ? "bg-primary text-white font-semibold shadow-md hover:brightness-110 "
                  : inRange
                  ? "bg-primary/15 text-ink hover:bg-primary/25 "
                  : inMonth
                  ? "text-ink hover:bg-surface-strong/70 hover:scale-105 "
                  : "text-muted-soft hover:bg-surface-strong/40 ") +
                (isToday && !edge ? "ring-2 ring-primary/40 " : "");
              return (
                <button key={i} type="button"
                  onClick={()=>handlePick(d)}
                  onMouseEnter={()=>setHoverIso(dIso)}
                  className={cls}>
                  {d.getDate()}
                </button>
              );
            })}
          </div>
          {mode === 'range' && pendingStart && (
            <div className="text-xs text-muted mt-3 pt-2 border-t hairline text-center">
              <Icon name="check" size={12} className="inline mr-1"/> เริ่ม {fmtThaiDateShort(pendingStart)} · กดวันที่สิ้นสุด
            </div>
          )}
          {mode === 'single' && (
            <div className="flex justify-end mt-2 pt-2 border-t hairline">
              <button type="button" className="text-xs btn-ghost !min-h-0" onClick={()=>{ onChange(todayIso); setOpen(false); }}>วันนี้</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   SHOP SETTINGS CONTEXT — single-row config for receipts
========================================================= */
const ShopCtx = React.createContext({ shop: null, refreshShop: ()=>{} });
const useShop = () => React.useContext(ShopCtx);

function ShopProvider({ children }) {
  const [shop, setShop] = useState(null);
  const refreshShop = useCallback(async () => {
    const { data } = await sb.from('shop_settings').select('*').eq('id', 1).single();
    setShop(data || { shop_name: 'TIMES' });
  }, []);
  useEffect(() => { refreshShop(); }, [refreshShop]);
  return <ShopCtx.Provider value={{ shop, refreshShop }}>{children}</ShopCtx.Provider>;
}

/* =========================================================
   APP FONT SELECTOR
   Applies a font across the entire UI EXCEPT the receipt
   (.receipt-100mm has its own hardcoded Sarabun rule which wins by
   higher specificity, so receipt output is always unaffected).
   Persisted in localStorage; applied via a dynamically-injected
   <style> tag so it survives page refreshes instantly (no FOUC).
========================================================= */
const APP_FONT_KEY = 'times_pos.app_font';
const APP_FONTS = [
  {
    id: 'default',
    label: 'Default',
    desc: 'Taviraj — serif อ่อนโยน',
    sample: 'สวัสดี ฿299',
    googleUrl: null, // already loaded in index.html
    css: { family: "'Taviraj', serif", body: 400, display: 600, light: 500, italic: true },
  },
  {
    id: 'kanit',
    label: 'Kanit',
    desc: 'Sans-serif ทันสมัย กลม',
    sample: 'สวัสดี ฿299',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Kanit:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&display=swap',
    css: { family: "'Kanit', sans-serif", body: 300, display: 600, light: 400, italic: true },
  },
  {
    id: 'google-sans',
    label: 'Google Sans',
    desc: 'Clean modern — อ่านง่าย',
    sample: 'สวัสดี ฿299',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;700&display=swap',
    css: { family: "'Google Sans', sans-serif", body: 400, display: 700, light: 500, italic: false },
  },
  {
    id: 'trirong',
    label: 'Trirong',
    desc: 'Serif งดงาม หรูหรา',
    sample: 'สวัสดี ฿299',
    googleUrl: 'https://fonts.googleapis.com/css2?family=Trirong:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&display=swap',
    css: { family: "'Trirong', serif", body: 300, display: 600, light: 400, italic: true },
  },
];

function applyAppFont(fontId) {
  const font = APP_FONTS.find(f => f.id === fontId) || APP_FONTS[0];
  // ── Google Fonts <link> (non-default fonts only) ──
  const LINK_ID = 'times-app-font-link';
  let link = document.getElementById(LINK_ID);
  if (font.googleUrl) {
    if (!link) {
      link = document.createElement('link');
      link.id = LINK_ID;
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    if (link.href !== font.googleUrl) link.href = font.googleUrl;
  } else {
    link?.remove();
  }
  // ── Injected CSS override (after static CSS → wins without !important) ──
  const STYLE_ID = 'times-app-font-style';
  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  const { family, body, display, light } = font.css;
  // Receipt is excluded automatically: `.receipt-100mm` has class-level
  // font-family override (higher specificity than element selectors).
  style.textContent = [
    `body{font-family:${family};font-weight:${body};}`,
    `input,select,textarea,button{font-family:${family};}`,
    `.font-display{font-family:${family};font-weight:${display};}`,
    `.font-display-light{font-family:${family};font-weight:${light};}`,
  ].join('');
}

// Apply saved font immediately at module load so there is no FOUC.
try { const _f = localStorage.getItem(APP_FONT_KEY); if (_f) applyAppFont(_f); } catch {}

function useAppFont() {
  const [fontId, _setFontId] = useState(() => {
    try { return localStorage.getItem(APP_FONT_KEY) || 'default'; } catch { return 'default'; }
  });
  const setFontId = useCallback((id) => {
    _setFontId(id);
    try { localStorage.setItem(APP_FONT_KEY, id); } catch {}
    applyAppFont(id);
  }, []);
  return [fontId, setFontId];
}

function FontPickerInline() {
  const [fontId, setFontId] = useAppFont();
  return (
    <div className="grid grid-cols-2 gap-2">
      {APP_FONTS.map(f => {
        const active = fontId === f.id;
        return (
          <button
            key={f.id}
            type="button"
            onClick={() => setFontId(f.id)}
            className={"rounded-lg border p-2.5 text-left transition-all duration-300 " + (active
              ? "lg-card-active"
              : "lg-card-inactive hover:border-primary/30")}
          >
            <div style={{ fontFamily: f.css.family, fontWeight: f.css.display }}
              className={"text-base leading-tight " + (active ? "text-primary" : "text-ink")}>
              {f.label}
            </div>
            <div style={{ fontFamily: f.css.family, fontWeight: f.css.body }}
              className="text-[11px] text-muted mt-0.5 leading-snug">
              {f.desc}
            </div>
            <div style={{ fontFamily: f.css.family, fontWeight: f.css.body }}
              className="text-sm mt-2 text-ink tabular-nums">
              {f.sample}
            </div>
          </button>
        );
      })}
    </div>
  );
}

/* =========================================================
   PAYLATER FORMULA SETTINGS — editable constants for the
   "คำนวณอัตโนมัติ" estimator. Save is gated by PIN to keep
   accidental edits away (the actual security boundary is the
   admin role; this is a deliberate "speed bump").

   Hint shown to the user: "รหัส iPhone เจได"
========================================================= */
const PAYLATER_CONFIG_PIN = '28933';
const PAYLATER_PIN_COOLDOWN_MS = 30_000;

// Renders a labelled numeric input bound to a path inside a nested
// config object. Centralised here so all 12 inputs share the same
// validation & styling without copy-paste.
function PaylaterField({ label, value, onChange, suffix, min = 0, max, step = 'any' }) {
  return (
    <label className="block">
      <div className="text-[11px] uppercase tracking-wider text-muted">{label}</div>
      <div className="relative mt-1">
        <input
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="input !h-9 !rounded-lg !py-1.5 !pr-9 !text-sm tabular-nums"
        />
        {suffix && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-soft pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
}

// The full formula editor. Controlled by `draft`; `onChange(draft)`
// fires for every keystroke, parent decides when to persist (gated
// behind PIN modal — see `AppSettingsModal`).
function PaylaterFormulaSection({ draft, onChange, onSave, onReset, busy }) {
  // Live preview: a tiny calculator using the *current* draft so
  // the shopkeeper can sanity-check changes before committing.
  const [previewPrice, setPreviewPrice] = useState('9700');
  const previewE = useMemo(() => {
    const p = Number(previewPrice);
    if (!Number.isFinite(p) || p <= 0) return null;
    return estimateNetReceivedPerUnit(p, draft);
  }, [previewPrice, draft]);

  // Setter helper: updates `draft.<group>.<key>` immutably.
  const setField = (group, key) => (raw) => {
    onChange({
      ...draft,
      [group]: { ...draft[group], [key]: raw === '' ? '' : Number(raw) },
    });
  };

  return (
    <div className="mt-3 space-y-4 fade-in">
      <div className="text-xs text-muted leading-relaxed">
        ตัวเลขเหล่านี้ใช้กับปุ่ม <span className="font-medium text-ink">"คำนวณอัตโนมัติ"</span> ในหน้าขาย
        เมื่อช่องทางเป็น TikTok/Shopee/Lazada และชำระแบบ paylater หรือเก็บปลายทาง
      </div>

      {/* Tier 1 — bracket markdown by sticker price */}
      <div className="rounded-xl bg-surface-soft border hairline p-3 space-y-3">
        <div className="text-xs font-semibold text-ink">① ลด % ตามราคาป้าย (Tier 1)</div>
        <div className="grid grid-cols-2 gap-2">
          <PaylaterField label="ราคา > High" value={draft.tier1.high_threshold}
            onChange={setField('tier1', 'high_threshold')} suffix="฿"/>
          <PaylaterField label="ราคา > Mid" value={draft.tier1.mid_threshold}
            onChange={setField('tier1', 'mid_threshold')} suffix="฿"/>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <PaylaterField label="High → ลด" value={draft.tier1.high_pct}
            onChange={setField('tier1', 'high_pct')} suffix="%" max={100}/>
          <PaylaterField label="Mid → ลด" value={draft.tier1.mid_pct}
            onChange={setField('tier1', 'mid_pct')} suffix="%" max={100}/>
          <PaylaterField label="Low → ลด" value={draft.tier1.low_pct}
            onChange={setField('tier1', 'low_pct')} suffix="%" max={100}/>
        </div>
      </div>

      {/* Markup */}
      <div className="rounded-xl bg-surface-soft border hairline p-3 space-y-3">
        <div className="text-xs font-semibold text-ink">② บวก % ต่อเนื่อง (Markup)</div>
        <div className="grid grid-cols-2 gap-2">
          <PaylaterField label="Markup 1" value={draft.markup.pct1}
            onChange={setField('markup', 'pct1')} suffix="%"/>
          <PaylaterField label="Markup 2" value={draft.markup.pct2}
            onChange={setField('markup', 'pct2')} suffix="%"/>
        </div>
      </div>

      {/* Tier 2 — bracket markdown by C */}
      <div className="rounded-xl bg-surface-soft border hairline p-3 space-y-3">
        <div className="text-xs font-semibold text-ink">③ ลด % ตามค่า C (Tier 2)</div>
        <div className="grid grid-cols-2 gap-2">
          <PaylaterField label="C > High" value={draft.tier2.high_threshold}
            onChange={setField('tier2', 'high_threshold')}/>
          <PaylaterField label="C > Mid" value={draft.tier2.mid_threshold}
            onChange={setField('tier2', 'mid_threshold')}/>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <PaylaterField label="High → ลด" value={draft.tier2.high_pct}
            onChange={setField('tier2', 'high_pct')} suffix="%" max={100}/>
          <PaylaterField label="Mid → ลด" value={draft.tier2.mid_pct}
            onChange={setField('tier2', 'mid_pct')} suffix="%" max={100}/>
          <PaylaterField label="Low → ลด" value={draft.tier2.low_pct}
            onChange={setField('tier2', 'low_pct')} suffix="%" max={100}/>
        </div>
      </div>

      {/* Provider fee + flat */}
      <div className="rounded-xl bg-surface-soft border hairline p-3 space-y-3">
        <div className="text-xs font-semibold text-ink">④ ค่าธรรมเนียม Provider</div>
        <div className="grid grid-cols-2 gap-2">
          <PaylaterField label="หัก %" value={draft.fee.provider_pct}
            onChange={setField('fee', 'provider_pct')} suffix="%" max={100}/>
          <PaylaterField label="หักคงที่" value={draft.fee.flat_baht}
            onChange={setField('fee', 'flat_baht')} suffix="฿"/>
        </div>
      </div>

      {/* Live preview */}
      <div className="rounded-xl bg-primary/5 border border-primary/15 p-3">
        <div className="text-[11px] uppercase tracking-wider text-primary font-medium mb-1.5 inline-flex items-center gap-1.5">
          <Icon name="zap" size={12}/> ตัวอย่างการคำนวณ
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number" inputMode="decimal" min="0"
            value={previewPrice}
            onChange={(e) => setPreviewPrice(e.target.value)}
            className="input !h-9 !rounded-lg !py-1.5 !text-sm flex-1 tabular-nums"
            placeholder="ราคาป้ายทดลอง"
          />
          <Icon name="chevron-r" size={14} className="text-muted-soft flex-shrink-0"/>
          <div className="text-base font-display tabular-nums text-primary flex-shrink-0 min-w-[90px] text-right">
            {previewE != null ? fmtTHB(previewE) : '—'}
          </div>
        </div>
        <div className="text-[11px] text-muted-soft mt-1.5">
          ใส่ราคาป้ายเพื่อดูผลลัพธ์โดยประมาณตามสูตรปัจจุบัน
        </div>
      </div>

      {/* Save / reset actions */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onReset}
          className="btn-ghost !text-xs"
          disabled={busy}
        >
          <Icon name="refresh" size={13}/>
          รีเซ็ตเป็นค่าเริ่มต้น
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={busy}
          className="btn-primary !py-2 !px-3 !text-sm inline-flex items-center gap-1.5"
        >
          {busy ? <span className="spinner"/> : <Icon name="lock" size={14}/>}
          บันทึกสูตร
        </button>
      </div>
    </div>
  );
}

// 5-digit numeric PIN prompt with hint + cooldown after 3 wrong tries.
// Uses the existing `Modal` so focus-trap / Escape / overlay all behave
// the same as the rest of the app.
function PinPromptModal({ open, onClose, onSuccess, hint }) {
  const [pin, setPin] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);
  const [shake, setShake] = useState(false);
  const [now, setNow] = useState(Date.now());
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) { setPin(''); setShake(false); }
  }, [open]);

  // Tick once per second while a cooldown is active so the countdown
  // text actually updates.
  useEffect(() => {
    if (!open || lockUntil <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [open, lockUntil]);

  const locked = lockUntil > now;
  const remainingMs = Math.max(0, lockUntil - now);
  const remainingSec = Math.ceil(remainingMs / 1000);

  const submit = () => {
    if (locked) return;
    if (pin === PAYLATER_CONFIG_PIN) {
      setAttempts(0);
      setLockUntil(0);
      setPin('');
      onSuccess();
    } else {
      const next = attempts + 1;
      setAttempts(next);
      setShake(true);
      setTimeout(() => setShake(false), 320);
      setPin('');
      inputRef.current?.focus();
      if (next >= 3) {
        setLockUntil(Date.now() + PAYLATER_PIN_COOLDOWN_MS);
        setAttempts(0);
      }
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="ยืนยันรหัส"
      footer={<>
        <button className="btn-secondary" onClick={onClose}>ยกเลิก</button>
        <button
          className="btn-primary"
          onClick={submit}
          disabled={locked || pin.length !== 5}
        >
          <Icon name="check" size={16}/>
          ยืนยัน
        </button>
      </>}>
      <div className={"space-y-3 " + (shake ? "shake-error" : "")}>
        <div className="text-sm text-muted">
          ใส่รหัส 5 หลักเพื่อบันทึกสูตรการคำนวณ
        </div>
        <input
          ref={inputRef}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={5}
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 5))}
          onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
          disabled={locked}
          className="input !h-12 !text-center !text-2xl tabular-nums tracking-[0.6em] font-display"
          placeholder="•••••"
        />
        {hint && (
          <div className="text-xs text-muted-soft text-center">
            คำใบ้: <span className="text-ink">{hint}</span>
          </div>
        )}
        {attempts > 0 && !locked && (
          <div className="text-xs text-error text-center">
            รหัสไม่ถูกต้อง — เหลืออีก {3 - attempts} ครั้ง
          </div>
        )}
        {locked && (
          <div className="text-xs text-error text-center">
            ใส่ผิดเกินกำหนด รออีก {remainingSec} วินาที
          </div>
        )}
      </div>
    </Modal>
  );
}

/* =========================================================
   UNIFIED APP SETTINGS MODAL
   - Section 1: การแสดงผล (FontSizePicker + FontPicker) — visible to ALL users
   - Section 2: ข้อมูลร้าน (shop fields for receipt/invoice) — admin only
   - Section 3: Telegram (admin only)
   - Section 4: สูตรคำนวณ paylater/COD (admin only, PIN-gated save)
   Replaces both the old SettingsModal and the inline FontSizePicker in
   the sidebar footer / mobile drawer.
========================================================= */
// Super-admin only. Surface SW / cache state and a manual reset button
// so a stuck install can be fixed in-app instead of via DevTools. The
// reset deliberately PRESERVES IndexedDB because that's where the
// offline sale queue lives — wiping it could lose unsent bills.
function SystemDiagnosticsSection({ toast }) {
  const [diag, setDiag] = useState({ swVersion: '…', regs: '…', caches: '…' });
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    let regs = 0, cacheCount = 0, swVersion = 'no controller';
    if ('serviceWorker' in navigator) {
      try {
        const list = await navigator.serviceWorker.getRegistrations();
        regs = list.length;
      } catch {}
      const ctrl = navigator.serviceWorker.controller;
      if (ctrl) {
        // Ask the SW for its version (set in src/sw.js).
        swVersion = await new Promise((resolve) => {
          const ch = new MessageChannel();
          const t = setTimeout(() => resolve('no reply (2s)'), 2000);
          ch.port1.onmessage = (e) => { clearTimeout(t); resolve(e.data?.version || '?'); };
          try { ctrl.postMessage({ type: 'GET_VERSION' }, [ch.port2]); }
          catch { clearTimeout(t); resolve('postMessage failed'); }
        });
      }
    }
    if ('caches' in window) {
      try { cacheCount = (await caches.keys()).length; } catch {}
    }
    setDiag({ swVersion, regs, caches: cacheCount });
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const doReset = async () => {
    if (busy) return;
    const ok = window.confirm(
      'ล้าง cache และรีเซ็ตแอป?\n\n' +
      '• ยกเลิก Service Worker ทุกตัว\n' +
      '• ลบ cache ทั้งหมด\n' +
      '• โหลดแอปใหม่อัตโนมัติ\n\n' +
      'ไม่ลบบิลที่ค้างคิวออฟไลน์ (ปลอดภัย)\n' +
      'ไม่ออกจากระบบ'
    );
    if (!ok) return;
    setBusy(true);
    try {
      if (typeof window._manualReset === 'function') {
        await window._manualReset();
        // _manualReset triggers a hard reload; this toast usually never
        // shows, but if reload is suppressed (some browsers) we surface it.
        toast.push('รีเซ็ตเรียบร้อย — กำลังโหลดใหม่', 'success');
      } else {
        toast.push('ไม่พบฟังก์ชันรีเซ็ต (เวอร์ชันเก่า?)', 'error');
      }
    } catch (e) {
      toast.push('รีเซ็ตไม่สำเร็จ: ' + (e?.message || e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="text-sm text-ink mb-1 font-medium">ระบบ</div>
      <div className="text-[11px] text-muted-soft mb-3">
        ใช้เมื่อแอปขึ้น "offline" / โหลดสินค้าไม่ได้ทั้งที่เน็ตปกติ — สาเหตุมักเป็น Service Worker ค้าง
      </div>
      <div className="text-[11px] font-mono text-muted bg-surface-soft rounded-md p-2 mb-3 space-y-0.5">
        <div>SW version: <span className="text-ink">{String(diag.swVersion)}</span></div>
        <div>SW registrations: <span className="text-ink">{String(diag.regs)}</span></div>
        <div>Cache storages: <span className="text-ink">{String(diag.caches)}</span></div>
      </div>
      <div className="flex gap-2 flex-wrap">
        <button type="button" className="btn-secondary !py-2 !px-3 text-sm" onClick={refresh} disabled={busy}>
          <Icon name="refresh" size={14}/> ตรวจสอบใหม่
        </button>
        <button type="button" className="btn-primary !py-2 !px-3 text-sm" onClick={doReset} disabled={busy}>
          {busy ? <span className="spinner"/> : <Icon name="alert" size={14}/>}
          รีเซ็ตขั้นสูง (กรณีแอปค้าง)
        </button>
      </div>
    </div>
  );
}

function AppSettingsModal({ open, onClose, onSidebarStartChange }) {
  const toast = useToast();
  const { shop, refreshShop } = useShop();
  // Each settings tab has its own permission (settings.*).
  const { can } = usePerms();
  const canShop = can('settings.shop');
  const canPaylater = can('settings.paylater');
  const canCustomerPrice = can('settings.customer_price');
  const canAnySettings = can('settings.shop|settings.paylater|settings.customer_price|settings.ai|settings.telegram');
  const isOwner = useRole() === 'super_admin';
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  // Tab nav state — replaces the older accordion-of-collapsibles.
  // Default to 'display' (the only tab visible to non-admin users); admin
  // users see all four. Reset on every modal open so reopening always
  // lands on the first tab.
  const [activeTab, setActiveTab] = useState('display');
  // Paylater formula sub-state — kept separate from `draft` (the shop-info
  // draft) so its save flow + PIN gate don't entangle with the main "บันทึก".
  const [paylaterDraft, setPaylaterDraft] = useState(null);
  const [paylaterBusy, setPaylaterBusy] = useState(false);
  const [customerPriceDraft, setCustomerPriceDraft] = useState(null);
  const [customerPriceBusy, setCustomerPriceBusy] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);

  useEffect(() => {
    if (open && shop) {
      setDraft({ ...shop });
      setPaylaterDraft(mergePaylaterConfig(shop?.paylater_config));
      setCustomerPriceDraft(mergeCustomerPriceConfig(shop?.customer_price_config));
      setActiveTab('display');
    }
    if (!open) { setPinOpen(false); }
  }, [open, shop]);

  // Persist the paylater draft to shop_settings.paylater_config. Called
  // *after* the PIN modal confirms — never bypassed.
  const savePaylaterConfig = async () => {
    if (!canPaylater || !paylaterDraft) return;
    setPaylaterBusy(true);
    const { error } = await sb.from('shop_settings').update({
      paylater_config: paylaterDraft,
      // updated_at is stamped server-side by the BEFORE UPDATE trigger
      // (tg_set_updated_at) — using the Postgres clock guarantees the
      // timestamp reflects real time, not the cashier device's clock.
    }).eq('id', 1);
    setPaylaterBusy(false);
    if (error) { toast.push("บันทึกสูตรไม่ได้: " + mapError(error), 'error'); return; }
    toast.push("บันทึกสูตรการคำนวณแล้ว", 'success');
    setPinOpen(false);
    await refreshShop();
  };

  // Reset draft to the in-code defaults (does NOT persist until user
  // also clicks "บันทึกสูตร" + enters the PIN).
  const resetPaylaterToDefaults = () => {
    setPaylaterDraft(mergePaylaterConfig(null));
    toast.push("รีเซ็ตเป็นค่าเริ่มต้นแล้ว — กดบันทึกเพื่อยืนยัน", 'info');
  };

  const saveCustomerPriceConfig = async () => {
    if (!canCustomerPrice || !customerPriceDraft) return;
    setCustomerPriceBusy(true);
    const payload = mergeCustomerPriceConfig(customerPriceDraft);
    const { error } = await sb.from('shop_settings').update({
      customer_price_config: payload,
    }).eq('id', 1);
    setCustomerPriceBusy(false);
    if (error) { toast.push("บันทึกสูตรราคาไม่ได้: " + mapError(error), 'error'); return; }
    toast.push("บันทึกสูตรราคาลูกค้าแล้ว", 'success');
    await refreshShop();
  };

  const resetCustomerPriceToDefaults = () => {
    setCustomerPriceDraft(mergeCustomerPriceConfig(null));
    toast.push("รีเซ็ตเป็นค่าเริ่มต้นแล้ว — กดบันทึกเพื่อยืนยัน", 'info');
  };

  const set = (k, v) => setDraft(d => ({ ...d, [k]: v }));

  const save = async () => {
    if (!canShop || !draft) return;
    setBusy(true);
    const { error } = await sb.from('shop_settings').update({
      shop_name:      (draft.shop_name||'').trim() || 'TIMES',
      shop_address:   draft.shop_address?.trim()  || null,
      shop_phone:     draft.shop_phone?.trim()    || null,
      shop_tax_id:    draft.shop_tax_id?.trim()   || null,
      shop_branch:    draft.shop_branch?.trim()   || null,
      receipt_footer: draft.receipt_footer?.trim()|| null,
      // updated_at stamped server-side (see tg_set_updated_at trigger).
    }).eq('id', 1);
    setBusy(false);
    if (error) { toast.push("บันทึกไม่ได้: " + mapError(error), 'error'); return; }
    toast.push("บันทึกการตั้งค่าแล้ว", 'success');
    await refreshShop();
    onClose();
  };

  // Tab definitions. `perm` = the settings.* key needed to open the tab.
  // Someone with no settings permission only sees `display`; someone with
  // some sees every tab, the ones they can't open greyed out.
  // Order here = display order.
  const TABS = [
    { id: 'display',  label: 'การแสดงผล',  shortLabel: 'แสดงผล', icon: 'edit' },
    { id: 'shop',     label: 'ข้อมูลร้าน',  shortLabel: 'ร้าน',   icon: 'store',      perm: 'settings.shop' },
    { id: 'telegram', label: 'Telegram',     shortLabel: 'TG',     icon: 'bell',       perm: 'settings.telegram' },
    { id: 'ai',       label: 'AI',           shortLabel: 'AI',     icon: 'scan',       perm: 'settings.ai' },
    { id: 'paylater', label: 'สูตรคำนวณ',    shortLabel: 'สูตร',   icon: 'calculator', perm: 'settings.paylater' },
    { id: 'customer-price', label: 'ราคาลูกค้า', shortLabel: 'ราคา', icon: 'tag', perm: 'settings.customer_price' },
  ];
  const visibleTabs = TABS.filter(t => !t.perm || canAnySettings);
  // True when the given tab is shown but the current user can't enter it.
  const isTabDisabled = (t) => Boolean(t.perm) && !can(t.perm);
  // Footer "บันทึก" is only meaningful on the shop-info tab. Other tabs
  // either save live (display) or own their own save UX (telegram has a
  // built-in button, paylater goes through the PIN modal).
  const showFooterSave = canShop && activeTab === 'shop';

  return (
    <Modal open={open} onClose={onClose} wide title="การตั้งค่า"
      footer={<>
        <button className="btn-secondary" onClick={onClose}>
          {showFooterSave ? 'ยกเลิก' : 'ปิด'}
        </button>
        {showFooterSave && (
          <button className="btn-primary" onClick={save} disabled={busy}>
            {busy ? <span className="spinner"/> : <Icon name="check" size={16}/>}
            บันทึก
          </button>
        )}
      </>}>

      <div className="flex flex-col lg:flex-row-reverse gap-6 min-h-[380px]">
        {/* ── Tab nav ──
            On desktop: acts as a modern vertical sidebar on the right.
            On mobile: flows as a horizontal scrolling list at the top. */}
        <div className="flex flex-row lg:flex-col gap-1 border-b lg:border-b-0 lg:border-l border-hairline/80 overflow-x-auto lg:overflow-x-visible pb-2 lg:pb-0 lg:pl-4 flex-shrink-0 lg:w-48 settings-tabs-scroll" style={{ scrollbarWidth: 'none' }}>
          {visibleTabs.map(t => {
            const active = activeTab === t.id;
            const disabled = isTabDisabled(t);
            return (
              <button
                key={t.id}
                type="button"
                disabled={disabled}
                onClick={disabled ? undefined : () => setActiveTab(t.id)}
                title={disabled ? 'เฉพาะ super admin เท่านั้น' : undefined}
                className={
                  "flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-lg transition-all text-left whitespace-nowrap lg:w-full " +
                  (disabled
                    ? "text-muted-soft opacity-30 cursor-not-allowed "
                    : active
                      ? "bg-primary/10 text-primary font-semibold shadow-sm border border-primary/15"
                      : "text-muted hover:text-ink hover:bg-surface-soft border border-transparent")
                }
              >
                <Icon name={t.icon} size={15}/>
                <span className="flex-1 text-left sm:hidden">{t.shortLabel || t.label}</span>
                <span className="flex-1 text-left hidden sm:inline">{t.label}</span>
                {disabled && <Icon name="lock" size={11} className="opacity-70 ml-1"/>}
              </button>
            );
          })}
        </div>

        {/* ── Active Tab Content ── */}
        <div className="flex-1 min-w-0 min-h-[280px]">

          {/* ── Tab: การแสดงผล ── */}
          {activeTab === 'display' && (
            <div className="space-y-5 fade-in">
              <div className="bg-surface-soft rounded-xl p-4 border hairline space-y-4">
                <div>
                  <div className="text-sm text-ink mb-1 font-medium flex items-center gap-1.5">
                    <Icon name="sun" size={15} className="text-primary"/> ธีมสีพื้นหลัง
                  </div>
                  <div className="text-[11px] text-muted-soft mb-2.5">โหมดมืดเหมาะกับร้านแสงน้อย/ใช้งานช่วงค่ำ — ใบเสร็จยังพิมพ์ขาว-ดำเหมือนเดิม</div>
                  <ThemePickerInline />
                </div>
                <div className="border-t hairline-soft pt-4">
                  <div className="text-sm text-ink mb-2.5 font-medium flex items-center gap-1.5">
                    <Icon name="edit" size={15} className="text-primary"/> ขนาดตัวอักษร
                  </div>
                  <FontSizePickerInline />
                </div>
                <div className="border-t hairline-soft pt-4">
                  <div className="text-sm text-ink mb-1 font-medium flex items-center gap-1.5">
                    <Icon name="box" size={15} className="text-primary"/> ฟอนต์ตัวหนังสือ
                  </div>
                  <div className="text-[11px] text-muted-soft mb-2.5">ปรับใช้กับระบบโดยรวม (ยกเว้นเฉพาะการพิมพ์ใบเสร็จ)</div>
                  <FontPickerInline />
                </div>
                <div className="border-t hairline-soft pt-4">
                  <div className="text-sm text-ink mb-1 font-medium flex items-center gap-1.5">
                    <Icon name="menu" size={15} className="text-primary"/> เมนูด้านข้าง (คอมพิวเตอร์)
                  </div>
                  <div className="text-[11px] text-muted-soft mb-2.5">
                    ย่อเหลือไอคอน — hover ขยายชั่วคราว · แสดงเต็ม — แถบเมนูเต็มตลอด
                  </div>
                  <SidebarStartPickerInline onModeChange={onSidebarStartChange} />
                </div>
              </div>
              {isOwner && (
                <div className="border-t hairline-soft pt-4">
                  <SystemDiagnosticsSection toast={toast}/>
                </div>
              )}
            </div>
          )}

          {/* ── Tab: ข้อมูลร้าน ── */}
          {activeTab === 'shop' && canShop && draft && (
            <div className="space-y-4 fade-in">
              <div className="text-xs text-muted-soft bg-surface-soft rounded-lg px-3.5 py-2.5 border hairline mb-2">
                ข้อมูลส่วนนี้จะถูกใช้เพื่อพิมพ์บนใบเสร็จรับเงิน และจัดพิมพ์ลงบนเอกสารใบกำกับภาษีอย่างเป็นทางการ
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-muted-soft block mb-1">ชื่อร้านค้า *</label>
                  <input className="input" value={draft.shop_name||""} onChange={e=>set('shop_name', e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-soft block mb-1">เบอร์โทรศัพท์ติดต่อ</label>
                  <input className="input font-mono" value={draft.shop_phone||""} onChange={e=>set('shop_phone', e.target.value)} placeholder="02-xxx-xxxx" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-muted-soft block mb-1">เลขประจำตัวผู้เสียภาษี</label>
                  <input className="input font-mono" value={draft.shop_tax_id||""} onChange={e=>set('shop_tax_id', e.target.value)} placeholder="เลขประจำตัว 13 หลัก" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-soft block mb-1">สำนักงานใหญ่ / สาขา</label>
                  <input className="input" value={draft.shop_branch||""} onChange={e=>set('shop_branch', e.target.value)} placeholder="สำนักงานใหญ่" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-muted-soft block mb-1">ข้อความท้ายใบเสร็จ</label>
                  <input className="input" value={draft.receipt_footer||""} onChange={e=>set('receipt_footer', e.target.value)} placeholder="เช่น ขอบคุณที่ใช้บริการ" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-soft block mb-1">ที่อยู่ร้านค้า</label>
                <textarea className="input" rows="3" value={draft.shop_address||""} onChange={e=>set('shop_address', e.target.value)} placeholder="เช่น 123 อาคารศูนย์การค้าพลาซ่า ชั้น 1 ถนนสุขุมวิท..." />
              </div>
            </div>
          )}

          {/* ── Tab: AI ── */}
          {activeTab === 'telegram' && can('settings.telegram') && (
            <div className="fade-in">
              <TelegramSettings toast={toast} />
            </div>
          )}

          {activeTab === 'ai' && can('settings.ai') && (
            <div className="fade-in">
              <AISettings toast={toast} />
            </div>
          )}

          {/* ── Tab: สูตรคำนวณ paylater/COD ── */}
          {activeTab === 'paylater' && canPaylater && paylaterDraft && (
            <div className="fade-in">
              <PaylaterFormulaSection
                draft={paylaterDraft}
                onChange={setPaylaterDraft}
                onSave={() => setPinOpen(true)}
                onReset={resetPaylaterToDefaults}
                busy={paylaterBusy}
              />
            </div>
          )}

          {activeTab === 'customer-price' && canCustomerPrice && customerPriceDraft && (
            <div className="fade-in">
              <CustomerPriceSettings
                draft={customerPriceDraft}
                onChange={setCustomerPriceDraft}
                onSave={saveCustomerPriceConfig}
                onReset={resetCustomerPriceToDefaults}
                busy={customerPriceBusy}
              />
            </div>
          )}

        </div>
      </div>

      {/* Nested modal for the PIN gate. Mounted at the top of the
          AppSettingsModal so it can stack above without unmounting
          the parent's draft state. */}
      <PinPromptModal
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        onSuccess={savePaylaterConfig}
        hint="รหัส iPhone เจได"
      />
    </Modal>
  );
}
function ThemePickerInline() {
  const [theme, setTheme] = useTheme();
  const opts = [
    { id: 'light', label: 'สว่าง', icon: 'sun' },
    { id: 'dark',  label: 'มืด',   icon: 'moon' },
  ];
  return (
    <div className="flex gap-2">
      {opts.map(o => {
        const active = theme === o.id;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => setTheme(o.id)}
            aria-pressed={active}
            className={"flex-1 py-2.5 rounded-lg font-medium transition text-sm inline-flex items-center justify-center gap-2 " + (
              active
                ? "lg-tile-primary"
                : "lg-tile text-muted hover:text-ink"
            )}
          >
            <Icon name={o.icon} size={16}/>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
// Inline variant used inside AppSettingsModal — wider layout, bigger buttons.
function FontSizePickerInline() {
  const [size, setSize] = useFontSize();
  return (
    <div className="flex gap-2">
      {FONT_SIZES.map(s => (
        <button
          key={s.id}
          type="button"
          onClick={() => setSize(s.id)}
          aria-pressed={size === s.id}
          className={"flex-1 py-2.5 rounded-lg font-medium transition text-sm " + (
            size === s.id
              ? "lg-tile-primary"
              : "lg-tile text-muted hover:text-ink"
          )}
          style={{ fontSize: s.px === 16 ? '13px' : s.px === 18 ? '15px' : '17px' }}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
function SidebarStartPickerInline({ onModeChange }) {
  const [mode, setMode] = useSidebarStart();
  return (
    <div className="flex gap-2">
      {SIDEBAR_START_MODES.map(m => (
        <button
          key={m.id}
          type="button"
          onClick={() => {
            setMode(m.id);
            onModeChange?.(m.id);
          }}
          aria-pressed={mode === m.id}
          className={"flex-1 py-2.5 rounded-lg font-medium transition text-sm " + (
            mode === m.id
              ? "lg-tile-primary"
              : "lg-tile text-muted hover:text-ink"
          )}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

/* =========================================================
   USER MANAGEMENT MODAL (super_admin only)
   ----------------------------------------------------------
   List / create / change-role / delete app users. Talks to the
   `admin-users` edge function which enforces super_admin via the
   caller's JWT + service_role internally; the modal itself is
   only mounted from the App shell when role === 'super_admin',
   but every action still goes through that server-side gate.
========================================================= */
// Role list for the create form / role dropdown. What each role may do is
// edited in the "สิทธิ์ตามบทบาท" tab (RolePermissionsEditor).
const ROLE_OPTIONS = ['super_admin', 'admin', 'staff', 'visitor']
  .map(id => ({ id, ...ROLE_META[id] }));
const ROLE_LABEL = Object.fromEntries(ROLE_OPTIONS.map(r => [r.id, r.label]));

// Thin wrapper around the `admin-users` edge function. Returns the
// parsed JSON body on success; throws on any non-2xx with a helpful
// message that the modal surfaces via toast.
async function callAdminUsers(action, payload = {}) {
  const { data: { session } } = await sb.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new Error('ยังไม่ได้เข้าสู่ระบบ');
  const { data, error } = await sb.functions.invoke('admin-users', {
    body: { action, ...payload },
    headers: { Authorization: `Bearer ${token}` },
  });
  if (error) {
    // Functions invoke surfaces the raw body inside `error.context` on
    // recent supabase-js; fall back to the generic message otherwise.
    let msg = error.message || 'เรียก admin-users ไม่สำเร็จ';
    try {
      const ctx = await error.context?.json?.();
      if (ctx?.error) msg = ctx.error;
    } catch { /* swallow */ }
    throw new Error(msg);
  }
  return data;
}

function UserManagementModal({ open, onClose }) {
  const toast = useToast();
  const askConfirm = useConfirm();
  // The currently signed-in user — used to prevent the super_admin
  // from accidentally deleting themself or demoting their own account
  // and getting locked out. The edge function ALSO enforces this, but
  // disabling the UI removes the foot-gun entirely.
  const [meId, setMeId] = useState(null);
  useEffect(() => {
    if (!open) return;
    sb.auth.getUser().then(({ data }) => setMeId(data?.user?.id ?? null));
  }, [open]);

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null); // user id currently saving
  const [creating, setCreating] = useState(false);
  // Create-user form draft — kept controlled so we can reset it after
  // a successful create without remounting the inputs.
  const [draft, setDraft] = useState({ email: '', password: '', role: 'visitor', mfa_required: true });
  const [showCreate, setShowCreate] = useState(false);
  const [activeSection, setActiveSection] = useState('users');
  const [exportLogs, setExportLogs] = useState([]);
  const [exportLogsLoading, setExportLogsLoading] = useState(false);

  const loadExportLogs = useCallback(async () => {
    setExportLogsLoading(true);
    try {
      const rows = await fetchStockExportLogs(100);
      setExportLogs(rows);
    } catch (e) {
      toast.push('โหลดประวัติ Export ไม่สำเร็จ: ' + e.message, 'error');
    } finally {
      setExportLogsLoading(false);
    }
  }, [toast]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await callAdminUsers('list');
      setUsers(Array.isArray(res?.users) ? res.users : []);
    } catch (e) {
      toast.push('โหลดรายชื่อผู้ใช้ไม่สำเร็จ: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  // Auto-load on open; clear when closed so reopening reflects any
  // out-of-band changes (e.g. another super_admin tweaking roles).
  useEffect(() => {
    if (open) setActiveSection('users');
  }, [open]);
  useEffect(() => {
    if (open) {
      load();
      loadExportLogs();
    } else {
      setUsers([]);
      setExportLogs([]);
      setShowCreate(false);
      setActiveSection('users');
      setDraft({ email: '', password: '', role: 'visitor', mfa_required: true });
    }
  }, [open, load, loadExportLogs]);

  const handleToggleMfaRequired = async (u) => {
    setBusyId(u.id);
    try {
      await callAdminUsers('set_mfa_required', { user_id: u.id, required: !u.mfa_required });
      toast.push(u.mfa_required ? 'ปิดการบังคับ MFA แล้ว' : 'บังคับ MFA แล้ว', 'success');
      await load();
    } catch (e) {
      toast.push('เปลี่ยนค่าไม่สำเร็จ: ' + e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleResetMfa = async (u) => {
    if (!u.has_totp) {
      toast.push('ผู้ใช้นี้ยังไม่ได้ตั้ง MFA', 'info');
      return;
    }
    const ok = await askConfirm({
      title: 'รีเซ็ต MFA?',
      message: `อีเมล ${u.email}\nระบบจะลบ MFA ที่ผู้ใช้ตั้งไว้ — ครั้งถัดไปที่ login จะต้องสแกน QR ใหม่`,
      okLabel: 'รีเซ็ต', cancelLabel: 'ยกเลิก', danger: true,
    });
    if (!ok) return;
    setBusyId(u.id);
    try {
      await callAdminUsers('reset_mfa', { user_id: u.id });
      toast.push('รีเซ็ต MFA แล้ว', 'success');
      await load();
    } catch (e) {
      toast.push('รีเซ็ตไม่สำเร็จ: ' + e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleChangeRole = async (u, newRole) => {
    if (u.role === newRole) return;
    if (u.id === meId && newRole !== 'super_admin') {
      const ok = await askConfirm({
        title: 'ลดสิทธิ์ตัวเอง?',
        message: 'คุณกำลังลดสิทธิ์บัญชีของตัวเอง — หลังบันทึกอาจเข้าหน้านี้ไม่ได้อีก ต้องการดำเนินการต่อหรือไม่?',
        okLabel: 'ยืนยัน', cancelLabel: 'ยกเลิก', danger: true,
      });
      if (!ok) return;
    }
    setBusyId(u.id);
    try {
      await callAdminUsers('update_role', { user_id: u.id, role: newRole });
      toast.push(`เปลี่ยนสิทธิ์เป็น ${ROLE_LABEL[newRole]} แล้ว`, 'success');
      await load();
    } catch (e) {
      toast.push('เปลี่ยนสิทธิ์ไม่สำเร็จ: ' + e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (u) => {
    if (u.id === meId) {
      toast.push('ลบบัญชีตัวเองไม่ได้', 'error');
      return;
    }
    const ok = await askConfirm({
      title: 'ลบผู้ใช้นี้?',
      message: `อีเมล ${u.email}\nการลบจะเอาบัญชีออกจากระบบทันทีและคืนค่าไม่ได้`,
      okLabel: 'ลบ', cancelLabel: 'ยกเลิก', danger: true,
    });
    if (!ok) return;
    setBusyId(u.id);
    try {
      await callAdminUsers('delete', { user_id: u.id });
      toast.push('ลบผู้ใช้แล้ว', 'success');
      await load();
    } catch (e) {
      toast.push('ลบไม่สำเร็จ: ' + e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async () => {
    const email = (draft.email || '').trim().toLowerCase();
    const password = draft.password || '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.push('กรอกอีเมลให้ถูกต้อง', 'error'); return;
    }
    if (password.length < 6) {
      toast.push('รหัสผ่านต้องยาวอย่างน้อย 6 ตัวอักษร', 'error'); return;
    }
    setCreating(true);
    try {
      await callAdminUsers('create', {
        email, password, role: draft.role,
        mfa_required: draft.mfa_required === true,
      });
      toast.push(`สร้างผู้ใช้ ${email} แล้ว`, 'success');
      setDraft({ email: '', password: '', role: 'visitor', mfa_required: true });
      setShowCreate(false);
      await load();
    } catch (e) {
      toast.push('สร้างผู้ใช้ไม่สำเร็จ: ' + e.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="การตั้งค่า user" wide
      footer={<button className="btn-secondary" onClick={onClose}>ปิด</button>}>

      <div className="flex gap-2 mb-4 border-b hairline pb-1">
        <button
          type="button"
          className={'px-3 py-2 text-sm font-medium rounded-t-lg border-b-2 transition ' +
            (activeSection === 'users'
              ? 'border-primary text-ink'
              : 'border-transparent text-muted hover:text-ink')}
          onClick={() => setActiveSection('users')}
        >
          จัดการผู้ใช้
        </button>
        <button
          type="button"
          className={'px-3 py-2 text-sm font-medium rounded-t-lg border-b-2 transition inline-flex items-center gap-1.5 ' +
            (activeSection === 'exports'
              ? 'border-primary text-ink'
              : 'border-transparent text-muted hover:text-ink')}
          onClick={() => setActiveSection('exports')}
        >
          <Icon name="download" size={14}/> ประวัติ Export สต็อก
        </button>
        <button
          type="button"
          className={'px-3 py-2 text-sm font-medium rounded-t-lg border-b-2 transition inline-flex items-center gap-1.5 ' +
            (activeSection === 'roles'
              ? 'border-primary text-ink'
              : 'border-transparent text-muted hover:text-ink')}
          onClick={() => setActiveSection('roles')}
        >
          <Icon name="lock" size={14}/> สิทธิ์ตามบทบาท
        </button>
      </div>

      {activeSection === 'roles' && (
        <RolePermissionsEditor toast={toast} askConfirm={askConfirm}/>
      )}

      {activeSection === 'roles' ? null : activeSection === 'exports' ? (
        <>
          <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
            <div className="text-sm text-muted">
              {exportLogsLoading
                ? 'กำลังโหลด…'
                : `ล่าสุด ${exportLogs.length.toLocaleString('th-TH')} รายการ`}
            </div>
            <button className="btn-ghost !py-1.5 !px-2.5 !text-xs"
              onClick={loadExportLogs} disabled={exportLogsLoading} title="รีเฟรช">
              <Icon name="refresh" size={14}/>
            </button>
          </div>
          <div className="rounded-xl border hairline divide-y divide-hairline overflow-hidden max-h-[min(60vh,520px)] overflow-y-auto">
            {exportLogsLoading && exportLogs.length === 0 && (
              <div className="p-6 text-sm text-muted flex items-center gap-2 justify-center">
                <span className="spinner"/> กำลังโหลดประวัติ…
              </div>
            )}
            {!exportLogsLoading && exportLogs.length === 0 && (
              <div className="p-6 text-sm text-muted text-center">ยังไม่มีประวัติ Export</div>
            )}
            {exportLogs.map((row) => (
              <div key={row.id} className="p-3.5 flex items-start gap-3 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">
                    {row.exporter_email}
                    {row.exporter_name && row.exporter_name !== row.exporter_email && (
                      <span className="text-muted font-normal"> · {row.exporter_name}</span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-soft mt-0.5">
                    {new Date(row.exported_at).toLocaleString('th-TH')}
                    {' · '}
                    ขอบเขต {row.scope_label || row.scope}
                    {' · '}
                    {Number(row.row_count || 0).toLocaleString('th-TH')} รายการ
                    {row.shop_name ? ` · ${row.shop_name}` : ''}
                  </div>
                  <div className="text-[11px] font-mono text-muted mt-1 truncate" title={row.filename}>
                    {row.filename}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 text-[11px] text-muted-soft leading-relaxed">
            บันทึกทุกครั้งที่มีการดาวน์โหลด CSV สต็อกจากหน้าสินค้า — เฉพาะ Super Admin เห็นหน้านี้
          </div>
        </>
      ) : (
        <>
      {/* ── Header bar: count + create toggle ── */}
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <div className="text-sm text-muted">
          {loading ? 'กำลังโหลด…' : `ทั้งหมด ${users.length} บัญชี`}
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-ghost !py-1.5 !px-2.5 !text-xs"
            onClick={load} disabled={loading} title="รีเฟรช">
            <Icon name="refresh" size={14}/>
          </button>
          <button className="btn-emerald-premium"
            onClick={() => setShowCreate(v => !v)}>
            <Icon name={showCreate ? 'x' : 'plus'} size={14}/>
            {showCreate ? 'ยกเลิกการสร้าง' : 'สร้างผู้ใช้ใหม่'}
          </button>
        </div>
      </div>

      {/* ── Inline create form (collapsed by default) ── */}
      {showCreate && (
        <div className="rounded-xl border hairline p-4 mb-4 bg-surface-soft space-y-3 fade-in">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs uppercase tracking-wider text-muted">อีเมล</label>
              <input type="email" autoComplete="off" className="input mt-1 !py-2 !h-10"
                placeholder="user@example.com" value={draft.email}
                onChange={e => setDraft(d => ({ ...d, email: e.target.value }))}/>
            </div>
            <div>
              <label className="text-xs uppercase tracking-wider text-muted">รหัสผ่าน</label>
              <input type="text" autoComplete="off" className="input mt-1 !py-2 !h-10 font-mono"
                placeholder="อย่างน้อย 6 ตัวอักษร" value={draft.password}
                onChange={e => setDraft(d => ({ ...d, password: e.target.value }))}/>
            </div>
          </div>
          <div>
            <label className="text-xs uppercase tracking-wider text-muted">สิทธิ์เริ่มต้น</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-1.5">
              {ROLE_OPTIONS.map(opt => {
                const active = draft.role === opt.id;
                return (
                  <button key={opt.id} type="button"
                    onClick={() => setDraft(d => ({ ...d, role: opt.id }))}
                    className={
                      'text-left rounded-lg border p-3 transition ' +
                      (active
                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                        : 'border-hairline hover:border-ink/20 hover:bg-surface-strong/40')
                    }>
                    <div className={'font-medium text-sm ' + opt.tone}>{opt.label}</div>
                    <div className="text-[11px] text-muted-soft leading-snug mt-0.5">{opt.hint}</div>
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex items-start gap-3 cursor-pointer select-none rounded-lg border hairline p-3 hover:bg-surface-strong/40">
            <span className={"relative flex items-center justify-center w-5 h-5 rounded border transition-colors flex-shrink-0 mt-0.5 " + (draft.mfa_required?"bg-primary border-primary":"bg-surface-strong border-hairline")}>
              <input type="checkbox" className="sr-only"
                checked={draft.mfa_required}
                onChange={e => setDraft(d => ({ ...d, mfa_required: e.target.checked }))}/>
              {draft.mfa_required && <Icon name="check" size={14} className="text-white" strokeWidth={2.5}/>}
            </span>
            <div className="flex-1">
              <div className="text-sm font-medium text-ink">บังคับให้ตั้ง MFA ตอน login ครั้งแรก</div>
              <div className="text-[11px] text-muted-soft mt-0.5">
                เพิ่มความปลอดภัย — ผู้ใช้ต้องสแกน QR ด้วย Google Authenticator/1Password ก่อนเข้าระบบครั้งแรก
              </div>
            </div>
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <button className="btn-secondary !py-2 !px-3" onClick={() => setShowCreate(false)} disabled={creating}>ยกเลิก</button>
            <button className="btn-primary !py-2 !px-3" onClick={handleCreate} disabled={creating}>
              {creating ? <span className="spinner"/> : <Icon name="check" size={14}/>}
              สร้างบัญชี
            </button>
          </div>
        </div>
      )}

      {/* ── User list ── */}
      <div className="rounded-xl border hairline divide-y divide-hairline overflow-hidden">
        {loading && users.length === 0 && (
          <div className="p-6 text-sm text-muted flex items-center gap-2 justify-center">
            <span className="spinner"/> กำลังโหลดผู้ใช้…
          </div>
        )}
        {!loading && users.length === 0 && (
          <div className="p-6 text-sm text-muted text-center">ยังไม่มีผู้ใช้ในระบบ</div>
        )}
        {users.map(u => {
          const isMe = u.id === meId;
          const busy = busyId === u.id;
          // MFA badge — three states surface different colors so the
          // super_admin can scan the list and know who's protected.
          //   has_totp  → "ตั้งแล้ว" (เขียว, ปลอดภัย)
          //   mfa_required && !has_totp → "บังคับ – ยังไม่ตั้ง" (เหลือง, จะต้องตั้งตอน login)
          //   else      → "ปิด" (เทาอ่อน — ไม่บังคับ)
          const mfaBadge = u.has_totp
            ? { label: 'MFA ตั้งแล้ว', cls: 'bg-success/15 text-success', icon: 'check' }
            : u.mfa_required
              ? { label: 'บังคับ — ยังไม่ตั้ง', cls: 'bg-warning/15 text-warning', icon: 'alert' }
              : { label: 'MFA ปิด',     cls: 'bg-muted-soft/20 text-muted', icon: 'lock' };
          return (
            <div key={u.id} className="p-3.5 flex items-center gap-3 flex-wrap">
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate flex items-center gap-2 flex-wrap">
                  {u.email || <span className="text-muted-soft italic">ไม่มีอีเมล</span>}
                  {isMe && <span className="text-[10px] uppercase tracking-wider text-primary bg-primary/10 rounded px-1.5 py-0.5">คุณ</span>}
                  <span className={'text-[10px] inline-flex items-center gap-1 rounded px-1.5 py-0.5 ' + mfaBadge.cls}>
                    <Icon name={mfaBadge.icon} size={10}/>{mfaBadge.label}
                  </span>
                </div>
                <div className="text-[11px] text-muted-soft mt-0.5">
                  {u.last_sign_in_at
                    ? `เข้าระบบล่าสุด ${new Date(u.last_sign_in_at).toLocaleString('th-TH')}`
                    : 'ยังไม่เคยเข้าระบบ'}
                </div>
              </div>
              {/* "บังคับ MFA" toggle pill — tap to flip mfa_required.
                  Compact + tooltip-only label so the row stays scan-friendly. */}
              <button
                onClick={() => handleToggleMfaRequired(u)}
                disabled={busy}
                title={u.mfa_required ? 'ปิดการบังคับ MFA' : 'บังคับ MFA'}
                className={
                  'btn-ghost !py-1.5 !px-2 !text-xs inline-flex items-center gap-1 ' +
                  (u.mfa_required ? 'text-warning' : 'text-muted-soft hover:text-ink')
                }>
                <Icon name="lock" size={14}/>
                <span className="hidden sm:inline">{u.mfa_required ? 'บังคับ' : 'ไม่บังคับ'}</span>
              </button>
              {/* Reset MFA — only meaningful if user has actually set it up. */}
              <button
                onClick={() => handleResetMfa(u)}
                disabled={busy || !u.has_totp}
                title={u.has_totp ? 'รีเซ็ต MFA (ผู้ใช้จะตั้งใหม่ตอน login รอบหน้า)' : 'ผู้ใช้ยังไม่ได้ตั้ง MFA'}
                className="btn-ghost !p-2 text-muted hover:text-ink disabled:opacity-30">
                <Icon name="refresh" size={14}/>
              </button>
              <select className="input !py-1.5 !h-9 !w-auto !text-sm"
                disabled={busy}
                value={u.role || 'visitor'}
                onChange={e => handleChangeRole(u, e.target.value)}>
                {ROLE_OPTIONS.map(opt => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
              <button className="btn-ruby-premium btn-ruby-premium-icon"
                onClick={() => handleDelete(u)} disabled={busy || isMe}
                title={isMe ? 'ลบบัญชีตัวเองไม่ได้' : 'ลบผู้ใช้'}>
                {busy ? <span className="spinner"/> : <Icon name="trash" size={16}/>}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-4 text-[11px] text-muted-soft leading-relaxed">
        <strong>หมายเหตุ:</strong> การเปลี่ยน role ของผู้ใช้จะมีผลครั้งถัดไปที่ผู้ใช้คนนั้น sign in ใหม่ · ส่วนสิทธิ์ของแต่ละ role แก้ได้ในแท็บ "สิทธิ์ตามบทบาท"
      </div>
        </>
      )}
    </Modal>
  );
}

/* =========================================================
   MFA — TOTP enroll + challenge modals
   ----------------------------------------------------------
   - Enroll: shown when the user has `app_metadata.mfa_required === true`
     but has no verified TOTP factor yet. Generates a QR + secret, asks
     the user to scan with an authenticator app (Google Authenticator,
     1Password, Authy, ...), then verifies a 6-digit code to mark the
     factor as confirmed.
   - Challenge: shown on every login for users with a verified factor
     once their session is `aal1` (password only). Verifying upgrades
     the session to `aal2` for the rest of the SDK lifetime.
   Both modals are non-dismissable when "blocking" — the App shell
   renders them OVER the rest of the UI until satisfied, so the user
   cannot bypass the gate by hitting Escape.
========================================================= */
function TOTPEnrollModal({ open, onSuccess, onCancel }) {
  const toast = useToast();
  // Lazy-load enroll() so the QR is only generated when the modal
  // actually mounts. Returns: { id (factorId), totp: { qr_code, secret } }.
  const [factor, setFactor] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) { setFactor(null); setCode(''); setErr(''); return; }
    let cancelled = false;
    (async () => {
      // First, clean up any orphaned unverified factors from a previous
      // aborted enrollment — the API refuses to create a new TOTP factor
      // while an "unverified" one exists for the same user.
      try {
        const { data: list } = await sb.auth.mfa.listFactors();
        const stale = (list?.all ?? []).filter(f => f.factor_type === 'totp' && f.status !== 'verified');
        for (const f of stale) { try { await sb.auth.mfa.unenroll({ factorId: f.id }); } catch {} }
      } catch {}
      const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp' });
      if (cancelled) return;
      if (error) { setErr(error.message || 'enroll_failed'); return; }
      setFactor(data);
      setTimeout(() => inputRef.current?.focus(), 60);
    })();
    return () => { cancelled = true; };
  }, [open]);

  const verify = async () => {
    if (!factor) return;
    const clean = code.replace(/\D/g, '');
    if (clean.length !== 6) { setErr('กรอกรหัส 6 หลัก'); return; }
    setBusy(true); setErr('');
    try {
      const { data: ch, error: chErr } = await sb.auth.mfa.challenge({ factorId: factor.id });
      if (chErr) throw chErr;
      const { error: vErr } = await sb.auth.mfa.verify({
        factorId: factor.id, challengeId: ch.id, code: clean,
      });
      if (vErr) throw vErr;
      toast.push('ตั้ง MFA สำเร็จ', 'success');
      onSuccess?.();
    } catch (e) {
      setErr(e?.message || 'รหัสไม่ถูกต้อง');
      setCode('');
      setTimeout(() => inputRef.current?.focus(), 60);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={() => {}} title="ตั้งค่า MFA (จำเป็น)"
      footer={<>
        {onCancel && (
          <button className="btn-secondary" onClick={onCancel} disabled={busy}>
            ออกจากระบบ
          </button>
        )}
        <button className="btn-primary" onClick={verify} disabled={busy || !factor}>
          {busy ? <span className="spinner"/> : <Icon name="check" size={16}/>}
          ยืนยัน
        </button>
      </>}>
      <div className="space-y-4">
        <div className="text-sm text-muted leading-relaxed">
          เพื่อความปลอดภัย กรุณาเปิดแอป <strong>Google Authenticator</strong>,
          <strong> 1Password</strong> หรือ <strong>Authy</strong> บนมือถือ
          แล้วสแกน QR ด้านล่างเพื่อผูกบัญชี
        </div>
        {!factor && !err && (
          <div className="flex items-center justify-center py-8 text-muted gap-2">
            <span className="spinner"/> กำลังสร้าง QR…
          </div>
        )}
        {factor && (
          <div className="flex flex-col items-center gap-3">
            <div className="bg-surface-strong p-3 rounded-xl border hairline">
              {/* qr_code is an inline SVG data URL */}
              <img src={factor.totp.qr_code} alt="QR ตั้งค่า MFA" style={{width:200,height:200}}/>
            </div>
            <details className="text-xs text-muted-soft self-stretch">
              <summary className="cursor-pointer">สแกนไม่ได้? ใส่รหัสด้วยตัวเอง</summary>
              <div className="font-mono text-[11px] bg-surface-soft rounded px-2 py-1.5 mt-1.5 break-all select-all">
                {factor.totp.secret}
              </div>
            </details>
          </div>
        )}
        <div>
          <label className="text-xs uppercase tracking-wider text-muted font-medium">รหัส 6 หลักจากแอป</label>
          <input ref={inputRef} type="text" inputMode="numeric" maxLength={6}
            className="input mt-1 !h-12 text-center text-2xl tracking-[0.5em] font-mono"
            value={code} placeholder="••••••"
            onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            onKeyDown={e => { if (e.key === 'Enter' && code.length === 6) verify(); }}
            disabled={busy || !factor}/>
        </div>
        {err && (
          <div className="text-sm text-error bg-error/10 px-3 py-2 rounded-md flex items-center gap-2">
            <Icon name="alert" size={16}/>{err}
          </div>
        )}
      </div>
    </Modal>
  );
}

function TOTPChallengeModal({ open, onSuccess, onCancel }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // Lockout after 3 wrong attempts in a row — mirrors PinPromptModal.
  const [attempts, setAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);
  const inputRef = useRef(null);
  const [factorId, setFactorId] = useState(null);

  useEffect(() => {
    if (!open) { setCode(''); setErr(''); setAttempts(0); setLockUntil(0); setFactorId(null); return; }
    (async () => {
      const { data, error } = await sb.auth.mfa.listFactors();
      if (error) { setErr(error.message || 'list_factors_failed'); return; }
      // `totp` already filters to verified factors — exactly what we need.
      const totp = data?.totp?.[0];
      if (!totp) { setErr('ไม่พบ MFA factor — ติดต่อผู้ดูแล'); return; }
      setFactorId(totp.id);
      setTimeout(() => inputRef.current?.focus(), 60);
    })();
  }, [open]);

  const locked = Date.now() < lockUntil;

  const verify = async () => {
    if (!factorId || locked) return;
    const clean = code.replace(/\D/g, '');
    if (clean.length !== 6) { setErr('กรอกรหัส 6 หลัก'); return; }
    setBusy(true); setErr('');
    try {
      const { data: ch, error: chErr } = await sb.auth.mfa.challenge({ factorId });
      if (chErr) throw chErr;
      const { error: vErr } = await sb.auth.mfa.verify({
        factorId, challengeId: ch.id, code: clean,
      });
      if (vErr) throw vErr;
      onSuccess?.();
    } catch (e) {
      const next = attempts + 1;
      setAttempts(next);
      setCode('');
      if (next >= 3) {
        const until = Date.now() + 30_000;
        setLockUntil(until);
        setErr('ผิดเกินกำหนด — ลองใหม่ใน 30 วินาที');
      } else {
        setErr((e?.message || 'รหัสไม่ถูกต้อง') + ` (${next}/3)`);
      }
      setTimeout(() => inputRef.current?.focus(), 60);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={() => {}} title="ยืนยันรหัส MFA"
      footer={<>
        <button className="btn-secondary" onClick={onCancel} disabled={busy}>
          ออกจากระบบ
        </button>
        <button className="btn-primary" onClick={verify} disabled={busy || !factorId || locked}>
          {busy ? <span className="spinner"/> : <Icon name="check" size={16}/>}
          ยืนยัน
        </button>
      </>}>
      <div className="space-y-4">
        <div className="text-sm text-muted leading-relaxed">
          กรอกรหัส 6 หลักจากแอป Authenticator บนมือถือของคุณ
        </div>
        <div>
          <input ref={inputRef} type="text" inputMode="numeric" maxLength={6} autoFocus
            className="input !h-14 text-center text-3xl tracking-[0.5em] font-mono"
            value={code} placeholder="••••••"
            onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            onKeyDown={e => { if (e.key === 'Enter' && code.length === 6 && !locked) verify(); }}
            disabled={busy || locked}/>
        </div>
        {err && (
          <div className="text-sm text-error bg-error/10 px-3 py-2 rounded-md flex items-center gap-2">
            <Icon name="alert" size={16}/>{err}
          </div>
        )}
      </div>
    </Modal>
  );
}

/* =========================================================
   RECEIPT — 100mm thermal sticker layout
========================================================= */
// 'cash' kept for legacy bills that haven't been migrated; the dropdown no longer offers it.
const CHANNEL_LABELS = { store: 'หน้าร้าน', tiktok: 'TikTok', shopee: 'Shopee', lazada: 'Lazada', thaimart: 'Thaimart', facebook: 'Facebook' };

function Receipt({ order, items, shop, variant = 'receipt' }) {
  // 'abbr'        → ใบกำกับภาษีอย่างย่อ (ม.86/6) — default print for walk-in
  //                 customers. No buyer block required.
  // 'tax_invoice' → ใบกำกับภาษี/ใบเสร็จรับเงิน (legacy 100mm full-ish form
  //                 that still shows the buyer block when present).
  // 'receipt'     → plain ใบเสร็จรับเงิน (no tax-invoice wording).
  const isAbbr = variant === 'abbr';
  const isInvoice = variant === 'tax_invoice' || isAbbr;
  const exVat = Number(order.grand_total||0) - Number(order.vat_amount||0);
  // When ANY line has a display override, the receipt's own subtotal is
  // recomputed from the overridden values — so "รวมก่อนลด" matches what
  // the customer sees on each line. Bill-level discount line is then
  // (displayedSubtotal − grand_total), which collapses to zero when the
  // shopkeeper sets each override to absorb the discount manually.
  const displayedSubtotal = items.reduce((sum, it) => {
    if (it.display_unit_price != null) {
      return sum + Number(it.display_unit_price) * Number(it.quantity || 0);
    }
    return sum + applyDiscounts(
      it.unit_price, it.quantity,
      it.discount1_value, it.discount1_type,
      it.discount2_value, it.discount2_type
    );
  }, 0);
  const displayedDiscount = Math.max(0, displayedSubtotal - Number(order.grand_total||0));
  const totalQty = items.reduce((s, it) => s + Number(it.quantity || 0), 0);
  // มูลค่าที่ยกเว้น/ไม่มีภาษี — this POS sells only VAT-able goods, so it's
  // always 0.00; shown explicitly to match the standard Thai tax-invoice form.
  const exemptAmount = 0;
  return (
    <div className="receipt-100mm receipt-print r-theme-minimal">
      <div className="r-header">
        <div className="r-shop">{shop?.shop_name || 'TIMES'}</div>
        {/* Seller tax id + branch print on EVERY variant — the shop is
            VAT-registered, so its tax id belongs on every document it
            hands a customer (receipt or tax invoice alike). */}
        {shop?.shop_branch && <div className="r-addr">({shop.shop_branch})</div>}
        {shop?.shop_address && <div className="r-addr">{shop.shop_address}</div>}
        {shop?.shop_tax_id && <div className="r-addr">TAX:{shop.shop_tax_id}</div>}
        {!isAbbr && shop?.shop_phone && <div className="r-addr">โทร. {shop.shop_phone}</div>}
      </div>

      <hr className="r-double"/>
      <div className="r-title">{isAbbr ? 'RECEIPT' : isInvoice ? 'ใบกำกับภาษี / ใบเสร็จรับเงิน' : 'ใบเสร็จรับเงิน'}</div>
      {order.tax_invoice_no && <div className="r-row" style={{justifyContent:'center',fontWeight:700,letterSpacing:'0.04em'}}>{order.tax_invoice_no}</div>}
      <hr className="r-hr"/>

      <div className="r-meta">
        <div className="r-row"><span>เลขที่บิล</span><span>#{order.id}</span></div>
        <div className="r-row"><span>วันที่(คำสั่งซื้อ)</span><span>{fmtDateTime(order.sale_date)}</span></div>
        <div className="r-row"><span>Platform</span><span>{CHANNEL_LABELS[order.channel] || 'หน้าร้าน'}</span></div>
        <div className="r-row"><span>ชำระโดย</span><span>{PAYMENT_LABELS[order.payment_method]||'—'}</span></div>
      </div>

      {isInvoice && !isAbbr && (order.buyer_name || order.buyer_tax_id) && (<>
        <hr className="r-hr"/>
        <div className="r-bold">ผู้ซื้อ</div>
        {order.buyer_name && <div>{order.buyer_name}</div>}
        {order.buyer_tax_id && <div className="r-sm">เลขผู้เสียภาษี {order.buyer_tax_id}</div>}
        {order.buyer_branch && <div className="r-sm">({order.buyer_branch})</div>}
        {order.buyer_address && <div className="r-sm">{order.buyer_address}</div>}
      </>)}

      <hr className="r-hr"/>

      <div className="r-items">
        {items.map((it, idx) => {
          const hasOverride = it.display_unit_price != null;
          // Override semantics (per shop spec, see migration 009):
          //   - shown unit price = display_unit_price
          //   - per-line discounts are HIDDEN (the override is the
          //     "final per-unit price the customer sees")
          //   - line total = override × quantity (clean math)
          // Without override, render exactly as before.
          const shownUnit  = hasOverride ? Number(it.display_unit_price) : it.unit_price;
          const shownTotal = hasOverride
            ? shownUnit * Number(it.quantity || 0)
            : applyDiscounts(it.unit_price, it.quantity, it.discount1_value, it.discount1_type, it.discount2_value, it.discount2_type);
          return (
            <div key={it.id} className="r-item">
              <div className="r-name"><span className="r-idx">{idx+1}.</span> {it.product_name}</div>
              <div className="r-line">
                <span>{it.quantity} × {fmtTHB(shownUnit)}
                  {!hasOverride && it.discount1_value ? ` −${it.discount1_value}${it.discount1_type==='percent'?'%':'฿'}` : ''}
                  {!hasOverride && it.discount2_value ? ` −${it.discount2_value}${it.discount2_type==='percent'?'%':'฿'}` : ''}
                </span>
                <span>{fmtTHB(shownTotal)}</span>
              </div>
            </div>
          );
        })}
      </div>

      <hr className="r-hr"/>

      <div className="r-totals">
        <div className="r-row"><span>จำนวนรวม</span><span>{totalQty}</span></div>
        <div className="r-row"><span>รวมเป็นเงิน</span><span>{fmtTHB(displayedSubtotal)}</span></div>
        {displayedDiscount > 0 && (
          <div className="r-row"><span>ส่วนลด</span><span>−{fmtTHB(displayedDiscount)}</span></div>
        )}
        {displayedDiscount > 0 && (
          <div className="r-row"><span>จำนวนเงินหลังหักส่วนลด</span><span>{fmtTHB(order.grand_total)}</span></div>
        )}
        {/* แบบย่อ (ม.86/6): ไม่ต้องแตก VAT — แค่ยอดรวมที่รวมภาษีแล้ว + ข้อความกำกับ.
            ใบกำกับเต็มยังแตกฐาน/ภาษีตามแบบมาตรฐาน; ใบเสร็จธรรมดาคงเดิม. */}
        {isAbbr ? null : isInvoice ? (<>
          <div className="r-row"><span>มูลค่าที่ไม่มี/ยกเว้นภาษี</span><span>{fmtTHB(exemptAmount)}</span></div>
          <div className="r-row"><span>มูลค่าที่คำนวณภาษี</span><span>{fmtTHB(exVat)}</span></div>
          <div className="r-row"><span>ภาษีมูลค่าเพิ่ม {order.vat_rate}%</span><span>{fmtTHB(order.vat_amount)}</span></div>
        </>) : (Number(order.vat_amount)>0 && (<>
          <div className="r-row"><span>ก่อนหัก VAT {order.vat_rate}%</span><span>{fmtTHB(exVat)}</span></div>
          <div className="r-row"><span>VAT {order.vat_rate}%</span><span>{fmtTHB(order.vat_amount)}</span></div>
        </>))}
        <hr className="r-double"/>
        <div className="r-row r-grand"><span>รวมทั้งสิ้น</span><span>{fmtTHB(order.grand_total)}</span></div>
        {isInvoice && <div className="r-sm" style={{textAlign:'center',marginTop:'2px'}}>ราคารวมภาษีมูลค่าเพิ่ม {order.vat_rate}% แล้ว</div>}
      </div>

      {order.notes && (<>
        <hr className="r-hr"/>
        <div className="r-sm"><span className="r-bold">หมายเหตุ:</span> {order.notes}</div>
      </>)}

      <hr className="r-hr"/>
      <div className="r-claim-note">
        <div className="r-bold r-sm">กรณี คืน/เคลมสินค้า</div>
        <div className="r-sm">กรุณาแนบใบเสร็จกลับมาด้วยค่ะ</div>
      </div>

      <hr className="r-hr"/>
      <div className="r-footer">{shop?.receipt_footer || 'ขอบคุณที่ใช้บริการ'}</div>
    </div>
  );
}

/* =========================================================
   PURCHASE DOCUMENT — A4 (เอกสารซื้อ / ใบรับสินค้า)
   Built from a receive_order + items + the linked supplier. The shop is
   the BUYER (ผู้ซื้อ); the supplier is the SELLER (ผู้ขาย). Used as the
   shop's purchase record for ภ.พ.30 (ภาษีซื้อ). Reuses the .fulltax-a4
   layout + named @page so it shares the tax-invoice print pipeline.
========================================================= */
function PurchaseDocA4({ order, items, supplier, shop, copyLabel = 'ต้นฉบับ' }) {
  const grand = Number(order.total_value || 0);
  const vat = Number(order.vat_amount || 0);
  const exVat = grand - vat;
  const rows = items.map(it => ({
    ...it,
    shownTotal: applyDiscounts(it.unit_price, it.quantity, it.discount1_value, it.discount1_type, it.discount2_value, it.discount2_type),
  }));
  const subtotal = rows.reduce((s, r) => s + r.shownTotal, 0);
  // Supplier (seller) display — prefer the linked registry record, fall back
  // to the denormalized name/tax id stored on the receive order.
  const supName   = supplier?.business_name || order.supplier_name || '—';
  const supTax    = supplier?.tax_id || order.supplier_tax_id || '';
  const supAddr   = supplier ? `${supplier.address || ''}${supplier.postal_code ? ' ' + supplier.postal_code : ''}` : '';
  const supBranch = supplier ? (supplier.branch_type === 'branch' ? `สาขา ${supplier.branch_code || ''}` : 'สำนักงานใหญ่') : '';
  return (
    <div className={'fulltax-a4 purchasedoc-a4' + (copyLabel === 'สำเนา' ? ' is-copy' : '')}>
      <div className="ft-head">
        <div className="ft-seller">
          <div className="ft-shop">{shop?.shop_name || 'TIMES'}</div>
          {shop?.shop_branch && <div className="ft-line">({shop.shop_branch})</div>}
          {shop?.shop_address && <div className="ft-line">{shop.shop_address}</div>}
          <div className="ft-line">เลขประจำตัวผู้เสียภาษี {shop?.shop_tax_id || '-'}</div>
          {shop?.shop_phone && <div className="ft-line">โทร {shop.shop_phone}</div>}
        </div>
        <div className="ft-title">
          <div className="ft-title-main">เอกสารซื้อ</div>
          <div className="ft-title-sub">ใบรับสินค้า / PURCHASE</div>
          <div className="ft-copy-mark">({copyLabel})</div>
        </div>
      </div>

      <div className="ft-meta">
        <div className="ft-buyer">
          <div className="ft-meta-label">ผู้ขาย / ผู้จำหน่าย</div>
          <div className="ft-buyer-name">{supName}</div>
          {supAddr && <div className="ft-line">{supAddr}</div>}
          <div className="ft-line">
            {supTax ? `เลขประจำตัวผู้เสียภาษี ${supTax}` : ''}{supBranch ? `  (${supBranch})` : ''}
          </div>
        </div>
        <div className="ft-docinfo">
          <div className="ft-row"><span>เลขที่เอกสาร</span><b>{order.purchase_doc_no || '-'}</b></div>
          <div className="ft-row"><span>วันที่</span><span>{fmtDate(order.receive_date)}</span></div>
          {order.supplier_invoice_no && <div className="ft-row"><span>อ้างอิงบิลผู้ขาย</span><span>{order.supplier_invoice_no}</span></div>}
          <div className="ft-row"><span>อ้างอิงรับเข้า</span><span>#{order.id}</span></div>
        </div>
      </div>

      <table className="ft-table">
        <thead>
          <tr>
            <th className="ft-c-no">ลำดับ</th>
            <th className="ft-c-desc">รายการ</th>
            <th className="ft-c-qty">จำนวน</th>
            <th className="ft-c-price">ราคา/หน่วย</th>
            <th className="ft-c-amt">จำนวนเงิน</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td className="ft-c-no">{i+1}</td>
              <td className="ft-c-desc">{r.product_name}</td>
              <td className="ft-c-qty">{r.quantity} {r.unit || ''}</td>
              <td className="ft-c-price">{fmtTHB(r.unit_price)}</td>
              <td className="ft-c-amt">{fmtTHB(r.shownTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ft-bottom">
        <div className="ft-words">
          <div className="ft-meta-label">จำนวนเงิน (ตัวอักษร)</div>
          <div className="ft-words-val">{bahtText(grand)}</div>
          {order.notes && <div className="ft-note">หมายเหตุ: {order.notes}</div>}
        </div>
        <div className="ft-summary">
          <div className="ft-row"><span>รวมเป็นเงิน</span><span>{fmtTHB(subtotal)}</span></div>
          <div className="ft-row"><span>มูลค่าก่อนภาษี</span><span>{fmtTHB(exVat)}</span></div>
          <div className="ft-row"><span>ภาษีมูลค่าเพิ่ม {order.vat_rate||0}%</span><span>{fmtTHB(vat)}</span></div>
          <div className="ft-row ft-grand"><span>จำนวนเงินรวมทั้งสิ้น</span><span>{fmtTHB(grand)}</span></div>
        </div>
      </div>

      <div className="ft-signs">
        <div className="ft-sign"><div className="ft-sign-line"/>ผู้ส่งสินค้า / ผู้ขาย</div>
        <div className="ft-sign"><div className="ft-sign-line"/>ผู้รับสินค้า / ผู้ซื้อ</div>
      </div>
    </div>
  );
}

function PurchaseDocModal({ open, onClose, receiveId }) {
  const { shop } = useShop();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [supplier, setSupplier] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !receiveId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [oRes, iRes] = await Promise.all([
        sb.from('receive_orders').select('*').eq('id', receiveId).single(),
        sb.from('receive_order_items').select('*').eq('receive_order_id', receiveId).order('id'),
      ]);
      let sup = null;
      if (oRes.data?.supplier_id) {
        const sRes = await sb.from('suppliers').select('*').eq('id', oRes.data.supplier_id).single();
        sup = sRes.data || null;
      }
      if (!cancelled) {
        setOrder(oRes.data); setItems(iRes.data || []); setSupplier(sup);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, receiveId]);

  return (
    <Modal open={open} onClose={onClose} title="เอกสารซื้อ (A4)"
      footer={<>
        <button className="btn-secondary" onClick={onClose}>ปิด</button>
        <button className="btn-primary" onClick={()=>window.print()} disabled={!order}>
          <Icon name="receipt" size={16}/> พิมพ์
        </button>
      </>}>
      {loading && <div className="p-6 text-muted text-sm flex items-center gap-2"><span className="spinner"/>กำลังโหลด...</div>}
      {!loading && order && (
        <div>
          <div className="bg-surface-soft p-3 rounded-lg overflow-auto no-print">
            <div className="mx-auto bg-white shadow-sm" style={{width:'190mm', maxWidth:'100%'}}>
              <PurchaseDocA4 order={order} items={items} supplier={supplier} shop={shop}/>
            </div>
          </div>
          <div className="text-xs text-muted-soft mt-2 text-center no-print">ตัวอย่าง — กด "พิมพ์" เพื่อพิมพ์ลงกระดาษ A4</div>
        </div>
      )}
      {!loading && order && createPortal(
        <div className="fulltax-print-portal">
          {['ต้นฉบับ', 'สำเนา'].map((label) => (
            <PurchaseDocA4 key={label} order={order} items={items} supplier={supplier} shop={shop} copyLabel={label}/>
          ))}
        </div>,
        document.body
      )}
    </Modal>
  );
}

/* =========================================================
   CREDIT NOTE — A4 (ใบลดหนี้ขาย, ม.86/10)
   Issued by the shop (seller) to a customer for returned goods. Must
   reference the ORIGINAL tax invoice (number + date) and show the
   reduced value + VAT on the reduction separately.
========================================================= */
function CreditNoteA4({ order, items, origOrder, shop, copyLabel = 'ต้นฉบับ' }) {
  const rows = items.map(it => ({
    ...it,
    shownTotal: applyDiscounts(it.unit_price, it.quantity, it.discount1_value, it.discount1_type, it.discount2_value, it.discount2_type),
  }));
  const grand = Number(order.total_value || 0);            // reduced amount (VAT-inclusive)
  const vat = returnVatFromGross(grand);
  const exVat = grand - vat;
  const origGrand = Number(origOrder?.grand_total || 0);
  const correctGrand = Math.max(0, origGrand - grand);
  return (
    <div className={'fulltax-a4 creditnote-a4' + (copyLabel === 'สำเนา' ? ' is-copy' : '')}>
      <div className="ft-head">
        <div className="ft-seller">
          <div className="ft-shop">{shop?.shop_name || 'TIMES'}</div>
          {shop?.shop_branch && <div className="ft-line">({shop.shop_branch})</div>}
          {shop?.shop_address && <div className="ft-line">{shop.shop_address}</div>}
          <div className="ft-line">เลขประจำตัวผู้เสียภาษี {shop?.shop_tax_id || '-'}</div>
          {shop?.shop_phone && <div className="ft-line">โทร {shop.shop_phone}</div>}
        </div>
        <div className="ft-title">
          <div className="ft-title-main">ใบลดหนี้</div>
          <div className="ft-title-sub">CREDIT NOTE</div>
          <div className="ft-copy-mark">({copyLabel})</div>
        </div>
      </div>

      <div className="ft-meta">
        <div className="ft-buyer">
          <div className="ft-meta-label">ลูกค้า / ผู้ซื้อ</div>
          <div className="ft-buyer-name">{origOrder?.buyer_name || 'ลูกค้าทั่วไป'}</div>
          {origOrder?.buyer_address && <div className="ft-line">{origOrder.buyer_address}</div>}
          <div className="ft-line">
            {origOrder?.buyer_tax_id ? `เลขประจำตัวผู้เสียภาษี ${origOrder.buyer_tax_id}` : ''}
            {origOrder?.buyer_branch ? `  (${origOrder.buyer_branch})` : ''}
          </div>
        </div>
        <div className="ft-docinfo">
          <div className="ft-row"><span>เลขที่ใบลดหนี้</span><b>{order.credit_note_no || '-'}</b></div>
          <div className="ft-row"><span>วันที่</span><span>{fmtDate(order.credit_note_issued_at || order.return_date)}</span></div>
          <div className="ft-row"><span>อ้างอิงใบกำกับเลขที่</span><span>{origOrder?.tax_invoice_no || (order.original_sale_order_id ? `#${order.original_sale_order_id}` : '-')}</span></div>
          <div className="ft-row"><span>วันที่ใบกำกับเดิม</span><span>{origOrder?.sale_date ? fmtDate(origOrder.sale_date) : '-'}</span></div>
        </div>
      </div>

      <div className="ft-line" style={{margin:'2px 0 6px'}}>
        <b>เหตุผลการลดหนี้:</b> {order.return_reason || 'รับคืนสินค้า'}
      </div>

      <table className="ft-table">
        <thead>
          <tr>
            <th className="ft-c-no">ลำดับ</th>
            <th className="ft-c-desc">รายการที่รับคืน</th>
            <th className="ft-c-qty">จำนวน</th>
            <th className="ft-c-price">ราคา/หน่วย</th>
            <th className="ft-c-amt">จำนวนเงิน</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td className="ft-c-no">{i+1}</td>
              <td className="ft-c-desc">{r.product_name}</td>
              <td className="ft-c-qty">{r.quantity} {r.unit || ''}</td>
              <td className="ft-c-price">{fmtTHB(r.unit_price)}</td>
              <td className="ft-c-amt">{fmtTHB(r.shownTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ft-bottom">
        <div className="ft-words">
          <div className="ft-meta-label">จำนวนเงินที่ลดลง (ตัวอักษร)</div>
          <div className="ft-words-val">{bahtText(grand)}</div>
          <div className="ft-note" style={{marginTop:'8px'}}>
            มูลค่าตามใบกำกับเดิม {fmtTHB(origGrand)} · มูลค่าที่ถูกต้อง {fmtTHB(correctGrand)}
          </div>
        </div>
        <div className="ft-summary">
          <div className="ft-row"><span>มูลค่าที่ลดลง (ก่อน VAT)</span><span>{fmtTHB(exVat)}</span></div>
          <div className="ft-row"><span>ภาษีมูลค่าเพิ่ม {VAT_RATE_DEFAULT}%</span><span>{fmtTHB(vat)}</span></div>
          <div className="ft-row ft-grand"><span>รวมเงินที่ลดหนี้</span><span>{fmtTHB(grand)}</span></div>
        </div>
      </div>

      <div className="ft-signs">
        <div className="ft-sign"><div className="ft-sign-line"/>ผู้รับเงินคืน / ผู้ซื้อ</div>
        <div className="ft-sign"><div className="ft-sign-line"/>ผู้มีอำนาจ / ผู้ขาย</div>
      </div>
    </div>
  );
}

function CreditNoteModal({ open, onClose, returnId }) {
  const { shop } = useShop();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [origOrder, setOrigOrder] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !returnId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [oRes, iRes] = await Promise.all([
        sb.from('return_orders').select('*').eq('id', returnId).single(),
        sb.from('return_order_items').select('*').eq('return_order_id', returnId).order('id'),
      ]);
      let orig = null;
      if (oRes.data?.original_sale_order_id) {
        const sRes = await sb.from('sale_orders').select('*').eq('id', oRes.data.original_sale_order_id).single();
        orig = sRes.data || null;
      }
      if (!cancelled) {
        setOrder(oRes.data); setItems(iRes.data || []); setOrigOrder(orig);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, returnId]);

  return (
    <Modal open={open} onClose={onClose} title="ใบลดหนี้ (A4)"
      footer={<>
        <button className="btn-secondary" onClick={onClose}>ปิด</button>
        <button className="btn-primary" onClick={()=>window.print()} disabled={!order}>
          <Icon name="receipt" size={16}/> พิมพ์
        </button>
      </>}>
      {loading && <div className="p-6 text-muted text-sm flex items-center gap-2"><span className="spinner"/>กำลังโหลด...</div>}
      {!loading && order && (
        <div>
          <div className="bg-surface-soft p-3 rounded-lg overflow-auto no-print">
            <div className="mx-auto bg-white shadow-sm" style={{width:'190mm', maxWidth:'100%'}}>
              <CreditNoteA4 order={order} items={items} origOrder={origOrder} shop={shop}/>
            </div>
          </div>
          <div className="text-xs text-muted-soft mt-2 text-center no-print">ตัวอย่าง — กด "พิมพ์" เพื่อพิมพ์ลงกระดาษ A4</div>
        </div>
      )}
      {!loading && order && createPortal(
        <div className="fulltax-print-portal">
          {['ต้นฉบับ', 'สำเนา'].map((label) => (
            <CreditNoteA4 key={label} order={order} items={items} origOrder={origOrder} shop={shop} copyLabel={label}/>
          ))}
        </div>,
        document.body
      )}
    </Modal>
  );
}

/* =========================================================
   SUPPLIER CLAIM / RETURN-TO-SUPPLIER — A4 (ใบส่งคืนสินค้า / ใบลดหนี้ซื้อ)
   Issued by the shop (buyer) to a supplier (seller) when sending goods back.
   Reduces the shop's input VAT (ภาษีซื้อ) — shows up as a negative line in
   the ภ.พ.30 purchase report. Reuses the .fulltax-a4 print pipeline.
========================================================= */
function SupplierClaimA4({ order, items, shop, copyLabel = 'ต้นฉบับ' }) {
  const rows = items.map(it => ({
    ...it,
    shownTotal: applyDiscounts(it.unit_price, it.quantity, it.discount1_value, it.discount1_type, it.discount2_value, it.discount2_type),
  }));
  const grand = Number(order.total_value || 0);
  const vat = Number(order.vat_amount || 0);
  const exVat = grand - vat;
  const subtotal = rows.reduce((s, r) => s + r.shownTotal, 0);
  return (
    <div className={'fulltax-a4 supplierclaim-a4' + (copyLabel === 'สำเนา' ? ' is-copy' : '')}>
      <div className="ft-head">
        <div className="ft-seller">
          <div className="ft-shop">{shop?.shop_name || 'TIMES'}</div>
          {shop?.shop_branch && <div className="ft-line">({shop.shop_branch})</div>}
          {shop?.shop_address && <div className="ft-line">{shop.shop_address}</div>}
          <div className="ft-line">เลขประจำตัวผู้เสียภาษี {shop?.shop_tax_id || '-'}</div>
          {shop?.shop_phone && <div className="ft-line">โทร {shop.shop_phone}</div>}
        </div>
        <div className="ft-title">
          <div className="ft-title-main">ใบส่งคืนสินค้า</div>
          <div className="ft-title-sub">RETURN TO SUPPLIER</div>
          <div className="ft-copy-mark">({copyLabel})</div>
        </div>
      </div>

      <div className="ft-meta">
        <div className="ft-buyer">
          <div className="ft-meta-label">ผู้ขาย / ผู้รับคืน</div>
          <div className="ft-buyer-name">{order.supplier_name || '—'}</div>
          {order.supplier_invoice_no && (
            <div className="ft-line">อ้างอิงใบกำกับผู้ขาย {order.supplier_invoice_no}</div>
          )}
        </div>
        <div className="ft-docinfo">
          <div className="ft-row"><span>เลขที่เอกสาร</span><b>{order.claim_doc_no || '-'}</b></div>
          <div className="ft-row"><span>วันที่</span><span>{fmtDate(order.claim_date)}</span></div>
          <div className="ft-row"><span>อ้างอิงรายการ</span><span>#{order.id}</span></div>
        </div>
      </div>

      <div className="ft-line" style={{margin:'2px 0 6px'}}>
        <b>เหตุผลการส่งคืน:</b> {order.claim_reason || 'ส่งคืน/เคลมสินค้า'}
      </div>

      <table className="ft-table">
        <thead>
          <tr>
            <th className="ft-c-no">ลำดับ</th>
            <th className="ft-c-desc">รายการที่ส่งคืน</th>
            <th className="ft-c-qty">จำนวน</th>
            <th className="ft-c-price">ราคา/หน่วย</th>
            <th className="ft-c-amt">จำนวนเงิน</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td className="ft-c-no">{i+1}</td>
              <td className="ft-c-desc">{r.product_name}</td>
              <td className="ft-c-qty">{r.quantity} {r.unit || ''}</td>
              <td className="ft-c-price">{fmtTHB(r.unit_price)}</td>
              <td className="ft-c-amt">{fmtTHB(r.shownTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ft-bottom">
        <div className="ft-words">
          <div className="ft-meta-label">จำนวนเงิน (ตัวอักษร)</div>
          <div className="ft-words-val">{bahtText(grand)}</div>
          {order.notes && <div className="ft-note">หมายเหตุ: {order.notes}</div>}
        </div>
        <div className="ft-summary">
          <div className="ft-row"><span>รวมเป็นเงิน</span><span>{fmtTHB(subtotal)}</span></div>
          <div className="ft-row"><span>มูลค่าก่อนภาษี</span><span>{fmtTHB(exVat)}</span></div>
          <div className="ft-row"><span>ภาษีมูลค่าเพิ่ม {order.vat_rate || 0}%</span><span>{fmtTHB(vat)}</span></div>
          <div className="ft-row ft-grand"><span>จำนวนเงินรวมทั้งสิ้น</span><span>{fmtTHB(grand)}</span></div>
        </div>
      </div>

      <div className="ft-signs">
        <div className="ft-sign"><div className="ft-sign-line"/>ผู้ส่งคืน / ผู้ซื้อ</div>
        <div className="ft-sign"><div className="ft-sign-line"/>ผู้รับคืน / ผู้ขาย</div>
      </div>
    </div>
  );
}

function SupplierClaimModal({ open, onClose, claimId }) {
  const { shop } = useShop();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !claimId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [oRes, iRes] = await Promise.all([
        sb.from('supplier_claim_orders').select('*').eq('id', claimId).single(),
        sb.from('supplier_claim_order_items').select('*').eq('supplier_claim_order_id', claimId).order('id'),
      ]);
      if (!cancelled) {
        setOrder(oRes.data); setItems(iRes.data || []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, claimId]);

  return (
    <Modal open={open} onClose={onClose} title="ใบส่งคืนสินค้า (A4)"
      footer={<>
        <button className="btn-secondary" onClick={onClose}>ปิด</button>
        <button className="btn-primary" onClick={()=>window.print()} disabled={!order}>
          <Icon name="receipt" size={16}/> พิมพ์
        </button>
      </>}>
      {loading && <div className="p-6 text-muted text-sm flex items-center gap-2"><span className="spinner"/>กำลังโหลด...</div>}
      {!loading && order && (
        <div>
          <div className="bg-surface-soft p-3 rounded-lg overflow-auto no-print">
            <div className="mx-auto bg-white shadow-sm" style={{width:'190mm', maxWidth:'100%'}}>
              <SupplierClaimA4 order={order} items={items} shop={shop}/>
            </div>
          </div>
          <div className="text-xs text-muted-soft mt-2 text-center no-print">ตัวอย่าง — กด "พิมพ์" เพื่อพิมพ์ลงกระดาษ A4</div>
        </div>
      )}
      {!loading && order && createPortal(
        <div className="fulltax-print-portal">
          {['ต้นฉบับ', 'สำเนา'].map((label) => (
            <SupplierClaimA4 key={label} order={order} items={items} shop={shop} copyLabel={label}/>
          ))}
        </div>,
        document.body
      )}
    </Modal>
  );
}

/* =========================================================
   RECEIPT MODAL — preview + print
========================================================= */
// Receipt visual style is locked to 'minimal' (clean thin lines, mono
// numbers) AND paper width is locked to 100mm — the shop uses a single
// thermal sticker format. Classic/modern themes + 58/80mm variants were
// removed once these defaults were finalised; see git history if you
// need them back. The static `@page` rule lives in styles.legacy.css.

function ReceiptModal({ open, onClose, orderId, initialVariant }) {
  const { shop } = useShop();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  // 'receipt' | 'tax_invoice' (both 100mm thermal) | 'a4' (full A4 form)
  const [variant, setVariant] = useState('receipt');
  // For the A4 full tax invoice: which copies to print.
  // 'both' = ต้นฉบับ + สำเนา (2 pages) · 'original' · 'copy'
  const [copies, setCopies] = useState('both');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !orderId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [oRes, iRes] = await Promise.all([
        sb.from('sale_orders').select('*').eq('id', orderId).single(),
        sb.from('sale_order_items').select('*').eq('sale_order_id', orderId).order('id'),
      ]);
      if (!cancelled) {
        setOrder(oRes.data);
        setItems(iRes.data || []);
        // Default print for a normal sale = ใบกำกับภาษีอย่างย่อ (every bill
        // now carries a running tax-invoice number). Falls back to a plain
        // receipt only if somehow no number is present.
        setVariant(initialVariant || (oRes.data?.tax_invoice_no ? 'abbr' : 'receipt'));
        setCopies('both');
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, orderId, initialVariant]);

  const canTaxInvoice = !!(order?.tax_invoice_no || order?.buyer_name);
  const isA4 = variant === 'a4';
  // A4 copies to render in the print portal.
  const a4Copies = copies === 'both' ? ['ต้นฉบับ', 'สำเนา'] : copies === 'copy' ? ['สำเนา'] : ['ต้นฉบับ'];

  const TabBtn = ({ id, label }) => (
    <button type="button" onClick={()=>setVariant(id)}
      className={"flex-1 py-2 px-3 rounded-md text-sm font-medium border transition " + (variant===id ? "bg-primary text-on-primary border-primary" : "bg-surface-strong text-muted border-hairline hover:text-ink")}>
      {label}
    </button>
  );

  return (
    <Modal open={open} onClose={onClose} title="พิมพ์ใบเสร็จ / ใบกำกับภาษี"
      footer={<>
        <button className="btn-secondary" onClick={onClose}>ปิด</button>
        <button className="btn-primary" onClick={()=>window.print()} disabled={!order}>
          <Icon name="receipt" size={16}/> พิมพ์
        </button>
      </>}>
      {loading && <div className="p-6 text-muted text-sm flex items-center gap-2"><span className="spinner"/>กำลังโหลด...</div>}
      {!loading && order && (
        <div>
          <div className="flex gap-2 mb-3 no-print">
            {canTaxInvoice && <TabBtn id="abbr" label="อย่างย่อ 100mm" />}
            {canTaxInvoice && <TabBtn id="a4" label="เต็มรูป A4" />}
            <TabBtn id="receipt" label="ใบเสร็จรับเงิน" />
          </div>

          {isA4 && (
            <div className="flex gap-2 mb-3 no-print text-xs">
              {[['both','ต้นฉบับ + สำเนา'],['original','ต้นฉบับ'],['copy','สำเนา']].map(([id,label])=>(
                <button key={id} type="button" onClick={()=>setCopies(id)}
                  className={"flex-1 py-1.5 px-2 rounded-md font-medium border transition " + (copies===id ? "bg-primary/10 text-primary border-primary/30" : "bg-surface-strong text-muted border-hairline hover:text-ink")}>
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* On-screen preview. Wrapped in `no-print` so the modal copy
              doesn't compete with the portaled print copy below. */}
          <div className="bg-surface-soft p-3 rounded-lg overflow-auto no-print">
            {isA4 ? (
              <div className="mx-auto bg-white shadow-sm" style={{width:'190mm', maxWidth:'100%'}}>
                <FullTaxInvoiceA4 order={order} items={items} shop={shop} copyLabel={a4Copies[0]}/>
              </div>
            ) : (
              <div className="mx-auto" style={{width:'76mm'}}>
                <Receipt order={order} items={items} shop={shop} variant={variant}/>
              </div>
            )}
          </div>
          <div className="text-xs text-muted-soft mt-2 text-center no-print">
            {isA4 ? 'ตัวอย่าง — กด "พิมพ์" เพื่อพิมพ์ลงกระดาษ A4' : 'ตัวอย่าง — กด "พิมพ์" เพื่อส่งไปเครื่องพิมพ์สติ๊กเกอร์ความร้อน'}
          </div>
        </div>
      )}

      {/* Print portal: rendered as a direct child of <body>. Print CSS
          hides every other body child. The portal class differs by mode
          so the matching @page size (100mm vs A4) is applied. */}
      {!loading && order && createPortal(
        isA4 ? (
          <div className="fulltax-print-portal">
            {a4Copies.map((label) => (
              <FullTaxInvoiceA4 key={label} order={order} items={items} shop={shop} copyLabel={label}/>
            ))}
          </div>
        ) : (
          <div className="receipt-print-portal">
            <Receipt order={order} items={items} shop={shop} variant={variant}/>
          </div>
        ),
        document.body
      )}
    </Modal>
  );
}

/* =========================================================
   MOVEMENT HISTORY — list + detail/edit/void
   kind: 'receive' | 'claim' | 'return'
========================================================= */
const MOVEMENT_META = {
  receive: {
    title: 'ประวัติรับเข้า',
    table: 'receive_orders',
    itemTable: 'receive_order_items',
    itemFk: 'receive_order_id',
    dateField: 'receive_date',
    voidRpc: 'void_receive_order',
    showSupplier: true,
    showInvoice: true,
    showVat: true,
  },
  claim: {
    title: 'ประวัติส่งเคลม / คืนบริษัท',
    table: 'supplier_claim_orders',
    itemTable: 'supplier_claim_order_items',
    itemFk: 'supplier_claim_order_id',
    dateField: 'claim_date',
    voidRpc: 'void_supplier_claim',
    showSupplier: true,
    showInvoice: true,
    showClaimReason: true,
    showVat: true,
  },
  return: {
    title: 'ประวัติรับคืนจากลูกค้า',
    table: 'return_orders',
    itemTable: 'return_order_items',
    itemFk: 'return_order_id',
    dateField: 'return_date',
    voidRpc: 'void_return_order',
    showChannel: true,
    showOrigSale: true,
    showReturnReason: true,
  },
};

/* =========================================================
   SUPPLIERS — registry form + picker (ทะเบียนผู้จำหน่าย)
   Required (★): business_name, tax_id (10-13), address,
   postal_code, branch_type (+ branch_code when 'branch').
========================================================= */
const BANKS = [
  'ธ.กสิกรไทย', 'ธ.ไทยพาณิชย์', 'ธ.กรุงเทพ', 'ธ.กรุงไทย', 'ธ.กรุงศรีอยุธยา',
  'ธ.ทหารไทยธนชาต (ttb)', 'ธ.ออมสิน', 'ธ.ก.ส.', 'ธ.เกียรตินาคินภัทร',
  'ธ.ซีไอเอ็มบี ไทย', 'ธ.ยูโอบี', 'ธ.แลนด์ แอนด์ เฮ้าส์', 'ธ.อิสลามแห่งประเทศไทย', 'ธ.ทิสโก้',
];

const BLANK_SUPPLIER = {
  contact_type: 'juristic', location: 'th', contact_code: '',
  business_name: '', address: '', postal_code: '', tax_id: '',
  branch_type: 'head', branch_code: '', credit_days: '',
  contact_person: '', email: '', phone: '',
  bank_name: '', bank_account_name: '', bank_account_no: '',
  bank_branch_code: '', bank_branch_name: '', bank_account_type: '',
  notes: '',
};

// Which fields make a supplier valid to save. Returns a Set of missing keys.
function supplierMissing(d) {
  const m = new Set();
  if (!d.business_name?.trim()) m.add('business_name');
  if (!d.address?.trim()) m.add('address');
  if (!d.postal_code?.trim()) m.add('postal_code');
  const taxLen = (d.tax_id || '').replace(/\D/g, '').length;
  if (taxLen < 10 || taxLen > 13) m.add('tax_id');
  if (!d.branch_type) m.add('branch_type');
  if (d.branch_type === 'branch' && !d.branch_code?.trim()) m.add('branch_code');
  return m;
}

// Inline radio-pill group used throughout the supplier form.
function RadioPills({ value, onChange, options }) {
  return (
    <div className="flex gap-2 mt-1">
      {options.map(o => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)}
          className={"flex-1 py-2 px-3 rounded-lg text-sm font-medium border transition " +
            (value === o.v ? "pill-active" : "bg-surface-strong text-muted border-hairline hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SupplierFormModal({ open, onClose, supplier, onSaved }) {
  const toast = useToast();
  const [d, setD] = useState(BLANK_SUPPLIER);
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setD(supplier ? { ...BLANK_SUPPLIER, ...supplier,
      credit_days: supplier.credit_days ?? '',
      // normalise nulls → '' so inputs stay controlled
      contact_code: supplier.contact_code || '', branch_code: supplier.branch_code || '',
      contact_person: supplier.contact_person || '', email: supplier.email || '', phone: supplier.phone || '',
      bank_name: supplier.bank_name || '', bank_account_name: supplier.bank_account_name || '',
      bank_account_no: supplier.bank_account_no || '', bank_branch_code: supplier.bank_branch_code || '',
      bank_branch_name: supplier.bank_branch_name || '', bank_account_type: supplier.bank_account_type || '',
      notes: supplier.notes || '',
    } : { ...BLANK_SUPPLIER });
    setAttempted(false);
  }, [open, supplier]);

  const set = (k, v) => setD(s => ({ ...s, [k]: v }));
  const missing = supplierMissing(d);
  const errCls = (k) => (attempted && missing.has(k) ? ' field-error-glow' : '');

  const save = async () => {
    if (missing.size) { setAttempted(true); toast.push('กรอกข้อมูลที่จำเป็น (★) ให้ครบ', 'error'); return; }
    setBusy(true);
    const payload = {
      contact_type: d.contact_type, location: d.location,
      contact_code: d.contact_code?.trim() || null,
      business_name: d.business_name.trim(),
      address: d.address.trim(),
      postal_code: d.postal_code.trim(),
      tax_id: (d.tax_id || '').replace(/\D/g, ''),
      branch_type: d.branch_type,
      branch_code: d.branch_type === 'branch' ? (d.branch_code?.trim() || null) : null,
      credit_days: d.credit_days === '' ? 0 : Number(d.credit_days) || 0,
      contact_person: d.contact_person?.trim() || null,
      email: d.email?.trim() || null,
      phone: d.phone?.trim() || null,
      bank_name: d.bank_name?.trim() || null,
      bank_account_name: d.bank_account_name?.trim() || null,
      bank_account_no: d.bank_account_no?.trim() || null,
      bank_branch_code: d.bank_branch_code?.trim() || null,
      bank_branch_name: d.bank_branch_name?.trim() || null,
      bank_account_type: d.bank_account_type || null,
      notes: d.notes?.trim() || null,
    };
    const res = supplier?.id
      ? await sb.from('suppliers').update(payload).eq('id', supplier.id).select().single()
      : await sb.from('suppliers').insert(payload).select().single();
    setBusy(false);
    if (res.error) { toast.push('บันทึกไม่สำเร็จ: ' + mapError(res.error), 'error'); return; }
    toast.push(supplier?.id ? 'แก้ไขผู้จำหน่ายแล้ว' : 'เพิ่มผู้จำหน่ายแล้ว', 'success');
    onSaved?.(res.data);
  };

  const Lbl = ({ children, req }) => (
    <label className="text-xs uppercase tracking-wider text-muted">{children}{req && <span className="text-error"> *</span>}</label>
  );

  return (
    <Modal open={open} onClose={onClose} wide title={supplier?.id ? 'แก้ไขผู้จำหน่าย' : 'เพิ่มผู้จำหน่าย'}
      footer={<>
        <button className="btn-secondary" onClick={onClose}>ยกเลิก</button>
        <button className="btn-primary" onClick={save} disabled={busy}>
          {busy ? <span className="spinner"/> : <Icon name="check" size={16}/>} บันทึก
        </button>
      </>}>
      <div className="space-y-4">
        <div className="text-sm font-semibold text-primary">รายชื่อผู้ติดต่อ</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Lbl>ประเภทผู้ติดต่อ</Lbl>
            <RadioPills value={d.contact_type} onChange={v=>set('contact_type',v)}
              options={[{v:'juristic',label:'นิติบุคคล'},{v:'individual',label:'บุคคลธรรมดา'}]}/>
          </div>
          <div>
            <Lbl>ที่ตั้งธุรกิจ</Lbl>
            <RadioPills value={d.location} onChange={v=>set('location',v)}
              options={[{v:'th',label:'ไทย'},{v:'foreign',label:'ต่างประเทศ'}]}/>
          </div>
        </div>
        <div className={"rounded-xl" + errCls('business_name')}>
          <Lbl req>ชื่อธุรกิจ / ผู้ติดต่อ</Lbl>
          <input className="input mt-1" placeholder="เช่น บริษัท ซีเอ็มจี จำกัด" value={d.business_name} onChange={e=>set('business_name',e.target.value)}/>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className={"sm:col-span-2 rounded-xl" + errCls('address')}>
            <Lbl req>ที่อยู่</Lbl>
            <textarea className="input mt-1" rows="2" value={d.address} onChange={e=>set('address',e.target.value)}/>
          </div>
          <div className={"rounded-xl" + errCls('postal_code')}>
            <Lbl req>รหัสไปรษณีย์</Lbl>
            <input className="input mt-1 font-mono" inputMode="numeric" maxLength={5}
              value={d.postal_code} onChange={e=>set('postal_code',e.target.value.replace(/\D/g,'').slice(0,5))}/>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className={"rounded-xl" + errCls('tax_id')}>
            <Lbl req>เลขผู้เสียภาษี</Lbl>
            <input className="input mt-1 font-mono tabular-nums" inputMode="numeric" maxLength={13} placeholder="10 - 13 หลัก"
              value={d.tax_id} onChange={e=>set('tax_id',e.target.value.replace(/\D/g,'').slice(0,13))}/>
          </div>
          <div>
            <Lbl>รหัสผู้ติดต่อ</Lbl>
            <input className="input mt-1" placeholder="(ไม่บังคับ)" value={d.contact_code} onChange={e=>set('contact_code',e.target.value)}/>
          </div>
          <div>
            <Lbl>เครดิต (วัน)</Lbl>
            <input className="input mt-1 font-mono" inputMode="numeric" placeholder="0" value={d.credit_days}
              onChange={e=>set('credit_days',e.target.value.replace(/\D/g,'').slice(0,4))}/>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className={"rounded-xl" + errCls('branch_type')}>
            <Lbl req>สำนักงานใหญ่ / สาขา</Lbl>
            <RadioPills value={d.branch_type} onChange={v=>set('branch_type',v)}
              options={[{v:'head',label:'สำนักงานใหญ่'},{v:'branch',label:'สาขา'}]}/>
          </div>
          {d.branch_type === 'branch' && (
            <div className={"rounded-xl" + errCls('branch_code')}>
              <Lbl req>รหัสสาขา</Lbl>
              <input className="input mt-1 font-mono" placeholder="เช่น 00001" value={d.branch_code} onChange={e=>set('branch_code',e.target.value)}/>
            </div>
          )}
        </div>

        <div className="text-sm font-semibold text-primary pt-2 border-t hairline">รายละเอียดผู้ติดต่อ</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div><Lbl>ชื่อผู้ติดต่อ</Lbl><input className="input mt-1" value={d.contact_person} onChange={e=>set('contact_person',e.target.value)}/></div>
          <div><Lbl>อีเมล</Lbl><input className="input mt-1" type="email" value={d.email} onChange={e=>set('email',e.target.value)}/></div>
          <div><Lbl>เบอร์มือถือ</Lbl><input className="input mt-1 font-mono" inputMode="tel" value={d.phone} onChange={e=>set('phone',e.target.value)}/></div>
        </div>

        <div className="text-sm font-semibold text-primary pt-2 border-t hairline">ข้อมูลธนาคาร <span className="text-muted-soft text-xs font-normal normal-case">(ไม่บังคับ)</span></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Lbl>ธนาคาร</Lbl>
            <select className="input mt-1" value={d.bank_name} onChange={e=>set('bank_name',e.target.value)}>
              <option value="">— เลือกธนาคาร —</option>
              {BANKS.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div><Lbl>ชื่อบัญชี</Lbl><input className="input mt-1" value={d.bank_account_name} onChange={e=>set('bank_account_name',e.target.value)}/></div>
          <div><Lbl>เลขที่บัญชี</Lbl><input className="input mt-1 font-mono" inputMode="numeric" value={d.bank_account_no} onChange={e=>set('bank_account_no',e.target.value)}/></div>
          <div className="grid grid-cols-2 gap-2">
            <div><Lbl>รหัสสาขา</Lbl><input className="input mt-1 font-mono" value={d.bank_branch_code} onChange={e=>set('bank_branch_code',e.target.value)}/></div>
            <div><Lbl>ชื่อสาขา</Lbl><input className="input mt-1" value={d.bank_branch_name} onChange={e=>set('bank_branch_name',e.target.value)}/></div>
          </div>
          <div>
            <Lbl>ประเภทบัญชี</Lbl>
            <RadioPills value={d.bank_account_type} onChange={v=>set('bank_account_type', d.bank_account_type===v?'':v)}
              options={[{v:'savings',label:'ออมทรัพย์'},{v:'current',label:'กระแสรายวัน'}]}/>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function SupplierPickerModal({ open, onClose, onSelect }) {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null); // supplier row or null(new)

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await sb.from('suppliers').select('*').eq('is_active', true).order('business_name');
    setLoading(false);
    if (error) { toast.push('โหลดผู้จำหน่ายไม่ได้: ' + mapError(error), 'error'); return; }
    setRows(data || []);
  }, [toast]);

  useEffect(() => { if (open) { load(); setQ(''); } }, [open, load]);

  const filtered = rows.filter(r => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (r.business_name || '').toLowerCase().includes(s) || (r.tax_id || '').includes(s);
  });

  return (
    <Modal open={open} onClose={onClose} wide title="เลือกผู้จำหน่าย"
      footer={<>
        <button className="btn-secondary" onClick={onClose}>ปิด</button>
        <button className="btn-primary" onClick={()=>{ setEditing(null); setFormOpen(true); }}>
          <Icon name="plus" size={16}/> เพิ่มผู้จำหน่าย
        </button>
      </>}>
      <div className="space-y-3">
        <input className="input" placeholder="ค้นหาชื่อ / เลขผู้เสียภาษี" value={q} onChange={e=>setQ(e.target.value)} autoFocus/>
        {loading && <div className="p-4 text-sm text-muted flex items-center gap-2"><span className="spinner"/>กำลังโหลด...</div>}
        {!loading && filtered.length === 0 && (
          <div className="p-6 text-center text-sm text-muted-soft">ยังไม่มีผู้จำหน่าย — กด "เพิ่มผู้จำหน่าย"</div>
        )}
        <div className="space-y-1.5 max-h-[50vh] overflow-y-auto">
          {filtered.map(r => (
            <div key={r.id} className="flex items-center gap-2 p-3 rounded-lg border hairline hover:bg-surface-soft transition">
              <button type="button" className="flex-1 text-left min-w-0" onClick={()=>onSelect?.(r)}>
                <div className="font-medium truncate">{r.business_name}</div>
                <div className="text-xs text-muted-soft font-mono">
                  {r.tax_id || '—'} · {r.branch_type === 'branch' ? `สาขา ${r.branch_code || ''}` : 'สำนักงานใหญ่'}
                </div>
              </button>
              <button type="button" className="btn-ghost icon-btn-44 lg:!p-2 lg:!w-auto lg:!h-auto" title="แก้ไข"
                onClick={()=>{ setEditing(r); setFormOpen(true); }}>
                <Icon name="edit" size={16}/>
              </button>
            </div>
          ))}
        </div>
      </div>

      <SupplierFormModal open={formOpen} supplier={editing} onClose={()=>setFormOpen(false)}
        onSaved={(saved)=>{ setFormOpen(false); load(); onSelect?.(saved); }}/>
    </Modal>
  );
}

function MovementHistoryModal({ open, onClose, kind }) {
  const meta = MOVEMENT_META[kind];
  const toast = useToast();
  const [range, setRange] = useState(() => {
    const today = new Date();
    const ago = new Date(today); ago.setDate(today.getDate() - 30);
    return { from: dateISOBangkok(ago), to: dateISOBangkok(today) };
  });
  const [excludeVoided, setExcludeVoided] = useState(true);
  const [rows, setRows] = useState([]);
  // Quantity (pieces) per order, fetched separately from the items table —
  // the order header only carries `total_value`, not `total_qty`, so we
  // aggregate line-item quantities here. Drives both the per-row "X ชิ้น"
  // chip and the per-day subtotal in the day-grouped header.
  const [qtyByOrder, setQtyByOrder] = useState({});
  const [loading, setLoading] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancel = false;
    (async () => {
      setLoading(true);
      // Chunked: a busy month can produce > 1000 movements; the PostgREST
      // max-rows cap would otherwise silently truncate.
      const { data, error } = await fetchAll((from, to) => {
        let q = sb.from(meta.table).select('*')
          .gte(meta.dateField, startOfDayBangkok(range.from))
          .lte(meta.dateField, endOfDayBangkok(range.to))
          .order(meta.dateField, { ascending: false })
          .range(from, to);
        if (excludeVoided) q = q.is('voided_at', null);
        return q;
      });
      if (cancel) return;
      if (error) toast.push("โหลดไม่ได้: " + mapError(error), 'error');
      const orderRows = data || [];
      setRows(orderRows);

      // Second hop: sum up `quantity` per order so we can show
      // "X ชิ้น" inline + a daily piece total in the day header.
      const ids = orderRows.map(r => r.id);
      let qtyMap = {};
      if (ids.length) {
        const { data: itemsData } = await fetchAll((fromIdx, toIdx) =>
          sb.from(meta.itemTable)
            .select(`${meta.itemFk}, quantity`)
            .in(meta.itemFk, ids)
            .range(fromIdx, toIdx)
        );
        for (const it of itemsData || []) {
          const oid = it[meta.itemFk];
          qtyMap[oid] = (qtyMap[oid] || 0) + (Number(it.quantity) || 0);
        }
      }
      if (!cancel) { setQtyByOrder(qtyMap); setLoading(false); }
    })();
    return () => { cancel = true; };
  }, [open, range.from, range.to, excludeVoided, kind, reloadKey]);

  // Group orders by their Bangkok-local calendar date so the user gets a
  // running "วันที่ X · N บิล · M ชิ้น · ฿Y" header above each day's bills.
  // Voided rows are still rendered (when `excludeVoided` is off) but their
  // values are excluded from the day subtotal — matching how the cashier
  // expects to read the report.
  const grouped = useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      const raw = r[meta.dateField];
      const dKey = raw ? dateISOBangkok(new Date(raw)) : '';
      const bucket = map.get(dKey) || { date: dKey, orders: [], totalValue: 0, totalQty: 0, activeCount: 0 };
      const qty = qtyByOrder[r.id] || 0;
      bucket.orders.push({ ...r, _qty: qty });
      if (!r.voided_at) {
        bucket.totalValue += Number(r.total_value) || 0;
        bucket.totalQty   += qty;
        bucket.activeCount += 1;
      }
      map.set(dKey, bucket);
    }
    return Array.from(map.values()).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [rows, qtyByOrder, meta.dateField]);

  const refresh = useCallback(() => setReloadKey(k => k+1), []);

  return (
    <Modal open={open} onClose={onClose} wide title={meta.title}
      footer={<button className="btn-secondary" onClick={onClose}>ปิด</button>}>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label className="text-xs uppercase tracking-wider text-muted">ช่วงเวลา</label>
            <DatePicker mode="range" value={range} onChange={setRange} className="mt-1"/>
          </div>
          <label className="flex items-center gap-2 cursor-pointer select-none pb-2">
            <span className={"relative flex items-center justify-center w-5 h-5 rounded border transition-colors " + (excludeVoided?"bg-primary border-primary":"bg-surface-strong border-hairline")}>
              <input type="checkbox" className="sr-only" checked={excludeVoided} onChange={e=>setExcludeVoided(e.target.checked)} />
              {excludeVoided && <Icon name="check" size={13} className="text-white" strokeWidth={2.5}/>}
            </span>
            <span className="text-sm">ไม่รวมที่ยกเลิก</span>
          </label>
        </div>

        {loading && <div className="p-6 text-muted text-sm flex items-center gap-2"><span className="spinner"/>กำลังโหลด...</div>}
        {!loading && !rows.length && (
          <div className="p-8 text-center text-muted text-sm card-canvas">
            <Icon name="receipt" size={28} className="mx-auto mb-2 text-muted-soft"/>
            ไม่มีรายการในช่วงเวลานี้
          </div>
        )}
        {!loading && rows.length > 0 && (
          <div className="card-canvas overflow-hidden">
            {grouped.map(g => (
              <div key={g.date}>
                {/* Day header — sticky so the date label stays visible while
                    scrolling through a long day's worth of bills. Shows the
                    aggregate the cashier asked for: bill count, piece count,
                    and ฿ total (voided bills excluded from the totals). */}
                <div className="px-4 py-2.5 bg-surface-cream-strong/85 backdrop-blur border-b hairline flex items-center justify-between gap-3 sticky top-0 z-10">
                  <div className="text-sm font-medium text-ink">{fmtThaiDateShort(g.date)}</div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-muted-soft tabular-nums">
                      {g.activeCount} บิล · <span className="font-medium text-ink">{g.totalQty.toLocaleString('th-TH')}</span> ชิ้น
                    </span>
                    <span className="font-display text-sm tabular-nums text-ink">{fmtTHB(g.totalValue)}</span>
                  </div>
                </div>
                {g.orders.map(r => {
                  const voided = !!r.voided_at;
                  const refLabel = meta.showSupplier ? (r.supplier_name || '—')
                                 : meta.showChannel  ? (CHANNEL_LABELS[r.channel] || r.channel || '—')
                                 : '—';
                  return (
                    <div key={r.id}
                      className={"px-4 py-3 border-b hairline last:border-0 hover:bg-surface-strong/40 cursor-pointer flex items-center gap-3 transition-colors " + (voided ? "opacity-60" : "")}
                      onClick={()=>setDetailId(r.id)}>
                      <div className="flex-shrink-0 font-mono text-xs text-muted-soft w-16">#{r.id}</div>
                      <div className="min-w-0 flex-1">
                        <div className={"font-medium text-sm truncate flex items-center gap-1.5 " + (voided?"line-through":"")}>
                          <span className="truncate">{refLabel}</span>
                          {/* AI badge — receive bills imported via the CMG AI
                              bulk-scan flow. Lets the user audit which bills
                              came from OCR (and may need a second look) vs
                              hand-typed ones. */}
                          {kind === 'receive' && r.created_via === 'ai_cmg' && (
                            <span className="badge-pill !bg-primary/10 !text-primary !px-1.5 !py-0.5 text-[10px] font-semibold flex-shrink-0" title="นำเข้าด้วย AI">AI</span>
                          )}
                          {kind === 'receive' && r.created_via === 'json_cmg' && (
                            <span className="badge-pill !bg-accent/10 !text-accent !px-1.5 !py-0.5 text-[10px] font-semibold flex-shrink-0" title="นำเข้าจาก JSON">JSON</span>
                          )}
                          {kind === 'receive' && r.created_via === 'mcp' && (
                            <span className="badge-pill !bg-primary/10 !text-primary !px-1.5 !py-0.5 text-[10px] font-semibold flex-shrink-0" title="บันทึกโดย AI agent ผ่าน MCP">MCP</span>
                          )}
                        </div>
                        <div className="text-xs text-muted">{fmtThaiDateShort(r[meta.dateField])}{r.supplier_invoice_no ? ` · ${r.supplier_invoice_no}` : ''}</div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className={"font-medium tabular-nums text-sm " + (voided?"line-through text-muted":"")}>{fmtTHB(r.total_value)}</div>
                        <div className="text-[11px] text-muted-soft tabular-nums mt-0.5">
                          {(r._qty || 0).toLocaleString('th-TH')} ชิ้น
                        </div>
                        {/* Refund-only return — surfaces the "lost goods" state
                            in the history list at a glance, distinct from voids. */}
                        {kind==='return' && r.goods_returned === false && (
                          <span className="badge-pill !bg-warning/15 !text-[#8a6500] mt-0.5">ของหาย</span>
                        )}
                        {voided && <span className="badge-pill !bg-error/10 !text-error mt-0.5">ยกเลิก</span>}
                      </div>
                      <Icon name="chevron-r" size={16} className="text-muted-soft flex-shrink-0"/>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      <MovementDetailModal kind={kind} orderId={detailId}
        onClose={()=>setDetailId(null)} onChanged={refresh}/>
    </Modal>
  );
}

function MovementDetailModal({ kind, orderId, onClose, onChanged }) {
  const meta = MOVEMENT_META[kind];
  const toast = useToast();
  const askConfirm = useConfirm();
  const askPrompt = usePrompt();
  const { can } = usePerms();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [purchaseDocOpen, setPurchaseDocOpen] = useState(false);
  const [issuingDoc, setIssuingDoc] = useState(false);
  const [creditNoteOpen, setCreditNoteOpen] = useState(false);
  const [issuingCN, setIssuingCN] = useState(false);
  const [claimDocOpen, setClaimDocOpen] = useState(false);
  const [issuingClaimDoc, setIssuingClaimDoc] = useState(false);
  const [deletingLineId, setDeletingLineId] = useState(null);
  const [draftLines, setDraftLines] = useState(null);
  const voidLockRef = useRef(false);
  // Receive bills: full edit (header + lines) needs receive.edit; claim and
  // return bills only allow a header edit.
  const canFullReceiveEdit = kind === 'receive' && can('receive.edit');
  const canEditBill = kind === 'receive' ? canFullReceiveEdit
    : kind === 'claim' ? can('receive.claim_edit')
    : can('return.edit');
  const editLines = canFullReceiveEdit;
  const canVoid = can(kind === 'return' ? 'return.void' : 'receive.void');

  const reload = useCallback(async () => {
    if (!orderId) return;
    const [oRes, iRes] = await Promise.all([
      sb.from(meta.table).select('*').eq('id', orderId).single(),
      sb.from(meta.itemTable).select('*').eq(meta.itemFk, orderId).order('id'),
    ]);
    setOrder(oRes.data); setItems(iRes.data || []);
  }, [orderId, meta.table, meta.itemTable, meta.itemFk]);

  useEffect(() => {
    if (!orderId) { setOrder(null); setItems([]); setEditing(false); return; }
    let cancel = false;
    (async () => {
      setLoading(true);
      await reload();
      if (!cancel) setLoading(false);
    })();
    return () => { cancel = true; };
  }, [orderId, kind, reload]);

  const startEdit = () => {
    setDraft({ ...order });
    if (editLines) {
      setDraftLines(items.map((it) => ({
        key: 'ln-' + it.id,
        id: it.id,
        product_id: it.product_id,
        product_name: it.product_name,
        quantity: it.quantity,
        unit: it.unit,
        unit_price: Number(it.unit_price) || 0,
        discount1_value: it.discount1_value, discount1_type: it.discount1_type,
        discount2_value: it.discount2_value, discount2_type: it.discount2_type,
        _origQty: it.quantity,
        _origPrice: Number(it.unit_price) || 0,
      })));
    }
    setEditing(true);
  };
  const cancelEdit = () => { setEditing(false); setDraft(null); setDraftLines(null); };

  // Receive (super admin): header + lines in one server-side transaction,
  // stock follows, then TikTok gets the new POS stock for changed products.
  const saveReceiveEdit = async () => {
    const lines = draftLines || [];
    const bad = lines.find((l) => !l.product_id || !(Number(l.quantity) > 0) || !(Number(l.unit_price) >= 0) || l.unit_price === '');
    if (!lines.length) { toast.push('บิลต้องมีอย่างน้อย 1 รายการ — ถ้าจะลบทั้งบิลให้ใช้ยกเลิกบิล', 'error'); return; }
    if (bad) { toast.push(`ตรวจ "${bad.product_name}" — จำนวนต้องมากกว่า 0 และต้องมีราคา`, 'error'); return; }

    const origByPid = new Map();
    items.forEach((it) => origByPid.set(it.product_id, (origByPid.get(it.product_id) || 0) + Number(it.quantity || 0)));
    const newByPid = new Map();
    lines.forEach((l) => newByPid.set(l.product_id, (newByPid.get(l.product_id) || 0) + Number(l.quantity || 0)));
    const stockChanges = [...new Set([...origByPid.keys(), ...newByPid.keys()])]
      .map((pid) => ({ pid, delta: (newByPid.get(pid) || 0) - (origByPid.get(pid) || 0) }))
      .filter((c) => c.delta !== 0);

    const reason = await askPrompt({
      title: 'บันทึกการแก้ไขบิล',
      label: stockChanges.length
        ? `สต็อกจะถูกปรับ ${stockChanges.length} รุ่น และ sync ไป TikTok — เหตุผล (ไม่บังคับ)`
        : 'เหตุผล (ไม่บังคับ)',
      defaultValue: '', multiline: true, okLabel: 'บันทึก',
    });
    if (reason === null) return;

    setBusy(true);
    try {
      const header = {
        receive_date: draft.receive_date,
        supplier_name: draft.supplier_name ?? '',
        supplier_invoice_no: draft.supplier_invoice_no ?? '',
        supplier_tax_id: (draft.supplier_tax_id || '').toString().replace(/\D/g, '').slice(0, 13),
        notes: draft.notes ?? '',
      };
      const payloadLines = lines.map((l) => ({
        ...(l.id ? { id: l.id } : {}),
        product_id: l.product_id,
        quantity: Math.round(Number(l.quantity)),
        unit_price: Number(l.unit_price),
        unit: l.unit || 'เรือน',
        discount1_value: Number(l.discount1_value) || 0, discount1_type: l.discount1_type || null,
        discount2_value: Number(l.discount2_value) || 0, discount2_type: l.discount2_type || null,
      }));
      const { data, error } = await sb.rpc('edit_receive_order', {
        p_id: order.id, p_header: header, p_lines: payloadLines, p_reason: reason || null,
      });
      if (error) { toast.push('บันทึกไม่ได้: ' + mapError(error), 'error', { durationMs: 8000 }); return; }
      if (!data?.changed) {
        toast.push('ไม่มีอะไรเปลี่ยน', 'info');
      } else {
        const n = (data.stock_deltas || []).length;
        toast.push(n ? `แก้ไขบิลแล้ว · ปรับสต็อก ${n} รุ่น` : 'แก้ไขบิลแล้ว', 'success');
      }
      setEditing(false); setDraft(null); setDraftLines(null);
      await reload();
      onChanged?.();
      const changedIds = (data?.stock_deltas || []).map((d) => d.product_id);
      if (changedIds.length) {
        try {
          const res = await mirrorStockAfterManualAdjust({ auditId: order.id, productIds: changedIds, toast });
          if (res?.skipped && res.reason === 'not_connected') {
            toast.push('TikTok ยังไม่ได้เชื่อมต่อ — ปรับเฉพาะสต็อกร้าน', 'info');
          }
        } catch (e) {
          toast.push('Sync TikTok ไม่สำเร็จ: ' + mapError(e), 'error', { durationMs: 8000 });
        }
      }
    } finally { setBusy(false); }
  };

  const saveEdit = async () => {
    if (kind === 'receive') { await saveReceiveEdit(); return; }
    setBusy(true);
    const patch = { notes: draft.notes?.trim() || null };
    patch[meta.dateField] = draft[meta.dateField];
    if (meta.showSupplier)     patch.supplier_name = draft.supplier_name?.trim() || null;
    if (meta.showInvoice)      patch.supplier_invoice_no = draft.supplier_invoice_no?.trim() || null;
    if (kind==='receive')      patch.supplier_tax_id = (draft.supplier_tax_id||'').toString().replace(/\D/g,'').slice(0,13) || null;
    if (meta.showClaimReason)  patch.claim_reason = draft.claim_reason || null;
    if (meta.showChannel)      patch.channel = draft.channel || 'store';
    if (meta.showReturnReason) patch.return_reason = draft.return_reason || null;
    if (meta.showOrigSale) {
      const sid = parseInt(draft.original_sale_order_id, 10);
      patch.original_sale_order_id = Number.isFinite(sid) && sid>0 ? sid : null;
    }
    const { error } = await sb.from(meta.table).update(patch).eq('id', order.id);
    setBusy(false);
    if (error) { toast.push("บันทึกไม่ได้: " + mapError(error), 'error'); return; }
    toast.push("แก้ไขแล้ว", 'success');
    setOrder({ ...order, ...patch });
    setEditing(false);
    onChanged?.();
  };

  const voidIt = async () => {
    if (voidLockRef.current) return; // hard guard against double-click
    const reason = await askPrompt({
      title: "ยกเลิกรายการนี้",
      label: "เหตุผล (ไม่บังคับ)",
      defaultValue: "",
      multiline: true,
      okLabel: "ถัดไป",
      danger: true,
    });
    if (reason === null) return;
    const ok = await askConfirm({
      title: "ยืนยันการยกเลิก",
      message: "สต็อกจะถูกปรับกลับให้สอดคล้องอัตโนมัติ — ดำเนินการต่อ?",
      okLabel: "ยกเลิกรายการ",
      danger: true,
    });
    if (!ok) return;
    voidLockRef.current = true;
    setBusy(true);
    try {
      const { error } = await sb.rpc(meta.voidRpc, { p_id: order.id, p_reason: reason || null });
      if (error) { toast.push("ยกเลิกไม่ได้: " + mapError(error), 'error'); return; }
      toast.push("ยกเลิกแล้ว · สต็อกถูกปรับกลับ", 'success');
      setOrder({ ...order, voided_at: new Date().toISOString(), void_reason: reason || null });
      onChanged?.();
      if (kind === 'receive') {
        try {
          await runVoidMirrorWithFeedback({ toast, receiveOrderId: order.id });
        } catch (e) {
          toast.push('Mirror TikTok (void) ไม่สำเร็จ: ' + mapError(e), 'error', { durationMs: 8000 });
        }
      }
      if (kind === 'return' && order.goods_returned !== false) {
        try {
          const voidProductIds = (items || []).map(it => it.product_id).filter(Boolean);
          await runReturnVoidMirrorWithFeedback({
            toast,
            returnOrderId: order.id,
            productIds: voidProductIds.length ? voidProductIds : null,
          });
        } catch (e) {
          toast.push('Mirror TikTok (return void) ไม่สำเร็จ: ' + mapError(e), 'error', { durationMs: 8000 });
        }
      }
    } finally { setBusy(false); voidLockRef.current = false; }
  };

  // เปิดเอกสารซื้อ A4 — ถ้ายังไม่มีเลขเอกสารและเป็น admin ให้ออกเลขก่อน
  const openPurchaseDoc = async () => {
    if (!order) return;
    if (!order.purchase_doc_no && can('receive.docs')) {
      setIssuingDoc(true);
      const { data, error } = await sb.rpc('issue_purchase_doc_for_receive', { p_receive_id: order.id });
      setIssuingDoc(false);
      if (error) { toast.push('ออกเลขเอกสารไม่ได้: ' + mapError(error), 'error'); return; }
      setOrder(o => ({ ...o, ...data }));
      onChanged?.();
    }
    setPurchaseDocOpen(true);
  };

  // เปิดใบลดหนี้ A4 (return) — ออกเลขใบลดหนี้ก่อนถ้ายังไม่มี (admin)
  const openCreditNote = async () => {
    if (!order) return;
    if (!order.credit_note_no && can('return.credit_note')) {
      setIssuingCN(true);
      const { data, error } = await sb.rpc('issue_credit_note_for_return', { p_return_id: order.id });
      setIssuingCN(false);
      if (error) { toast.push('ออกเลขใบลดหนี้ไม่ได้: ' + mapError(error), 'error'); return; }
      setOrder(o => ({ ...o, ...data }));
      onChanged?.();
    }
    setCreditNoteOpen(true);
  };

  // เปิดใบส่งคืนสินค้า A4 (claim) — ออกเลขเอกสารก่อนถ้ายังไม่มี (admin)
  const openClaimDoc = async () => {
    if (!order) return;
    if (!order.claim_doc_no && can('receive.docs')) {
      setIssuingClaimDoc(true);
      const { data, error } = await sb.rpc('issue_claim_doc_for_claim', { p_claim_id: order.id });
      setIssuingClaimDoc(false);
      if (error) { toast.push('ออกเลขเอกสารไม่ได้: ' + mapError(error), 'error'); return; }
      setOrder(o => ({ ...o, ...data }));
      onChanged?.();
    }
    setClaimDocOpen(true);
  };

  // ลบรายการรับเข้าทีละบรรทัด (super admin) — ปรับสต็อก + ยอดบิลอัตโนมัติ
  const deleteReceiveLine = async (line) => {
    const reason = await askPrompt({
      title: `ลบรายการ: ${line.product_name}`,
      label: "เหตุผลการลบ (ไม่บังคับ)",
      defaultValue: "", multiline: true, okLabel: "ถัดไป", danger: true,
    });
    if (reason === null) return;
    const lastOne = items.length <= 1;
    const ok = await askConfirm({
      title: "ยืนยันการลบรายการ",
      message: lastOne
        ? "นี่เป็นรายการสุดท้ายในบิล — ลบแล้วบิลนี้จะถูกยกเลิกทั้งใบ และปรับสต็อกกลับอัตโนมัติ"
        : "สต็อกจะถูกปรับกลับ และยอดรวม/VAT ของบิลจะถูกคำนวณใหม่อัตโนมัติ — ดำเนินการต่อ?",
      okLabel: "ลบรายการ", danger: true,
    });
    if (!ok) return;
    setDeletingLineId(line.id);
    try {
      const { data, error } = await sb.rpc('delete_receive_line', { p_line_id: line.id, p_reason: reason || null });
      if (error) throw error;
      toast.push(data?.voided ? 'ลบรายการสุดท้าย · ยกเลิกบิลแล้ว' : 'ลบรายการแล้ว · ปรับสต็อก/ยอดบิลเรียบร้อย', 'success');
      try {
        await runVoidMirrorWithFeedback({
          toast,
          receiveOrderId: order.id,
          productIds: [line.product_id],
        });
      } catch (e) {
        toast.push('Mirror TikTok (void) ไม่สำเร็จ: ' + mapError(e), 'error', { durationMs: 8000 });
      }
      await reload();
      onChanged?.();
    } catch (e) {
      toast.push('ลบไม่สำเร็จ: ' + mapError(e), 'error');
    } finally { setDeletingLineId(null); }
  };

  const dateInput = editing ? isoFromTimestamptz(draft[meta.dateField]) || null : null;
  const isVoided = !!order?.voided_at;

  return (
    <>
    <Modal open={!!orderId} onClose={onClose} wide
      title={order ? `${meta.title.replace('ประวัติ','')} #${order.id}${isVoided?' · ยกเลิกแล้ว':''}` : ""}
      footer={<>
        {order && kind==='receive' && !isVoided && !editing && (
          <button className="btn-print-receipt" onClick={openPurchaseDoc} disabled={issuingDoc}>
            {issuingDoc ? <span className="spinner"/> : <Icon name="receipt" size={16}/>} พิมพ์เอกสารซื้อ
          </button>
        )}
        {order && kind==='return' && !isVoided && !editing && (
          <button className="btn-print-receipt" onClick={openCreditNote} disabled={issuingCN}>
            {issuingCN ? <span className="spinner"/> : <Icon name="receipt" size={16}/>} พิมพ์ใบลดหนี้
          </button>
        )}
        {order && kind==='claim' && !isVoided && !editing && (
          <button className="btn-print-receipt" onClick={openClaimDoc} disabled={issuingClaimDoc}>
            {issuingClaimDoc ? <span className="spinner"/> : <Icon name="receipt" size={16}/>} พิมพ์ใบส่งคืน
          </button>
        )}
        {order && !isVoided && !editing && canVoid && (
          <button className="btn-secondary !text-error hover:!bg-error/10" onClick={voidIt} disabled={busy}>
            <Icon name="trash" size={16}/> ยกเลิกบิลนี้
          </button>
        )}
        {order && !isVoided && !editing && canEditBill && (
          <button
            className="btn-secondary" onClick={startEdit} disabled={busy}
            title={editLines
              ? 'แก้ไขได้ทั้งบิล: ส่วนหัว จำนวน ราคา เพิ่ม/ลบรายการ — สต็อกและ TikTok ปรับตามอัตโนมัติ'
              : 'แก้ไขได้เฉพาะข้อมูลส่วนหัว (ไม่รวมรายการสินค้า) — ถ้าต้องแก้รายการ ให้ยกเลิกบิลแล้วทำใหม่'}
          >
            <Icon name="edit" size={16}/> {editLines ? 'แก้ไขบิล' : 'แก้ไข header'}
          </button>
        )}
        {editing && (<>
          <button className="btn-secondary" onClick={cancelEdit} disabled={busy}>ยกเลิก</button>
          <button className="btn-primary" onClick={saveEdit} disabled={busy}>
            {busy ? <span className="spinner"/> : <Icon name="check" size={16}/>} บันทึก
          </button>
        </>)}
        {!editing && <button className="btn-secondary" onClick={onClose}>ปิด</button>}
      </>}>
      {loading && <div className="p-6 text-muted text-sm flex items-center gap-2"><span className="spinner"/>กำลังโหลด...</div>}
      {!loading && order && (
        <div className="space-y-4">
          {isVoided && (
            <div className="p-3 rounded-md bg-error/10 text-error text-sm flex items-start gap-2">
              <Icon name="alert" size={16} className="mt-0.5 flex-shrink-0"/>
              <div>
                <div className="font-medium">บิลนี้ถูกยกเลิกแล้ว</div>
                <div className="text-xs mt-1">{fmtDateTime(order.voided_at)}{order.void_reason? ` · ${order.void_reason}`:''}</div>
              </div>
            </div>
          )}
          {/* Lost-goods (refund-only) banner. Read-only: changing this flag
              after save would create stock mismatch (no audit reversal path),
              so the banner clearly tells the user they must void+recreate
              if the original entry was wrong. */}
          {kind==='return' && order.goods_returned === false && (
            <div className="p-3 rounded-md bg-warning/15 text-[#8a6500] text-sm flex items-start gap-2">
              <Icon name="alert" size={16} className="mt-0.5 flex-shrink-0"/>
              <div>
                <div className="font-medium">เงินคืนอย่างเดียว — ของหาย/ไม่ได้รับสินค้าคืน</div>
                <div className="text-xs mt-1 leading-relaxed">
                  ใบนี้ไม่ได้บวก stock กลับ เพราะเป็นเคส platform คืนเงินแต่สินค้าหาย
                  · หากบันทึกผิดประเภท ต้อง<strong>ยกเลิกบิลแล้วทำใหม่</strong> (แก้ flag นี้ตรงๆ ไม่ได้เพราะจะทำให้ stock ไม่ตรง)
                </div>
              </div>
            </div>
          )}

          {/* Header fields — read or edit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs uppercase tracking-wider text-muted">วันที่</label>
              {editing ? (
                <DatePicker mode="single" value={dateInput} onChange={(v)=>setDraft(d=>({...d,[meta.dateField]: startOfDayBangkok(v)}))} className="mt-1"/>
              ) : (
                <div className="mt-1 text-sm">{fmtThaiDateShort(order[meta.dateField])}</div>
              )}
            </div>
            {meta.showChannel && (
              <div>
                <label className="text-xs uppercase tracking-wider text-muted">ช่องทาง</label>
                {editing ? (
                  <select className="input mt-1" value={draft.channel||'store'} onChange={e=>setDraft(d=>({...d, channel: e.target.value}))}>
                    {CHANNELS.map(c=><option key={c.v} value={c.v}>{c.label}</option>)}
                  </select>
                ) : (
                  <div className="mt-1 text-sm">{CHANNEL_LABELS[order.channel]||'—'}</div>
                )}
              </div>
            )}
            {meta.showSupplier && (
              <div className="sm:col-span-2">
                <label className="text-xs uppercase tracking-wider text-muted">{kind==='receive'?'ผู้ขาย / Supplier':'บริษัทที่ส่งคืน'}</label>
                {editing ? (
                  <div className="flex gap-2 mt-1.5 flex-wrap">
                    {SUPPLIERS.map(s => (
                      <button key={s} type="button" onClick={()=>setDraft(d=>({...d, supplier_name: s}))}
                        className={"py-2 px-3 rounded-lg text-sm font-medium border transition " + (draft.supplier_name===s ? "bg-primary text-on-primary border-primary" : "bg-surface-strong text-ink border-hairline hover:bg-surface-strong/80")}>
                        {s}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="mt-1 text-sm">{order.supplier_name||'—'}</div>
                )}
              </div>
            )}
            {meta.showInvoice && (
              <div className="sm:col-span-2">
                <label className="text-xs uppercase tracking-wider text-muted">{kind==='receive'?'เลขบิล':'เลขเอกสาร / Tracking'}</label>
                {editing ? (
                  <input className="input mt-1 font-mono" value={draft.supplier_invoice_no||""} onChange={e=>setDraft(d=>({...d, supplier_invoice_no: e.target.value}))} />
                ) : (
                  <div className="mt-1 text-sm font-mono">{order.supplier_invoice_no||'—'}</div>
                )}
              </div>
            )}
            {/* Supplier tax ID — receive bills only (column doesn't exist on
                supplier_claim_orders). Used for ภ.พ.30 รายงานภาษีซื้อ CSV. */}
            {kind==='receive' && (
              <div className="sm:col-span-2">
                <label className="text-xs uppercase tracking-wider text-muted">เลขประจำตัวผู้เสียภาษีของผู้ขาย <span className="text-muted-soft normal-case tracking-normal">(13 หลัก)</span></label>
                {editing ? (
                  <input className="input mt-1 font-mono tabular-nums" inputMode="numeric" maxLength={13}
                    placeholder="0-0000-00000-00-0"
                    value={draft.supplier_tax_id||""}
                    onChange={e=>setDraft(d=>({...d, supplier_tax_id: e.target.value.replace(/\D/g,'').slice(0,13)}))} />
                ) : (
                  <div className="mt-1 text-sm font-mono">{order.supplier_tax_id||'—'}</div>
                )}
              </div>
            )}
            {kind==='receive' && order.purchase_doc_no && (
              <div className="sm:col-span-2">
                <label className="text-xs uppercase tracking-wider text-muted">เลขที่เอกสารซื้อ</label>
                <div className="mt-1 text-sm font-mono font-semibold">{order.purchase_doc_no}</div>
              </div>
            )}
            {meta.showClaimReason && (
              <div className="sm:col-span-2">
                <label className="text-xs uppercase tracking-wider text-muted">เหตุผลที่ส่งคืน</label>
                {editing ? (
                  <select className="input mt-1" value={draft.claim_reason||""} onChange={e=>setDraft(d=>({...d, claim_reason: e.target.value}))}>
                    <option value="">— เลือก —</option>
                    {CLAIM_REASONS.map(r=><option key={r} value={r}>{r}</option>)}
                  </select>
                ) : (
                  <div className="mt-1 text-sm">{order.claim_reason||'—'}</div>
                )}
              </div>
            )}
            {meta.showOrigSale && (
              <div>
                <label className="text-xs uppercase tracking-wider text-muted">บิลขายต้นฉบับ</label>
                {editing ? (
                  <input className="input mt-1 font-mono" inputMode="numeric" value={draft.original_sale_order_id||""} onChange={e=>setDraft(d=>({...d, original_sale_order_id: e.target.value.replace(/\D/g,'')}))} />
                ) : (
                  <div className="mt-1 text-sm font-mono">{order.original_sale_order_id||'—'}</div>
                )}
              </div>
            )}
            {meta.showReturnReason && (
              <div>
                <label className="text-xs uppercase tracking-wider text-muted">เหตุผลที่คืน</label>
                {editing ? (
                  <select className="input mt-1" value={draft.return_reason||""} onChange={e=>setDraft(d=>({...d, return_reason: e.target.value}))}>
                    <option value="">— เลือก —</option>
                    {RETURN_REASONS.map(r=><option key={r} value={r}>{r}</option>)}
                  </select>
                ) : (
                  <div className="mt-1 text-sm">{order.return_reason||'—'}</div>
                )}
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="text-xs uppercase tracking-wider text-muted">หมายเหตุ</label>
              {editing ? (
                <textarea className="input mt-1" rows="2" value={draft.notes||""} onChange={e=>setDraft(d=>({...d, notes: e.target.value}))}/>
              ) : (
                <div className="mt-1 text-sm whitespace-pre-wrap">{order.notes||'—'}</div>
              )}
            </div>
          </div>

          {editing && !editLines && (
            <div className="text-xs text-muted-soft p-3 bg-surface-soft rounded-md">
              หมายเหตุ: แก้ได้เฉพาะข้อมูลส่วนหัว — ถ้าต้องแก้รายการสินค้า/จำนวน ให้กดยกเลิกบิลนี้แล้วบันทึกใหม่
            </div>
          )}

          {/* Items: editable for super admin on receive bills, else read-only */}
          {editing && editLines && draftLines ? (
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <div className="text-xs uppercase tracking-wider text-muted">รายการสินค้า ({draftLines.length})</div>
                <span className="text-xs px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                  กำลังแก้ไข · สต็อกและ TikTok ปรับตามเมื่อบันทึก
                </span>
              </div>
              <ReceiveLinesEditor
                lines={draftLines}
                onChange={setDraftLines}
                vatRate={Number(order.vat_rate) || 0}
                disabled={busy}
              />
            </div>
          ) : (
          <div>
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <div className="text-xs uppercase tracking-wider text-muted">รายการสินค้า ({items.length})</div>
              <span
                className="text-xs px-1.5 py-0.5 rounded-full bg-muted/15 text-muted-soft font-medium"
                title={canFullReceiveEdit ? "แก้จำนวน ราคา เพิ่ม/ลบรายการได้ผ่านปุ่มแก้ไขบิล" : "แก้ไขรายการ/จำนวนไม่ได้ — ต้องยกเลิกบิลแล้วทำใหม่"}
              >
                {canFullReceiveEdit ? 'กด "แก้ไขบิล" เพื่อแก้จำนวน/ราคา' : 'แก้ไขไม่ได้'}
              </span>
            </div>
            <div className="card-canvas overflow-hidden">
              {items.map(it => {
                const canDeleteLine = canFullReceiveEdit && !isVoided && !editing;
                return (
                <div key={it.id} className="px-4 py-2.5 border-b hairline last:border-0 flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm truncate">{it.product_name}</div>
                    <div className="text-xs text-muted">{it.quantity} {it.unit} × {fmtTHB(it.unit_price)}</div>
                  </div>
                  <div className="text-sm font-medium tabular-nums flex-shrink-0">
                    {fmtTHB(applyDiscounts(it.unit_price, it.quantity, it.discount1_value, it.discount1_type, it.discount2_value, it.discount2_type))}
                  </div>
                  {canDeleteLine && (
                    <button type="button" className="btn-ghost !p-1.5 !text-error flex-shrink-0" title="ลบรายการนี้ออกจากบิล"
                      disabled={deletingLineId===it.id} onClick={()=>deleteReceiveLine(it)}>
                      {deletingLineId===it.id ? <span className="spinner"/> : <Icon name="trash" size={15}/>}
                    </button>
                  )}
                </div>
                );
              })}
              <div className="px-4 py-3 bg-surface-cream-strong flex justify-between font-medium">
                <span>รวม</span>
                <span className="tabular-nums">{fmtTHB(order.total_value)}</span>
              </div>
            </div>
          </div>
          )}
        </div>
      )}
    </Modal>
    {kind==='receive' && (
      <PurchaseDocModal open={purchaseDocOpen} onClose={()=>setPurchaseDocOpen(false)} receiveId={order?.id}/>
    )}
    {kind==='return' && (
      <CreditNoteModal open={creditNoteOpen} onClose={()=>setCreditNoteOpen(false)} returnId={order?.id}/>
    )}
    {kind==='claim' && (
      <SupplierClaimModal open={claimDocOpen} onClose={()=>setClaimDocOpen(false)} claimId={order?.id}/>
    )}
    </>
  );
}

function LoginScreen() {
  const [email, setEmail] = useState(() => localStorage.getItem(LAST_EMAIL_KEY) || "");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(() => localStorage.getItem(REMEMBER_KEY) !== "false");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    setErr(""); setBusy(true);
    // Persist remember-me flag BEFORE signing in so authStorage routes tokens correctly
    localStorage.setItem(REMEMBER_KEY, remember ? "true" : "false");
    if (remember) localStorage.setItem(LAST_EMAIL_KEY, email);
    else          localStorage.removeItem(LAST_EMAIL_KEY);
    const { error } = await sb.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setErr(mapError(error, { context: 'login' }));
  };
  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas px-5">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center gap-3 mb-8 lg:mb-10">
          <AnimatedLogo size={68} mode="cycle" />
          <div style={{fontFamily:"'Jost', sans-serif", fontWeight:600}} className="text-3xl lg:text-4xl leading-none">TIMES</div>
        </div>
        <div className="card-canvas p-6 lg:p-8">
          <div className="text-xs uppercase tracking-[1.5px] text-muted font-medium">POS · ร้านนาฬิกา</div>
          <h1 className="font-display text-4xl lg:text-5xl mt-2 mb-6 text-ink">เข้าสู่ระบบ</h1>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="text-xs uppercase tracking-wider text-muted font-medium">อีเมล</label>
              <input type="email" autoFocus={!isMobileViewport()} inputMode="email" autoComplete="email" className="input mt-1" value={email} onChange={e=>setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="text-xs uppercase tracking-wider text-muted font-medium">รหัสผ่าน</label>
              <input type="password" autoComplete="current-password" className="input mt-1" value={password} onChange={e=>setPassword(e.target.value)} required />
            </div>

            <label className="flex items-center gap-3 cursor-pointer select-none py-1">
              <span className={"relative flex items-center justify-center w-5 h-5 rounded border transition-colors " + (remember?"bg-primary border-primary":"bg-surface-strong border-hairline hover:border-muted")}>
                <input type="checkbox" className="sr-only" checked={remember} onChange={e=>setRemember(e.target.checked)} />
                {remember && <Icon name="check" size={14} className="text-white" strokeWidth={2.5}/>}
              </span>
              <span className="text-sm text-ink">จดจำการเข้าสู่ระบบ</span>
              <span className="text-xs text-muted-soft ml-auto">{remember? "ค้างไว้":"ออกเมื่อปิดเบราว์เซอร์"}</span>
            </label>

            {err && <div className="text-sm text-error bg-error/10 px-3 py-2 rounded-md flex items-center gap-2"><Icon name="alert" size={16}/>{err}</div>}
            <button className="btn-primary w-full !py-3" disabled={busy}>
              {busy ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
            </button>
          </form>
        </div>
        <div className="text-center text-sm text-muted-soft mt-6 font-italic">"ทุกเรือนมีเรื่องราว"</div>
      </div>
    </div>
  );
}

/* =========================================================
   ROLE / RBAC
   - Source of truth: auth.users.raw_app_meta_data->>'app_role' (set by
     super_admin via the admin-users edge function, or directly via SQL).
   - Three roles:
       super_admin → full access + user management (yellow sidebar button)
       admin       → full access EXCEPT user management, Telegram settings,
                     paylater formula, and the "Anomalies" dashboard tab
       visitor     → read-only access to the products list (no editor)
   - DB enforces the admin/super_admin distinction via RLS — see
     supabase-migrations/005_user_roles.sql + 014_super_admin_role.sql.
     `is_admin()` returns true for BOTH admin and super_admin, so DB
     write policies don't need to change.
   - Client uses role only to hide / disable UI. Never trust the client
     gate alone.
========================================================= */
const getUserRole = (session) => {
  const r = session?.user?.app_metadata?.app_role;
  if (r === 'super_admin' || r === 'admin' || r === 'staff' || r === 'visitor') return r;
  // Legacy 'cashier' rows are migrated to 'visitor' in migration 014,
  // but defend against any session that still carries it.
  if (r === 'cashier') return 'visitor';
  return 'visitor';
};

const RoleCtx = React.createContext('visitor');
const useRole = () => React.useContext(RoleCtx);
// Fine-grained gates: usePerms() / useCan() from ./lib/perm-context.js.
// useRole() is only for the fixed super-admin areas (users, permissions).

// Nav config + role filter — extracted to ./lib/nav-config.js

const SUPPLIERS = ["CMG", "SEIKO TH", "ถ่าน", "สาย"];
const CLAIM_REASONS = ["ชำรุดจากโรงงาน", "ส่งผิดรุ่น", "ส่งผิดจำนวน", "ขายไม่ได้/คืนสต็อก", "อื่นๆ"];

/* =========================================================
   DESKTOP SIDEBAR
========================================================= */
function Sidebar({ view, setView, userEmail, onOpenSettings, onOpenUserManagement, onSidebarMouseEnter, onSidebarMouseLeave, onSidebarFocus, onSidebarBlur }) {
  const role = useRole();
  const { perms } = usePerms();
  const isSuperAdmin = role === 'super_admin';
  const items = navForRole(perms);
  const pendingTiktokCount = usePendingTikTokOrderCount();
  const [ecomExpanded, setEcomExpanded] = useState(() => isEcommerceView(view));

  useEffect(() => {
    if (isEcommerceView(view)) setEcomExpanded(true);
  }, [view]);

  // ─── Today's bill count (for the "ประวัติการขาย" badge) ───
  // Counts only active sale_orders dated today (Asia/Bangkok). Refreshes
  // via realtime on insert/update/delete to sale_orders, and a 60s
  // polling tick covers midnight rollover (so the badge resets to 0
  // shortly after 00:00 even on tabs that stay open overnight).
  const [todaySalesCount, setTodaySalesCount] = useState(null);
  const loadTodaySalesCount = useCallback(async () => {
    const today = todayISO();
    const { count, error } = await excludePendingTikTok(
      sb.from('sale_orders')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'active')
        .gte('sale_date', startOfDayBangkok(today))
        .lte('sale_date', endOfDayBangkok(today)),
    );
    if (!error) setTodaySalesCount(count ?? 0);
  }, []);
  useEffect(() => {
    loadTodaySalesCount();
    // 60s tick: cheap COUNT(*) HEAD request; doubles as midnight rollover
    // safety net for tabs that stay open across the day boundary.
    const t = setInterval(loadTodaySalesCount, 60_000);
    return () => clearInterval(t);
  }, [loadTodaySalesCount]);
  useRealtimeInvalidate(sb, ['sale_orders'], loadTodaySalesCount);
  // Short, human-readable role tag for the email footer line.
  const roleTag = ROLE_META[role]?.label ?? role;
  const roleColour = role === 'super_admin' ? 'text-gold-premium' : (ROLE_META[role]?.tone ?? 'text-muted-soft');
  return (
    <aside
      className="sidebar hidden lg:flex flex-col"
      onMouseEnter={onSidebarMouseEnter}
      onMouseLeave={onSidebarMouseLeave}
      onFocusCapture={onSidebarFocus}
      onBlurCapture={onSidebarBlur}
    >
      {/* Hidden SVG defs — one-shot linearGradient referenced by
          `.nav-item-ai > svg { stroke: url(#ai-icon-gradient) }` so
          AI-flagged nav icons inherit the merged scan+JSON mesh sweep
          (orange → red → blue → purple). userSpaceOnUse + viewBox
          coords (0–24) keeps the gradient spatially consistent across
          all icons regardless of their internal path shape. */}
      <svg width="0" height="0" aria-hidden="true" style={{position:'absolute'}}>
        <defs>
          <linearGradient id="ai-icon-gradient" gradientUnits="userSpaceOnUse"
                          x1="0" y1="0" x2="24" y2="24">
            <stop offset="0%"   stopColor="#fbbf24"/>
            <stop offset="18%"  stopColor="#f97316"/>
            <stop offset="38%"  stopColor="#dc2626"/>
            <stop offset="62%"  stopColor="#2563eb"/>
            <stop offset="82%"  stopColor="#1d4ed8"/>
            <stop offset="100%" stopColor="#7c3aed"/>
          </linearGradient>
          <linearGradient id="tiktok-coral-icon-gradient" gradientUnits="userSpaceOnUse"
                          x1="0" y1="0" x2="24" y2="24">
            <stop offset="0%"   stopColor="#ff6b9d"/>
            <stop offset="32%"  stopColor="#f42f68"/>
            <stop offset="62%"  stopColor="#e81e5a"/>
            <stop offset="100%" stopColor="#0cbfba"/>
          </linearGradient>
        </defs>
      </svg>
      <div className="sidebar-header px-6 py-6 flex items-center gap-3 border-b">
        <AnimatedLogo size={49} mode="interactive" />
        <div
          style={{fontFamily:"'Jost', sans-serif", fontWeight:600}}
          className="sidebar-expand-only text-2xl leading-none self-center"
        >
          TIMES
        </div>
      </div>
      <nav className="p-3 flex-1 overflow-y-auto" aria-label="เมนูหลัก">
        {items.map(it => {
          const allowed = canNavigate(perms, it);

          if (it.k === 'ecommerce') {
            const ecomActive = isEcommerceView(view);
            return (
              <div key={it.k} className="mb-0.5">
                <button
                  type="button"
                  disabled={!allowed}
                  className={
                    'nav-item w-full text-left bg-transparent ' +
                    (ecomActive && allowed ? 'active ' : '') +
                    (allowed ? '' : 'opacity-40 cursor-not-allowed')
                  }
                  onClick={allowed ? () => {
                    setEcomExpanded(v => !v);
                    if (!ecomActive) setView(ECOMMERCE_DEFAULT_VIEW);
                  } : undefined}
                  aria-expanded={ecomExpanded}
                >
                  <Icon name={it.icon} size={22} strokeWidth={ecomActive && allowed ? 2.1 : 1.85}/>
                  <span className="sidebar-expand-only flex-1 truncate">{it.labelLong || it.label}</span>
                  {allowed && (
                    <Icon
                      name="chevron-d"
                      size={14}
                      className={'sidebar-expand-only shrink-0 transition-transform ' + (ecomExpanded ? 'rotate-180' : '')}
                    />
                  )}
                  {!allowed && <Icon name="lock" size={13} className="sidebar-expand-only opacity-70 shrink-0"/>}
                </button>
                {ecomExpanded && allowed && (
                  <div className="sidebar-expand-only sidebar-subnav pl-3 ml-4 border-l hairline space-y-0.5 mt-0.5 mb-1">
                    {ECOMMERCE_PLATFORMS.map(p => {
                      const platActive = ecommercePlatformActive(view, p.k);
                      return (
                        <button
                          key={p.k}
                          type="button"
                          className={
                            'nav-item nav-sub w-full text-left bg-transparent text-sm !py-2 ' +
                            (platActive ? 'active !text-primary' : '')
                          }
                          onClick={() => setView(p.defaultView)}
                        >
                          <span className="flex items-center gap-2">
                            <EcommerceBrandIcon brand={p.brand} size={18}/>
                            {p.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return (
            <button
              key={it.k}
              type="button"
              disabled={!allowed}
              className={
                "nav-item w-full text-left bg-transparent " +
                (view===it.k && allowed ? "active " : "") +
                (it.ai ? "nav-item-ai " : "") +
                (it.k === 'pos' && pendingTiktokCount > 0 ? "nav-item-tiktok-pending " : "") +
                (allowed ? "" : "opacity-40 cursor-not-allowed")
              }
              onClick={allowed ? (()=>setView(it.k)) : undefined}
              aria-current={view===it.k ? 'page' : undefined}
              title={allowed ? undefined : 'ไม่มีสิทธิ์เข้าถึง'}
            >
              <Icon name={it.icon} size={22} strokeWidth={view===it.k && allowed ?2.1:1.85}/>
              <span className="sidebar-expand-only flex-1">
                {it.labelLong}
                {it.ai && <span className="ai-tab-badge ml-1.5 align-middle">AI</span>}
                {it.k === 'sales' && allowed && todaySalesCount > 0 && (
                  <span
                    className="nav-count-badge ml-1.5 align-middle"
                    title={`วันนี้ขายไปแล้ว ${todaySalesCount} บิล`}
                  >
                    {todaySalesCount > 99 ? '99+' : todaySalesCount}
                  </span>
                )}
              </span>
              {!allowed && <Icon name="lock" size={13} className="sidebar-expand-only opacity-70"/>}
            </button>
          );
        })}
      </nav>
      <div className="sidebar-footer p-4 border-t space-y-2">
        <UpdateLogButton />
        {/* User-management button — super_admin only. Reuses the yellow
            `.btn-settings-sidebar` style so it visually contrasts with
            the coral "การตั้งค่า" below and signals "privileged action". */}
        {isSuperAdmin && (
          <button className="btn-settings-sidebar" onClick={onOpenUserManagement}>
            <Icon name="crown" size={16}/> การตั้งค่า user
          </button>
        )}
        <button className="btn-app-settings-sidebar" onClick={onOpenSettings}>
          <Icon name="settings" size={16}/> การตั้งค่า
        </button>
        <div className="sidebar-expand-only sidebar-email text-xs truncate pt-1">
          {userEmail} <span className={roleColour}>· {roleTag}</span>
        </div>
        <button className="btn-danger-sidebar" onClick={()=>sb.auth.signOut()}>
          <Icon name="logout" size={16}/> ออกจากระบบ
        </button>
      </div>
    </aside>
  );
}

/* =========================================================
   MOBILE TOP BAR + BOTTOM TABS
========================================================= */
function MobileTopBar({ title, userEmail, onLogout, onOpenSettings, onOpenUserManagement, view, setView }) {
  const [openMenu, setOpenMenu] = useState(false);
  const [updateLogOpen, setUpdateLogOpen] = useState(false);
  const [updateLogClosing, setUpdateLogClosing] = useState(false);
  const toast = useToast();
  const role = useRole();
  const { can } = usePerms();
  const isSuperAdmin = role === 'super_admin';
  const roleTag = ROLE_META[role]?.label ?? role;
  const roleColour = role === 'super_admin' ? 'text-gold-premium' : (ROLE_META[role]?.tone ?? 'text-muted-soft');
  const drawerActive = view === 'dashboard' || view === 'return' || isEcommerceView(view);
  const { render: drawerRender, closing: drawerClosing } = useMountedToggle(openMenu, 220);

  const closeUpdateLog = useCallback(() => {
    if (updateLogClosing) return;
    setUpdateLogClosing(true);
    setTimeout(() => {
      setUpdateLogOpen(false);
      setUpdateLogClosing(false);
    }, 240);
  }, [updateLogClosing]);

  return (
    <>
    <header className="lg:hidden sticky top-0 z-40 mobile-topbar pt-safe">
      <div className="flex items-center justify-between gap-2 px-3 h-14 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <AnimatedLogo size={34} mode="interactive" />
          <div style={{fontFamily:"'Jost', sans-serif", fontWeight:600}} className="text-lg leading-none self-center shrink-0">TIMES</div>
          <div className="text-muted-soft shrink-0">·</div>
          <div className="text-sm text-muted mobile-topbar__title" title={title}>{title}</div>
        </div>
        <div className="mobile-topbar__actions">
          {view === 'pos' && can('view.pos') && <TikTokPosBadges toast={toast.push} />}
          {can('view.sales') && <PendingNetBell toast={toast.push} size={40} placement="header" />}
          <button
            type="button"
            className="btn-ghost icon-btn-44 !p-0 mobile-menu-btn"
            onClick={()=>setOpenMenu(true)}
            aria-label="เมนูเพิ่มเติม"
          >
            <Icon name="menu" size={22}/>
            {drawerActive && <span className="mobile-menu-btn__dot" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
    {drawerRender && (
      <div className={"lg:hidden fixed inset-0 z-[110] modal-overlay " + (drawerClosing?"overlay-out":"overlay-in")} onClick={()=>setOpenMenu(false)}>
        <div className={"absolute right-0 top-0 bottom-0 w-72 bg-canvas shadow-xl pt-safe " + (drawerClosing?"drawer-out":"drawer-in")} onClick={e=>e.stopPropagation()}>
          <div className="px-5 py-4 border-b hairline flex items-center justify-between">
            <div className="font-display text-xl">เมนู</div>
            <button className="btn-ghost !p-2" onClick={()=>setOpenMenu(false)} aria-label="ปิดเมนู"><Icon name="x" size={20}/></button>
          </div>
          <div className="p-4 space-y-5 overflow-y-auto max-h-[calc(100vh-4rem)]">
            {can('view.return') && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted mb-2">รับคืน</div>
                  <div className="mobile-drawer-nav">
                    <button
                      type="button"
                      className={'mobile-drawer-item ' + (view === 'return' ? 'active' : '')}
                      onClick={() => { setView('return'); setOpenMenu(false); }}
                    >
                      <Icon name="arrow-down" size={18} className="shrink-0 mt-0.5"/>
                      <span className="min-w-0">
                        <span className="block font-medium">รับคืนจากลูกค้า</span>
                        <span className="mobile-drawer-item__hint">รับของคืน · ใบลดหนี้</span>
                      </span>
                    </button>
                  </div>
                </div>
            )}
            {can('view.dashboard') && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted mb-2">รายงาน</div>
                  <div className="mobile-drawer-nav">
                    <button
                      type="button"
                      className={'mobile-drawer-item ' + (view === 'dashboard' ? 'active' : '')}
                      onClick={() => { setView('dashboard'); setOpenMenu(false); }}
                    >
                      <Icon name="dashboard" size={18} className="shrink-0 mt-0.5"/>
                      <span className="min-w-0">
                        <span className="block font-medium">ภาพรวม</span>
                        <span className="mobile-drawer-item__hint">แดชบอร์ด · กำไร · VAT</span>
                      </span>
                    </button>
                  </div>
                </div>
            )}
            {can('view.ecommerce') && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted mb-2">E-Commerce</div>
                  <div className="mobile-drawer-nav">
                    {ECOMMERCE_PLATFORMS.map(p => (
                      <button
                        key={p.k}
                        type="button"
                        className={'mobile-drawer-item ' + (ecommercePlatformActive(view, p.k) ? 'active' : '')}
                        onClick={() => { setView(p.defaultView); setOpenMenu(false); }}
                      >
                        <EcommerceBrandIcon brand={p.brand} size={20}/>
                        <span className="min-w-0">
                          <span className="block font-medium">{p.label}</span>
                          {p.k === 'tiktok' && (
                            <span className="mobile-drawer-item__hint">ออเดอร์ · ใบกำกับ · คืนสินค้า</span>
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
            )}
            <div>
              <div className="text-xs uppercase tracking-wider text-muted mb-2">ระบบ</div>
              <div className="space-y-2">
                {isSuperAdmin && (
                  <button className="btn-settings-sidebar w-full" onClick={()=>{ setOpenMenu(false); onOpenUserManagement?.(); }}>
                    <Icon name="crown" size={16}/> การตั้งค่า user
                  </button>
                )}
                <UpdateLogButton
                  controlled
                  onOpenRequest={() => setUpdateLogOpen(true)}
                  onDone={() => setOpenMenu(false)}
                />
                <button className="btn-app-settings-sidebar w-full" onClick={()=>{ setOpenMenu(false); onOpenSettings?.(); }}>
                  <Icon name="settings" size={16}/> การตั้งค่า
                </button>
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-muted mb-2">บัญชี</div>
              <div className="text-sm text-ink truncate mb-3">
                {userEmail} <span className={roleColour}>· {roleTag}</span>
              </div>
              <button className="btn-danger-sidebar w-full" onClick={onLogout}>
                <Icon name="logout" size={16}/> ออกจากระบบ
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
    {updateLogOpen && (
      <UpdateLogModal
        open={updateLogOpen}
        closing={updateLogClosing}
        onClose={closeUpdateLog}
      />
    )}
    </>
  );
}

// Phase 5 redesign: floating pill bar with a center FAB ("ขาย").
// - Tabs sit in two halves around the FAB (admin: 2-FAB-2 — สินค้า /
//   ราคาลูกค้า | ขาย | ประวัติ / รับเข้า). รับคืน lives in the hamburger
//   drawer with ภาพรวม + E-Commerce so the bar stays 4 slots, not 5.
// - FAB doubles as an offline-queue indicator: a red badge with the pending
//   sale count appears whenever `onQueueChange` reports >0 queued items.
function MobileTabBar({ view, setView }) {
  const { perms } = usePerms();
  const all = navForRole(perms);
  const posItem = all.find(it => it.k === 'pos');
  const others  = all.filter(it => it.k !== 'pos' && it.k !== 'dashboard' && it.k !== 'pnl' && it.k !== 'ecommerce' && it.k !== 'return');
  const visibleOthers = others.filter(it => canNavigate(perms, it));
  const leftCount = Math.floor(visibleOthers.length / 2);
  const left  = visibleOthers.slice(0, leftCount);
  const right = visibleOthers.slice(leftCount);

  const [queued, setQueued] = useState(0);
  const [todaySalesCount, setTodaySalesCount] = useState(null);
  const loadTodaySalesCount = useCallback(async () => {
    const today = todayISO();
    const { count, error } = await excludePendingTikTok(
      sb.from('sale_orders')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'active')
        .gte('sale_date', startOfDayBangkok(today))
        .lte('sale_date', endOfDayBangkok(today)),
    );
    if (!error) setTodaySalesCount(count ?? 0);
  }, []);
  useEffect(() => {
    if (!canNavigate(perms, { perm: 'view.sales' })) return;
    loadTodaySalesCount();
    const t = setInterval(loadTodaySalesCount, 60_000);
    return () => clearInterval(t);
  }, [loadTodaySalesCount, perms]);
  useRealtimeInvalidate(sb, ['sale_orders'], loadTodaySalesCount);

  useEffect(() => {
    const off = onQueueChange?.(setQueued);
    return () => off?.();
  }, []);

  const renderTab = (it) => {
    const allowed = canNavigate(perms, it);
    if (!allowed) return null;
    const salesBadge = it.k === 'sales' && todaySalesCount > 0;
    return (
      <div key={it.k} className="mobile-tab-btn-wrap">
        <button
          type="button"
          className={'tab-btn pressable w-full ' + (view===it.k ? 'active ' : '')}
          onClick={()=>setView(it.k)}
          aria-label={it.label}
          aria-current={view===it.k ? 'page' : undefined}
          title={it.label}
        >
          <Icon name={it.icon} size={20} strokeWidth={view===it.k ? 2.2 : 1.8}/>
          <span className="tab-label">{it.label}</span>
        </button>
        {salesBadge && (
          <span className="nav-count-badge mobile-tab-count" title={`วันนี้ขายไปแล้ว ${todaySalesCount} บิล`}>
            {todaySalesCount > 99 ? '99+' : todaySalesCount}
          </span>
        )}
      </div>
    );
  };

  const posAllowed = posItem ? canNavigate(perms, posItem) : false;

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 mobile-tabbar-wrap" role="navigation" aria-label="หลัก">
      <div className="mobile-tabbar">
        {left.map(renderTab)}
        {posItem && posAllowed && (
          <button
            type="button"
            className={
              'mobile-fab ' +
              (view==='pos' ? 'active ' : '') +
              (queued>0 ? 'has-queue ' : '')
            }
            onClick={()=>setView('pos')}
            aria-label={posItem.labelLong || posItem.label}
            aria-current={view==='pos' ? 'page' : undefined}
            title={posItem.labelLong || posItem.label}
          >
            <Icon name="cart" size={28} strokeWidth={2.4}/>
            {queued > 0 && (
              <span className="fab-badge" aria-label={`มี ${queued} บิลรอ sync`}>{queued > 99 ? '99+' : queued}</span>
            )}
          </button>
        )}
        {right.map(renderTab)}
      </div>
    </nav>
  );
}

/* =========================================================
   PAGE HEADER (desktop)
========================================================= */
function PageHeader({ title, subtitle, right, farRight }) {
  // `subtitle` is kept in the signature for API compatibility with the
  // call-sites that still pass it (POS / Inventory / Sales History) but
  // is no longer rendered — the Thai title alone is enough, and the
  // English kicker made the header feel top-heavy.
  void subtitle;
  return (
    <header className="hidden lg:flex px-10 pt-8 pb-6 items-end justify-between border-b hairline">
      <div>
        {/* Right slot sits beside the h1 specifically and is vertically
            centred against the title so a count badge feels anchored
            to the heading. */}
        <div className="flex items-center gap-4">
          <h1 className="font-display text-5xl leading-tight text-ink">{title}</h1>
          {right}
        </div>
      </div>
      {/* Far right slot — for global widgets like PendingNetBell */}
      {farRight}
    </header>
  );
}

// Glowing red cart-count badge shown next to the POS page title. Pulses
// continuously while visible so the cashier always has a peripheral cue
// for how many units are pending checkout. Hidden entirely when empty;
// caps at "99+" to keep the layout tight.
function CartGlowBadge({ count }) {
  if (!count) return null;
  const display = count >= 100 ? '99+' : count;
  return (
    <div className="cart-glow-badge" aria-label={`ในตะกร้า ${count} ชิ้น`}>
      <span className="tabular-nums">{display}</span>
    </div>
  );
}

/* =========================================================
   POS VIEW
========================================================= */
// Per-cart-line "display price" override — shows a different price on
// the printed receipt without touching the actual unit_price (so cost,
// profit, stock, VAT, and grand_total stay correct). See migration 009.
// Visually prominent — sits under the line total on the right side of
// the cart row (the cashier's eye is already on the price column when
// adjusting receipt-only display prices). Filled primary chip with
// border + shadow so it doesn't disappear against the glass-soft card
// background.
function DisplayPriceButton({ open, hasDisp, onClick }) {
  return (
    <button
      type="button"
      className={"inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition shadow-sm whitespace-nowrap " + (
        open
          ? "bg-primary text-on-primary border-primary"
          : hasDisp
            ? "bg-primary/15 text-primary border-primary/40 hover:bg-primary/25"
            : "bg-surface-strong text-primary border-primary/50 hover:bg-primary/10 hover:border-primary"
      )}
      onClick={onClick}
      aria-expanded={open}
    >
      <Icon name="edit" size={12}/>
      <span>{hasDisp ? 'แก้ราคาในบิล' : 'ราคาในบิล'}</span>
    </button>
  );
}

function DisplayPricePanel({ line, onApply, onClear }) {
  const [val, setVal] = useState(
    line.display_unit_price != null ? String(line.display_unit_price) : ""
  );
  const apply = () => {
    const n = Number(val);
    if (!val || !isFinite(n) || n < 0) return;
    onApply(roundMoney(n));
  };
  return (
    <div className="mt-2 p-2.5 rounded-lg bg-primary/5 border border-primary/15 fade-in">
      <div className="text-[11px] text-muted-soft mb-1.5">
        ราคานี้จะแสดงในใบเสร็จลูกค้าแทน <span className="tabular-nums">{fmtTHB(line.unit_price)}</span> · ราคาจริงไม่เปลี่ยน · ไม่กระทบกำไร / สต็อก
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          inputMode="decimal"
          autoFocus
          className="input !h-8 !rounded-lg !py-1 !text-xs flex-1"
          placeholder="ราคาที่จะแสดงในบิล"
          value={val}
          onChange={e=>setVal(e.target.value)}
          onKeyDown={e=>{ if (e.key==='Enter') apply(); }}
        />
        <button type="button" onClick={apply}
          disabled={!val || !isFinite(Number(val)) || Number(val) < 0}
          className="btn-primary !py-1 !px-2.5 !min-h-0 !text-xs disabled:opacity-50">
          ยืนยัน
        </button>
        {line.display_unit_price != null && (
          <button type="button" onClick={onClear}
            className="btn-secondary !py-1 !px-2.5 !min-h-0 !text-xs">
            ล้าง
          </button>
        )}
      </div>
    </div>
  );
}


const POS_SHOW_PROFIT_KEY = 'times-pos.pos.showProfit';
function POSView({ userId }) {
  const toast = useToast();
  const askConfirm = useConfirm();
  const { shop } = useShop();
  // View-only staff can browse the POS but not ring up a bill (pos.sell).
  const canSell = useCan('pos.sell');
  // Profit is for people allowed to see cost, and stays hidden until they ask:
  // customers stand next to this screen.
  const canSeeCost = useCan('products.view_cost');
  const [profitOn, setProfitOn] = useState(() => {
    try { return localStorage.getItem(POS_SHOW_PROFIT_KEY) === '1'; } catch { return false; }
  });
  const showProfit = canSeeCost && profitOn;
  const toggleProfit = () => setProfitOn((on) => {
    try { localStorage.setItem(POS_SHOW_PROFIT_KEY, on ? '0' : '1'); } catch { /* private mode */ }
    return !on;
  });
  // Unfinished bill from before the cashier left this page (or reloaded).
  const [draft] = useState(() => loadPosDraft(userId));
  // Live formula config for the "คำนวณอัตโนมัติ" button (COD only).
  // Falls back to DEFAULT_PAYLATER_CONFIG when the shop hasn't customised
  // it. useMemo so the merged object is stable across renders and the
  // button's onClick captures the same reference.
  const paylaterConfig = useMemo(
    () => mergePaylaterConfig(shop?.paylater_config),
    [shop?.paylater_config]
  );
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  // 'device' = results come from the offline copy, 'error' = could not search at all.
  const [searchSource, setSearchSource] = useState('server');
  const [cart, setCart] = useState(() => draft?.cart || []);
  const [channel, setChannel] = useState(draft?.channel || "store");
  const [payment, setPayment] = useState(draft?.payment || "transfer");
  // Hide paylater for channels that don't support it (store / facebook)
  // and snap an already-selected paylater back to transfer so submit
  // never carries an invalid combo.
  const availablePayments = useMemo(
    () => PAYLATER_BLOCKED_CHANNELS.has(channel)
      ? PAYMENTS.filter(p => p.v !== 'paylater')
      : PAYMENTS,
    [channel]
  );
  useEffect(() => {
    if (PAYLATER_BLOCKED_CHANNELS.has(channel) && payment === 'paylater') {
      setPayment('transfer');
    }
  }, [channel, payment]);
  // What the cashier typed for "ราคาที่ลูกค้าจ่าย". null = not touched, so
  // over-the-counter bills follow the full price (see netPriceValue below).
  const [netPrice, setNetPrice] = useState(draft?.netPrice ?? null);
  // Money the shop actually receives from the platform (e-commerce only).
  // Empty string = not entered yet; gets fallback to grand_total in P&L.
  const [netReceived, setNetReceived] = useState(draft?.netReceived || "");
  // Marketplace order number (Shopee/Lazada/Thaimart/TikTok manual) — used to
  // reconcile against the platform payout report and block double-keying.
  const [platformOrderNo, setPlatformOrderNo] = useState(draft?.platformOrderNo || "");
  // "ใส่ทีหลัง" — defer net_received. When on, the e-commerce sale is saved with
  // net_received_pending = true and net_received left empty (filled later via the
  // notification bell). Auto-cleared when the channel is no longer e-commerce.
  const [deferNet, setDeferNet] = useState(draft?.deferNet || false);
  useEffect(() => { if (!ECOMMERCE_CHANNELS.has(channel)) setDeferNet(false); }, [channel]);
  const [submitting, setSubmitting] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const { render: cartSheetRender, closing: cartSheetClosing } = useMountedToggle(cartOpen, 220);
  // Mobile cart redesign: bill details (channel/payment/prices/tax/notes/VAT)
  // are collapsed by default so the items list owns the visible area.
  // Auto-expanded by `flagMissing` when the user attempts checkout with
  // missing fields. Desktop ignores this flag entirely.
  const [billExpanded, setBillExpanded] = useState(false);
  const [expandedDisc, setExpandedDisc] = useState({});
  // Expand state for the per-line "ราคาในบิล" override panel. Independent
  // of the discount panel — both can be open simultaneously.
  const [expandedDisp, setExpandedDisp] = useState({});
  const [notes, setNotes] = useState(draft?.notes || "");
  const [showNotes, setShowNotes] = useState(false);
  const [taxInvoice, setTaxInvoice] = useState(draft?.taxInvoice || false);
  const [buyer, setBuyer] = useState(draft?.buyer || { name: "", taxId: "", address: "", branch: "สำนักงานใหญ่" });
  const [receiptOrderId, setReceiptOrderId] = useState(null); // shows ReceiptModal after sale
  const searchRef = useRef(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [swapLineIdx, setSwapLineIdx] = useState(null);
  const submitLockRef = useRef(false); // prevents double-submit even if React hasn't re-rendered yet
  const netPriceRef = useRef(null);
  const netReceivedRef = useRef(null);
  // Set to true when user attempts to submit while form invalid — drives
  // the field-error-glow on missing required fields. Auto-clears below.
  const [showErrors, setShowErrors] = useState(false);
  // Phase 4.6: brief shake animation on the checkout panel when validation fails.
  const [shaking, setShaking] = useState(false);
  // Modal for tax-invoice details (replaces the previous inline form
  // that bloated the checkout panel).
  const [taxInvoiceModalOpen, setTaxInvoiceModalOpen] = useState(false);
  // Warn when manual TikTok checkout overlaps pending API orders (double stock risk).
  const [tiktokOverlap, setTiktokOverlap] = useState(null);
  const posTiktokProductIds = useMemo(
    () => [...new Set([
      ...results.map(p => p.id),
      ...cart.map(l => l.product_id),
    ].filter(Boolean))],
    [results, cart],
  );
  const { connected: tiktokBadgeOn, mappingsByProductId: tiktokBadgeByProductId } =
    useTikTokProductMappings(posTiktokProductIds);
  // Refs for the swipe-down-to-close gesture on the mobile cart sheet.
  const sheetRef = useRef(null);
  const sheetDragStartY = useRef(null);
  const sheetDragOffset = useRef(0);
  const onSheetDragStart = (e) => {
    // The drag-handle header spans the full top of the sheet, including
    // the "ล้าง" and close-X buttons in its right corner. Without this
    // guard, `setPointerCapture` swallows the touch and the buttons'
    // `click` events never fire — leaving the user unable to clear the
    // cart or tap the X to close (they had to tap the backdrop instead).
    // Bail out when the pointer lands on an interactive child so the
    // tap propagates normally.
    if (e.target.closest('button, a, input, [role="button"]')) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    sheetDragStartY.current = e.clientY;
    sheetDragOffset.current = 0;
    if (sheetRef.current) sheetRef.current.style.transition = 'none';
  };
  const onSheetDragMove = (e) => {
    if (sheetDragStartY.current == null) return;
    const dy = Math.max(0, e.clientY - sheetDragStartY.current);
    sheetDragOffset.current = dy;
    if (sheetRef.current) sheetRef.current.style.transform = `translateY(${dy}px)`;
  };
  const onSheetDragEnd = () => {
    if (sheetDragStartY.current == null) return;
    sheetDragStartY.current = null;
    const shouldClose = sheetDragOffset.current > 80;
    sheetDragOffset.current = 0;
    if (sheetRef.current) {
      sheetRef.current.style.transition = 'transform 200ms ease-out';
      sheetRef.current.style.transform = 'translateY(0)';
    }
    if (shouldClose) setCartOpen(false);
  };

  useEffect(() => {
    window._getApplyUpdateContext = () => ({ cartCount: cart.length });
    return () => { delete window._getApplyUpdateContext; };
  }, [cart.length]);

  useEffect(() => {
    if (!search.trim()) { setResults([]); return; }
    let cancelled = false;
    let done = false;
    setSearching(true);
    const q = search.trim();
    // First answer wins, so the list never changes under the cashier's finger.
    const finish = ({ barcodeHit, rows, source }) => {
      if (cancelled || done) return;
      done = true;
      setSearching(false);
      setSearchSource(source);
      if (barcodeHit) { addToCart(barcodeHit); setSearch(''); return; }
      setResults(rows);
    };
    const showDeviceCopy = async () => {
      const local = await searchOfflineCatalog(q);
      if (local) {
        const mark = (p) => ({ ...p, from_device: true });
        finish({ barcodeHit: local.barcodeHit && mark(local.barcodeHit), rows: local.rows.map(mark), source: 'device' });
      }
      return !!local;
    };
    let slowTimer;
    const t = setTimeout(async () => {
      slowTimer = setTimeout(showDeviceCopy, navigator.onLine === false ? 300 : 2500);
      const { barcodeHit, rows, error } = await searchPosProducts(sb, q);
      clearTimeout(slowTimer);
      if (!error) finish({ barcodeHit, rows, source: 'server' });
      else if (!(await showDeviceCopy())) finish({ barcodeHit: null, rows: [], source: 'error' });
    }, 200);
    return () => { cancelled = true; clearTimeout(t); clearTimeout(slowTimer); };
  }, [search]);

  // Keep the device copy of the product list fresh for the next outage.
  useEffect(() => {
    const refresh = () => { refreshOfflineCatalog(sb); };
    const t = setTimeout(refresh, 4000);
    window.addEventListener('focus', refresh);
    return () => { clearTimeout(t); window.removeEventListener('focus', refresh); };
  }, []);

  // Save the unfinished bill on every change. While a sale is being sent the
  // draft stays cleared (see submit), so coming back can't sell it twice.
  const draftRef = useRef(null);
  draftRef.current = {
    cart, channel, payment, netPrice, netReceived, platformOrderNo, deferNet, notes, taxInvoice, buyer,
  };
  useEffect(() => {
    if (!submitLockRef.current) savePosDraft(userId, draftRef.current);
  }, [userId, cart, channel, payment, netPrice, netReceived, platformOrderNo, deferNet, notes, taxInvoice, buyer]);

  const mountedRef = useRef(true);
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);

  // Compare the cart with the server's prices and stock. False = no answer yet.
  const syncCartWithServer = useCallback(async () => {
    const lines = draftRef.current.cart;
    const { data, error } = await sb.from('products')
      .select('id, retail_price, cost_price, current_stock')
      .in('id', lines.map((l) => l.product_id));
    // Never change a bill that is already being sent.
    if (error || submitLockRef.current || !mountedRef.current) return false;
    const { priceChanged, shortStock } = refreshCartLines(draftRef.current.cart, data);
    setCart((c) => refreshCartLines(c, data).cart);
    if (priceChanged.length) toast.push(`ราคาป้ายเปลี่ยน: ${priceChanged.join(', ')} — ปรับในตะกร้าให้แล้ว`, 'info');
    if (shortStock.length) toast.push(`สต็อกไม่พอ: ${shortStock.join(', ')} — ตรวจก่อนชำระเงิน`, 'error');
    return true;
  }, [toast]);

  // Prices and stock may have moved while the bill was parked.
  useEffect(() => {
    if (draft && !draft.cart.some((l) => l.from_device)) syncCartWithServer();
  }, [draft, syncCartWithServer]);

  // Lines from the device copy may carry an old price: the bill says so (see
  // PayButton) and we keep asking the server until it answers.
  const devicePriceKey = cart.filter((l) => l.from_device).map((l) => l.product_id).join(',');
  useEffect(() => {
    if (!devicePriceKey) return undefined;
    let stopped = false;
    let timer;
    const check = async () => {
      const ok = await syncCartWithServer();
      if (!ok && !stopped) timer = setTimeout(check, 5000);
    };
    check();
    return () => { stopped = true; clearTimeout(timer); };
  }, [devicePriceKey, syncCartWithServer]);

  // Show the line just added; the list scrolls inside the cart panel.
  const cartListRef = useRef(null);
  const lineCountRef = useRef(cart.length);
  useEffect(() => {
    if (cart.length > lineCountRef.current) {
      cartListRef.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
    }
    lineCountRef.current = cart.length;
  }, [cart.length]);

  const addToCart = (p) => {
    const stock = Number(p.current_stock) || 0;
    if (stock <= 0) { toast.push(`"${p.name}" หมดสต็อก ไม่สามารถขายได้`, "error"); return; }
    setCart(c => {
      const i = c.findIndex(x => x.product_id === p.id);
      if (i >= 0) {
        if (c[i].quantity >= stock) { toast.push(`เพิ่มไม่ได้ — เกินสต็อก (${stock} ชิ้น)`, "error"); return c; }
        const n = [...c]; n[i] = { ...n[i], quantity: n[i].quantity + 1 }; return n;
      }
      return [...c, {
        product_id: p.id, product_name: p.name, barcode: p.barcode,
        quantity: 1, unit_price: Number(p.retail_price)||0,
        // Snapshot of the product's current cost_price (gross, VAT-incl).
        // Powers the cashier-only profit indicator in the cart UI — never
        // submitted; the authoritative COGS snapshot is taken server-side
        // by `create_sale_order_with_items` from products.cost_price.
        cost_price: Number(p.cost_price)||0,
        // Override price shown on the printed receipt only. NULL means
        // "show the real unit_price". See migration 009 for the long-form
        // explanation; the gist is this field never touches profit, cost,
        // stock, VAT, or grand_total — purely cosmetic for the receipt.
        display_unit_price: null,
        discount1_value: 0, discount1_type: null,
        discount2_value: 0, discount2_type: null,
        current_stock: stock,
        ...(p.from_device ? { from_device: true } : null),
      }];
    });
    searchRef.current?.focus();
  };
  // Camera scanner — looks up by barcode and adds to cart on hit.
  // Returns true on confirmed success / false on miss or error so
  // `BarcodeScannerModal` only locks + plays feedback on real hits.
  // Stale-frame re-fires (camera still aimed at the just-scanned item when
  // the user reopens the modal) are handled inside the modal via lockedRef.
  const handleCameraScan = async (code) => {
    try {
      const hit = await findPosBarcode(sb, code);
      if (hit) {
        addToCart(hit);
        setScannerOpen(false);
        return true;
      }
      playScanError(); vibrateError();
      toast.push(`ไม่พบสินค้าบาร์โค้ด ${code}`, 'error');
      return false;
    } catch {
      playScanError(); vibrateError();
      toast.push('สแกนไม่สำเร็จ', 'error');
      return false;
    }
  };

  const updateLine = (idx, patch) => setCart(c => c.map((l,i)=> i===idx?{...l,...patch}:l));
  const removeLine = (idx) => setCart(c => c.filter((_,i)=>i!==idx));
  const swapCartLineProduct = (idx, product) => {
    const stock = Number(product?.current_stock) || 0;
    if (stock <= 0) {
      toast.push(`"${product?.name || 'สินค้า'}" หมดสต็อก — เลือกรุ่นอื่น`, 'error');
      return;
    }
    setCart((c) => {
      const line = c[idx];
      if (!line || !product?.id) return c;
      const qty = Math.min(line.quantity, stock);
      const dupIdx = c.findIndex((x, i) => i !== idx && x.product_id === product.id);
      if (dupIdx >= 0) {
        const merged = [...c];
        const cap = Number(product.current_stock) || stock;
        merged[dupIdx] = {
          ...merged[dupIdx],
          quantity: Math.min(merged[dupIdx].quantity + qty, cap),
          current_stock: cap,
        };
        merged.splice(idx, 1);
        return merged;
      }
      const next = [...c];
      next[idx] = {
        ...line,
        product_id: product.id,
        product_name: product.name,
        barcode: product.barcode,
        unit_price: Number(product.retail_price) || 0,
        cost_price: Number(product.cost_price) || 0,
        current_stock: stock,
        quantity: qty,
        display_unit_price: null,
        from_device: false,
      };
      return next;
    });
    setSwapLineIdx(null);
    toast.push(`เปลี่ยนเป็น ${product.name}`, 'success');
  };
  // Confirmation wrappers for destructive actions — 50+ users tap by mistake
  // more often, so always require an explicit confirm before discarding work.
  const confirmRemoveLine = async (idx) => {
    const line = cart[idx];
    if (!line) return;
    const ok = await askConfirm({
      title: "ลบสินค้านี้ออกจากตะกร้า?",
      message: `${line.product_name}${line.quantity>1 ? ` (${line.quantity} ชิ้น)` : ''} จะถูกลบออกจากบิลปัจจุบัน`,
      okLabel: "ลบ",
      danger: true,
    });
    if (ok) removeLine(idx);
  };
  const confirmClearCart = async () => {
    if (!cart.length) return;
    const ok = await askConfirm({
      title: "ล้างตะกร้าทั้งหมด?",
      message: `สินค้า ${cart.length} รายการ (${totalQty} ชิ้น) จะถูกลบทั้งหมด ไม่สามารถย้อนกลับได้`,
      okLabel: "ล้างทั้งหมด",
      danger: true,
    });
    if (ok) setCart([]);
  };
  const lineNet = (l) => applyDiscounts(l.unit_price, l.quantity, l.discount1_value, l.discount1_type, l.discount2_value, l.discount2_type);
  const subtotal = useMemo(()=> cart.reduce((s,l)=> s + lineNet(l), 0), [cart]);
  // Raw retail (sticker) total — `unit_price × quantity` ignoring line
  // discounts. Used as the ceiling for "เงินที่ร้านได้รับ" because the
  // platform CAN remit more than the customer paid (seller-side promo
  // subsidies on TikTok/Shopee) but never above the printed sticker price.
  const retailTotal = useMemo(()=> cart.reduce((s,l)=> s + (Number(l.unit_price)||0) * (Number(l.quantity)||0), 0), [cart]);
  // Over the counter the price starts at full price. Marketplace bills must be
  // typed: the buyer usually paid less than the sticker, and nobody at the
  // counter would notice a wrong amount going into the tax records.
  const autoFullPrice = !ECOMMERCE_CHANNELS.has(channel);
  const netPriceValue = netPrice ?? (autoFullPrice && subtotal > 0 ? String(roundMoney(subtotal)) : "");
  const netPriceNum = netPriceValue === "" ? null : Math.max(0, Math.min(Number(netPriceValue)||0, subtotal));
  // A typed price belongs to the cart it was typed for.
  const pricedSubtotalRef = useRef(subtotal);
  useEffect(() => {
    if (pricedSubtotalRef.current === subtotal) return;
    pricedSubtotalRef.current = subtotal;
    if (netPrice === null || !cart.length) return;
    setNetPrice(null);
    toast.push(autoFullPrice
      ? 'ยอดในตะกร้าเปลี่ยน — ราคาที่ลูกค้าจ่ายกลับเป็นราคาเต็ม'
      : 'ยอดในตะกร้าเปลี่ยน — ใส่ราคาที่ลูกค้าจ่ายใหม่', 'info');
  }, [subtotal, netPrice, cart.length, autoFullPrice, toast]);
  const grand = netPriceNum == null ? subtotal : netPriceNum;
  // Phase 4.3: animate the displayed grand from previous value → new value over 250ms
  // so jumps from ฿0 → ฿X,XXX feel intentional rather than abrupt.
  const grandTween = useNumberTween(grand, 250);
  const discountAmount = Math.max(0, subtotal - grand);
  const totalQty = useMemo(()=> cart.reduce((s,l)=> s+l.quantity, 0), [cart]);

  // ── Cashier-only profit indicator ────────────────────────────────
  // Live estimate shown in the cart UI so the user can see margins as
  // they edit prices. Mirrors ProfitLossView's logic:
  //   revenueBase = net_received (e-commerce, when filled) | grand otherwise
  //   ratio       = revenueBase / subtotal  (proportionally splits a
  //                 bill-level discount across line revenues)
  //   lineProfit  = lineNet * ratio - cost_price * qty
  // Returns null when we can't compute confidently (e-commerce w/o
  // net_received) so the UI shows a clear placeholder instead of a
  // misleading number.
  const isEcom = ECOMMERCE_CHANNELS.has(channel);
  const netReceivedNum = netReceived !== "" && Number(netReceived) > 0 ? Number(netReceived) : null;
  const profitRevenueBase = isEcom
    ? netReceivedNum            // e-com: only when filled, else null
    : grand;                    // store/facebook: always grand
  const profitRatio = (profitRevenueBase != null && subtotal > 0)
    ? profitRevenueBase / subtotal
    : null;
  const lineProfit = useCallback((l) => {
    if (deferNet) return 0;       // "ใส่ทีหลัง" → no profit recorded yet
    if (profitRatio == null) return null;
    const cost = Number(l.cost_price) || 0;
    if (cost <= 0) return null; // unknown cost → don't fake a number
    const rev = lineNet(l) * profitRatio;
    return rev - cost * (Number(l.quantity) || 0);
  }, [profitRatio, deferNet]);
  const totalProfit = useMemo(() => {
    if (deferNet) return 0;       // "ใส่ทีหลัง" → no profit recorded yet
    if (profitRatio == null) return null;
    let sum = 0;
    for (const l of cart) {
      const cost = Number(l.cost_price) || 0;
      if (cost <= 0) continue;
      sum += lineNet(l) * profitRatio - cost * (Number(l.quantity) || 0);
    }
    return sum;
  }, [cart, profitRatio, deferNet]);
  const profitMarginPct = (totalProfit != null && profitRevenueBase > 0)
    ? (totalProfit / profitRevenueBase) * 100
    : null;

  // Sanity guard for "เงินที่ร้านได้รับ" (net_received) on e-commerce sales.
  // The platform never pays the shop MORE than the customer paid (grand_total),
  // so a value above `grand` is almost certainly a typo (e.g. 70000 vs 7000).
  // On blur we surface a popup, clear the field, and refocus so the cashier
  // re-enters the correct amount rather than silently locking in a bad number
  // that would skew P&L. Tiny float epsilon allows for rounding wobble.
  const handleNetReceivedBlur = useCallback(async () => {
    const val = Number(netReceived);
    if (!Number.isFinite(val) || val <= 0) return;
    if (retailTotal <= 0) return;
    if (val <= retailTotal + 0.01) return;
    await askConfirm({
      title: 'ใส่ตัวเลขเกินราคาป้าย',
      message:
        `ยอดที่ร้านได้รับ ${fmtTHB(val)} สูงกว่าราคาป้ายรวม ${fmtTHB(retailTotal)}\n` +
        `ระบบจะล้างช่องนี้ — กรุณากรอกใหม่ให้ไม่เกินราคาป้าย`,
      okLabel: 'ตกลง',
      cancelLabel: 'ปิด',
    });
    setNetReceived('');
    // Defer focus so the dialog's close animation doesn't steal it back.
    setTimeout(() => { try { netReceivedRef.current?.focus(); } catch {} }, 60);
  }, [netReceived, retailTotal, askConfirm]);

  // Form validity — drives the submit button disabled state and the
  // submit() guard. Centralised so both stay in sync.
  const netPriceFilled = netPriceValue !== "" && Number(netPriceValue) > 0;
  const netReceivedOk  = deferNet
    || !requiresNetReceived(channel, payment)
    || (netReceived !== "" && Number(netReceived) > 0);
  const buyerNameOk    = !taxInvoice || fullBuyerValid(buyer);
  const canSubmit = canSell && !submitting && cart.length > 0 && netPriceFilled && netReceivedOk && buyerNameOk;

  // Per-field error flags — only show after the user attempted to submit.
  const netPriceErr     = showErrors && !netPriceFilled;
  const netReceivedErr  = showErrors && !netReceivedOk;
  const buyerNameErr    = showErrors && !buyerNameOk;

  // Human-readable list of what's missing — surfaced as chips under the
  // disabled checkout button so 50+ users don't have to guess what's wrong.
  // Order matches `flagMissing` scroll priority.
  const missingList = useMemo(() => {
    const m = [];
    if (cart.length === 0)  m.push('เพิ่มสินค้า');
    if (!netPriceFilled)    m.push('ราคาที่ลูกค้าจ่าย');
    if (!netReceivedOk)     m.push('เงินที่ร้านได้รับ');
    if (!buyerNameOk)       m.push('ข้อมูลใบกำกับภาษี');
    return m;
  }, [cart.length, netPriceFilled, netReceivedOk, buyerNameOk]);

  // Clear the error glow as soon as the form becomes valid again.
  useEffect(() => { if (canSubmit && showErrors) setShowErrors(false); }, [canSubmit, showErrors]);

  // Called when the pay button is pressed with something still missing.
  // Highlights missing fields
  // and scrolls the first one into view so they know what's wrong.
  const flagMissing = () => {
    setShowErrors(true);
    // Mobile: ensure the bill panel is open so the user can actually SEE the
    // field we're about to scroll to. Desktop is unaffected since the panel
    // there is always visible.
    setBillExpanded(true);
    // Phase 4.6: re-trigger by toggling state — `key`-based re-mount isn't worth
    // the extra plumbing here, a 280ms timeout is good enough.
    setShaking(false);
    requestAnimationFrame(() => setShaking(true));
    setTimeout(() => setShaking(false), 320);
    if (netPriceFilled && netReceivedOk && !buyerNameOk) { setTaxInvoiceModalOpen(true); return; }
    // Read the refs only after the mobile bill panel has mounted its inputs.
    setTimeout(() => {
      const first = !netPriceFilled ? netPriceRef.current : netReceivedRef.current;
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      first?.focus?.({ preventScroll: true });
    }, 60);
  };

  const submit = async ({ skipTikTokOverlapGuard = false } = {}) => {
    if (submitLockRef.current) return; // hard guard against double-submit
    if (!canSell) { toast.push("ไม่มีสิทธิ์ขายสินค้า — ขอให้ Super Admin เปิดสิทธิ์ 'ขายสินค้า'", "error"); return; }
    if (!cart.length) { toast.push("ไม่มีสินค้าในตะกร้า", "error"); return; }
    if (!netPriceFilled) { toast.push("กรุณากรอก 'ราคาที่ลูกค้าจ่าย'", "error"); return; }
    if (taxInvoice && !fullBuyerValid(buyer)) { toast.push("ใบกำกับภาษีเต็มรูปต้องมี ชื่อ + เลขผู้เสียภาษี (10-13 หลัก) + ที่อยู่ผู้ซื้อ", 'error'); return; }
    if (!deferNet && requiresNetReceived(channel, payment) && (netReceived === "" || Number(netReceived) <= 0)) {
      toast.push("กรุณากรอก 'เงินที่ร้านค้าได้รับ' (ช่องทาง e-commerce + ชำระทันที)", 'error');
      return;
    }
    submitLockRef.current = true;
    setSubmitting(true);
    clearPosDraft();
    let saved = false;
    try {
      if (!skipTikTokOverlapGuard && channel === 'tiktok' && cart.some(l => l.product_id)) {
        const { data: pending, error: pendingErr } = await sb.rpc('get_pending_tiktok_orders', { p_limit: 100 });
        if (pendingErr) throw pendingErr;
        const overlaps = findPendingTikTokOverlap(pending || [], cart);
        if (overlaps.length) {
          setTiktokOverlap(overlaps);
          return;
        }
      }

      const grandR = roundMoney(grand);
      const subtotalR = roundMoney(subtotal);
      const discountR = roundMoney(discountAmount);
      const { vat } = vatBreakdown(grandR, VAT_RATE_DEFAULT);
      const headerPayload = {
        // sale_date is omitted on purpose — the column DEFAULT now() on
        // sale_orders means Postgres stamps the actual server time, so
        // the recorded bill time is always real time (Asia/Bangkok when
        // displayed) regardless of the cashier device's clock.
        channel, payment_method: payment,
        discount_value: discountR, discount_type: discountR > 0 ? 'net' : null,
        subtotal: subtotalR, total_after_discount: grandR, grand_total: grandR,
        vat_rate: VAT_RATE_DEFAULT, vat_amount: vat, price_includes_vat: true,
        // tax_invoice_no is intentionally omitted — the server RPC
        // (create_sale_order_with_items v4) auto-assigns the running
        // tax-invoice number to EVERY bill (gap-free, per BE year).
        buyer_name:    taxInvoice ? (buyer.name.trim()    || null) : null,
        buyer_tax_id:  taxInvoice ? (buyer.taxId.trim()   || null) : null,
        buyer_address: taxInvoice ? (buyer.address.trim() || null) : null,
        buyer_branch:  taxInvoice ? (buyer.branch.trim()  || null) : null,
        notes: notes.trim() || null,
        // Only persist net_received for e-commerce sales — for store/facebook
        // grand_total IS the revenue, so this stays null. When "ใส่ทีหลัง" is on
        // we leave it null and flag the bill as pending instead.
        net_received: !deferNet && ECOMMERCE_CHANNELS.has(channel) && netReceived !== "" && Number(netReceived) > 0
          ? roundMoney(Number(netReceived))
          : null,
        // "ใส่ทีหลัง" — e-commerce sale awaiting the real net_received.
        net_received_pending: ECOMMERCE_CHANNELS.has(channel) && deferNet,
        platform_order_no: ECOMMERCE_CHANNELS.has(channel) ? normalizePlatformOrderNo(platformOrderNo) : null,
      };
      const itemsPayload = cart.map(l => ({
        product_id: l.product_id, product_name: l.product_name,
        quantity: l.quantity, unit_price: roundMoney(l.unit_price),
        // Override shown on the printed receipt only — null = no override.
        // See migration 009 + Receipt component for how this is rendered.
        display_unit_price: l.display_unit_price == null
          ? null
          : roundMoney(Number(l.display_unit_price)),
        discount1_value: roundMoney(l.discount1_value || 0), discount1_type: l.discount1_type,
        discount2_value: roundMoney(l.discount2_value || 0), discount2_type: l.discount2_type,
      }));
      const soldProductIds = itemsPayload.map(it => it.product_id).filter(Boolean);
      const rpcArgs = { p_header: headerPayload, p_items: itemsPayload };

      // Offline path: stash the sale in IndexedDB and let the SW-aware drainer
      // send it when the network returns. We can't open a receipt (no order id
      // yet), so we just confirm it's queued.
      //
      // Important: when queueing offline we DO stamp sale_date with the
      // device clock at queue-time, because the drain may happen hours
      // later (when network returns) and we don't want the bill to be
      // recorded with the drain time. For the normal online path we
      // omit sale_date entirely so Postgres now() stamps the real
      // server time (independent of the cashier device clock).
      const queueArgs = () => ({
        p_header: { ...headerPayload, sale_date: serverNowISO() },
        p_items: itemsPayload,
      });
      // Strategy: ALWAYS attempt the RPC first, regardless of what
      // navigator.onLine claims. The OS flag is unreliable (Windows can
      // stick at false despite working WiFi — exactly the May 2026
      // incident at the front counter). Only fall back to the offline
      // queue when the actual fetch fails with a network error. This
      // costs us nothing when truly offline (fetch rejects instantly)
      // and saves us from queueing bills that could've gone through.
      //
      // Atomic: header + items + adjust_stock all in one Postgres transaction.
      // See supabase-migrations/001_create_sale_order_with_items.sql.
      if (headerPayload.platform_order_no) {
        // Offline this lookup retries for several seconds; the DB index is the backstop.
        const dup = await Promise.race([
          findDuplicatePlatformOrder(sb, channel, headerPayload.platform_order_no),
          new Promise((resolve) => { setTimeout(resolve, 4000, null); }),
        ]);
        if (dup) {
          toast.push(`เลขคำสั่งซื้อ ${headerPayload.platform_order_no} ถูกบันทึกแล้วในบิล #${dup.id} — ห้ามคีย์ซ้ำ`, 'error');
          return;
        }
      }
      const { data: order, error: e1 } = await sb.rpc('create_sale_order_with_items', rpcArgs);
      if (e1) {
        // Network failure mid-call → fall back to the offline queue rather
        // than asking the user to redo the bill.
        const networkish = /Failed to fetch|NetworkError|TypeError/i.test(String(e1.message || e1));
        if (networkish && window._queueSale) {
          await window._queueSale(queueArgs());
          toast.push(`บันทึกในคิวออฟไลน์ · ${fmtTHB(grandR)} (จะส่งเมื่อออนไลน์)`, 'info');
        } else {
          throw e1;
        }
      } else {
        toast.push(`บันทึกบิล #${order.id} · ${fmtTHB(grandR)}`, 'success');
        setReceiptOrderId(order.id);  // open receipt modal for this new bill
        // Let the notification bell pick up a freshly deferred ("ใส่ทีหลัง") bill.
        if (headerPayload.net_received_pending) {
          window.dispatchEvent(new Event('pending-net-changed'));
        }
        runSaleMirrorWithFeedback({
          toast,
          saleOrderId: order.id,
          productIds: soldProductIds,
        }).catch((e) => logMirrorBackgroundError('checkout-sale', e));
      }

      saved = true;
      deductOfflineStock(itemsPayload).catch(() => {});
      setCart([]); setNetPrice(null); setNetReceived(""); setDeferNet(false); setPlatformOrderNo("");
      setChannel("store"); setPayment("transfer"); setCartOpen(false);
      setNotes(""); setShowNotes(false);
      setTiktokOverlap(null);
      setTaxInvoice(false); setBuyer({ name: "", taxId: "", address: "", branch: "สำนักงานใหญ่" });
    } catch (err) {
      toast.push("บันทึกไม่สำเร็จ: " + mapError(err, { context: 'save_bill' }), 'error');
    } finally {
      // Not sold: keep the bill, unless a newer one was started meanwhile.
      if (!saved && !loadPosDraft(userId)) savePosDraft(userId, draftRef.current);
      setSubmitting(false); submitLockRef.current = false;
    }
  };

  const confirmTikTokOverlapProceed = () => {
    setTiktokOverlap(null);
    submit({ skipTikTokOverlapGuard: true });
  };

  const SearchInput = (
    <div className="relative flex items-center gap-2">
      <div className="relative flex-1">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-muted z-10"><Icon name="search" size={20} strokeWidth={2.25}/></span>
        <input
          ref={searchRef}
          className="input !pl-12 !py-3 !text-base lg:!text-lg"
          placeholder="สแกนบาร์โค้ด หรือพิมพ์ชื่อรุ่น"
          value={search}
          onChange={e=>{
            const v = e.target.value;
            // Rapid-scan guard: a hand scanner firing before the previous
            // scan is dispatched can pile multiple barcodes into one
            // value. If we see >25 chars that are *only* digits (no
            // brand/model letters), it's not a real query — it's the
            // scanner running faster than React batching. Clear and warn.
            if (v.length > 25 && /^\d+$/.test(v)) {
              setSearch("");
              setResults([]);
              toast.push('กรุณาสแกน barcode ช้ากว่านี้', 'error');
              return;
            }
            setSearch(v);
          }}
          autoFocus={!isMobileViewport()}
        />
        {/* Always rendered so opacity transition can play on both
            directions. NOTE: we deliberately avoid `btn-ghost` here —
            its scale-on-active + bg-on-hover transitions race with our
            opacity fade and produce a jittery "shrink-while-disappear"
            effect. A bare button with only an opacity transition keeps
            the fade pristine. `pointer-events-none` while empty also
            kills hover state during fade-out. */}
        <button
          className={"absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-md text-muted hover:text-ink transition-opacity duration-200 ease-out " + (search ? "opacity-100" : "opacity-0 pointer-events-none")}
          onClick={()=>{setSearch("");setResults([]);searchRef.current?.focus();}}
          aria-label="ล้างคำค้น"
          aria-hidden={!search}
          tabIndex={search ? 0 : -1}
        >
          <Icon name="x" size={18}/>
        </button>
      </div>
      <button type="button" className="scan-inline-btn" onClick={()=>setScannerOpen(true)} aria-label="สแกนด้วยกล้อง">
        <Icon name="camera" size={20}/>
      </button>
    </div>
  );

  const ResultsList = (
    <div className="card-canvas overflow-hidden flex-1 flex flex-col min-h-0">
      {!search && (
        <div className="p-8 lg:p-12 text-center flex-shrink-0">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-surface-card text-muted mb-4">
            <Icon name="barcode" size={28}/>
          </div>
          <div className="font-display text-2xl lg:text-3xl text-ink mb-1">เริ่มสแกนสินค้า</div>
          <p className="text-muted text-sm">พิมพ์ชื่อรุ่นหรือยิงบาร์โค้ดในช่องด้านบน</p>
        </div>
      )}
      {search && searching && <div className="p-6 text-muted text-sm flex-shrink-0">กำลังค้นหา...</div>}
      {search && !searching && searchSource === 'device' && (
        <div className="px-5 py-2 text-sm bg-warning/15 text-ink flex-shrink-0">
          เน็ตช้าหรือหลุด — ใช้รายการสินค้าในเครื่อง จำนวนคงเหลืออาจไม่ล่าสุด
        </div>
      )}
      {search && !searching && searchSource === 'error' && (
        <div className="p-6 flex-shrink-0">
          <div className="text-ink font-medium mb-1">ค้นหาไม่ได้ — เชื่อมต่อเซิร์ฟเวอร์ไม่ได้</div>
          <div className="text-muted text-sm">ตรวจอินเทอร์เน็ตแล้วพิมพ์ค้นหาใหม่</div>
        </div>
      )}
      {search && !searching && searchSource !== 'error' && results.length===0 && (
        <div className="p-6 flex-shrink-0">
          <div className="text-ink font-medium mb-1">ไม่พบสินค้า “{search}”</div>
          <div className="text-muted text-sm">ลองยิงบาร์โค้ด หรือพิมพ์ชื่อรุ่นสั้นๆ — ถ้ายังไม่มี จะต้องเพิ่มสินค้าใหม่ในเมนู <span className="font-medium text-ink">สินค้า</span> ก่อน</div>
        </div>
      )}
      <div className="flex-1 overflow-y-auto min-h-0">
        {results.map((p, idx) => {
          const oos = (Number(p.current_stock)||0) <= 0;
          return (
          <div key={p.id}
            // Phase 4.2: stagger via --i so search results glide in instead of popping all at once.
            style={{ '--i': Math.min(idx, 12) }}
            className={"fade-in stagger px-4 lg:px-5 py-3.5 border-b hairline last:border-0 flex items-center gap-3 transition-colors " + (oos ? "opacity-60 cursor-not-allowed" : "hover:bg-surface-strong/40 cursor-pointer")}
            onClick={oos ? undefined : ()=>addToCart(p)}>
            <ProductThumb product={p} size="md" />
            <div className="flex-1 min-w-0">
              <div className="font-medium text-ink truncate text-base flex items-center gap-1.5 min-w-0">
                <span className="truncate">{p.name}</span>
                {tiktokBadgeOn && tiktokBadgeByProductId[p.id] && (
                  <TikTokLinkedBadge mapping={tiktokBadgeByProductId[p.id]} productId={p.id} />
                )}
                {isNewProduct(p) && <span className="new-product-badge ml-1.5 align-middle shrink-0">ใหม่</span>}
              </div>
              <div className="text-xs text-muted mt-0.5 font-mono truncate">{p.barcode || '— ไม่มีบาร์โค้ด —'}</div>
            </div>
            <div className="text-right flex-shrink-0">
              <div className="font-display text-xl lg:text-2xl text-ink leading-tight tabular-nums">{fmtTHB(p.retail_price)}</div>
              <div className="mt-1">
                <span className={"badge-pill " + (oos?'!bg-error/10 !text-error':p.current_stock<5?'!bg-warning/15 !text-[#8a6500]':'')}>
                  {oos ? 'หมดสต็อก' : `คงเหลือ ${p.current_stock}`}
                </span>
              </div>
            </div>
            {oos
              ? <button className="!py-2 !px-3 !min-h-[40px] rounded-md bg-hairline text-muted cursor-not-allowed flex-shrink-0 inline-flex items-center justify-center" disabled aria-label="หมดสต็อก"><Icon name="x" size={18}/></button>
              : <button className="btn-primary !py-2 !px-3 !min-h-[40px] flex-shrink-0" aria-label="เพิ่ม"><Icon name="plus" size={18}/></button>}
          </div>
          );
        })}
      </div>
    </div>
  );

  // One pay button for both layouts. It stays pressable while something is
  // missing: it says what, and takes the cashier to that field.
  const missingLabel = !netPriceFilled ? 'ใส่ราคาที่ลูกค้าจ่าย'
    : !netReceivedOk ? 'ใส่เงินที่ร้านได้รับ'
    : !buyerNameOk ? 'กรอกข้อมูลใบกำกับภาษี'
    : null;
  const PayButton = (
    <>
    {devicePriceKey && (
      <div role="status" className="mb-2 px-3 py-2 rounded-lg text-sm leading-snug bg-warning/15 text-ink">
        ราคาบางชิ้นมาจากในเครื่อง อาจไม่ล่าสุด — ตรวจราคาก่อนชำระเงิน
      </div>
    )}
    <button
      type="button"
      className={"btn-primary w-full !py-3 !text-base" + (!canSell || missingLabel ? " pay-blocked" : "")}
      disabled={!canSell || submitting}
      onClick={() => (canSubmit ? submit() : flagMissing())}
    >
      {!canSell ? 'ไม่มีสิทธิ์ขาย (ดูอย่างเดียว)'
        : submitting ? 'กำลังบันทึก...'
        : missingLabel || `ชำระเงิน ${fmtTHB(grand)}`}
    </button>
    </>
  );

  const CartContent = () => (
    <>
      {/* Items and bill details scroll together; total + pay stay pinned below. */}
      <div className={"overflow-y-auto min-h-0 " + (cart.length ? "flex-1" : "flex-1 flex flex-col items-center justify-center px-5 py-3")}>
      <div ref={cartListRef} className={cart.length ? "p-3" : ""}>
        {!cart.length && (
          <div className="text-center">
            <div className="inline-flex w-12 h-12 items-center justify-center rounded-full bg-surface-strong/55 ring-1 ring-hairline text-muted-soft mb-2.5 shadow-sm">
              <Icon name="cart" size={22}/>
            </div>
            <div className="text-ink font-medium text-[15px] leading-tight">ยังไม่มีสินค้า</div>
            <div className="text-muted-soft text-xs mt-1 leading-relaxed">
              พิมพ์หรือสแกนบาร์โค้ดที่ช่องด้านซ้ายเพื่อเริ่ม
            </div>
          </div>
        )}
        {cart.map((l, idx) => {
          const expanded = expandedDisc[idx];
          const dispOpen = expandedDisp[idx];
          const hasDisp  = l.display_unit_price != null;
          return (
            // Cart line — bump opacity + ring/shadow so the row pops off
            // the cream card behind it (was disappearing into the bg).
            // The `glass-soft` base stays for the frosted feel; the
            // `!bg-surface-strong/75` override + `ring-1 ring-hairline shadow-sm`
            // raise contrast without losing the translucent character.
            <div key={l.product_id} style={{ '--i': Math.min(idx, 8) }} className="glass-soft !bg-surface-strong/75 ring-1 ring-hairline shadow-sm rounded-lg p-3 mb-2.5 hover-lift fade-in stagger">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate flex items-center gap-1.5 min-w-0">
                    <span className="truncate">{l.product_name}</span>
                    {tiktokBadgeOn && tiktokBadgeByProductId[l.product_id] && (
                      <TikTokLinkedBadge mapping={tiktokBadgeByProductId[l.product_id]} productId={l.product_id} />
                    )}
                  </div>
                  <div className="text-xs text-muted font-mono truncate">{l.barcode||''}</div>
                  <button
                    type="button"
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                    onClick={() => setSwapLineIdx(idx)}
                  >
                    <Icon name="refresh" size={11}/> เปลี่ยนรุ่น
                  </button>
                </div>
                {/* Demoted from labeled ruby button → icon-only 32×32, so
                    delete stays one-click but no longer steals attention
                    from the primary "ชำระเงิน" CTA below. */}
                <button className="btn-ruby-premium-icon flex-shrink-0" onClick={()=>confirmRemoveLine(idx)} aria-label="ลบสินค้านี้" title="ลบสินค้านี้">
                  <Icon name="trash" size={14}/>
                </button>
              </div>
              <div className="flex items-stretch gap-2 mt-2">
                {/* Left column: qty stepper on top, "เพิ่มส่วนลด" pill
                    directly underneath at full column width. Wrapping
                    them in the same flex column means the pill always
                    matches the stepper's intrinsic width — no magic
                    pixel values, scales with font size. */}
                <div className="flex flex-col gap-1.5 flex-shrink-0">
                  <div className="flex items-center bg-surface-strong/60 backdrop-blur rounded-lg border border-white/50 shadow-sm overflow-hidden">
                    <button className="stepper-btn rounded-l-lg text-ink" onClick={()=>updateLine(idx,{quantity:Math.max(1,l.quantity-1)})}><Icon name="minus" size={16}/></button>
                    <input type="number" min="1" max={l.current_stock||undefined} inputMode="numeric" className="w-12 text-center bg-transparent text-base font-medium border-0 focus:!outline-none focus:!shadow-none py-1" value={l.quantity} onChange={e=>{
                      const v = Math.max(1, Number(e.target.value)||1);
                      const cap = Number(l.current_stock)||v;
                      if (v > cap) toast.push(`เกินสต็อก (${cap} ชิ้น)`, 'error');
                      updateLine(idx,{quantity: Math.min(v, cap)});
                    }}/>
                    <button className="stepper-btn rounded-r-lg text-ink disabled:opacity-40 disabled:cursor-not-allowed" disabled={l.quantity >= (Number(l.current_stock)||l.quantity)} onClick={()=>{
                      const cap = Number(l.current_stock)||l.quantity;
                      if (l.quantity >= cap) { toast.push(`เกินสต็อก (${cap} ชิ้น)`, 'error'); return; }
                      updateLine(idx,{quantity: l.quantity+1});
                    }}><Icon name="plus" size={16}/></button>
                  </div>
                  {(() => {
                    const hasDisc = (Number(l.discount1_value)||0) > 0 || (Number(l.discount2_value)||0) > 0;
                    return (
                      <button
                        type="button"
                        className={"w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition whitespace-nowrap " + (
                          expanded
                            ? "bg-primary/15 text-primary border-primary/30"
                            : hasDisc
                              ? "bg-primary/10 text-primary border-primary/20 hover:bg-primary/15"
                              : "bg-surface-strong/60 text-muted border-hairline hover:text-primary hover:bg-surface-strong"
                        )}
                        onClick={()=>setExpandedDisc(s=>({...s,[idx]:!expanded}))}
                        aria-expanded={expanded}
                      >
                        <Icon name="tag" size={12}/>
                        <span>{hasDisc ? 'มีส่วนลด' : 'ส่วนลด'}</span>
                      </button>
                    );
                  })()}
                </div>
                {/* Price display: real `unit_price` is always shown so the
                    cashier never loses sight of the actual sticker price.
                    When a display override is set we strike it through and
                    surface the override below as a primary-coloured badge. */}
                <div className="flex-1 min-w-0 self-center">
                  <div className={"text-xs tabular-nums truncate " + (hasDisp ? "text-muted-soft line-through" : "text-muted")}>@ {fmtTHB(l.unit_price)}</div>
                  {hasDisp && (
                    <div className="text-[11px] text-primary tabular-nums truncate font-medium">บิล: {fmtTHB(l.display_unit_price)}</div>
                  )}
                </div>
                {/* Right column: line total on top, "แก้ราคาในบิล" chip
                    directly underneath so it lives in the cashier's
                    eyeline when reviewing prices. */}
                <div className="flex flex-col items-end justify-between gap-1.5 flex-shrink-0">
                  <div className="font-medium text-sm tabular-nums">{fmtTHB(lineNet(l))}</div>
                  {(() => {
                    const lp = showProfit ? lineProfit(l) : null;
                    if (lp == null) return null;
                    const lineRev = lineNet(l) * (profitRatio || 0);
                    const pct = lineRev > 0 ? (lp / lineRev) * 100 : 0;
                    const cls = lp >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-error';
                    const sign = lp >= 0 ? '+' : '';
                    return (
                      <div className={"text-[11px] tabular-nums font-medium leading-none " + cls}
                           title="กำไรประมาณ = รายได้ × สัดส่วน − ทุน × จำนวน">
                        {sign}{fmtTHB(lp)} · {pct.toFixed(1)}%
                      </div>
                    );
                  })()}
                  <DisplayPriceButton open={dispOpen} hasDisp={hasDisp}
                    onClick={()=>setExpandedDisp(s=>({...s,[idx]:!dispOpen}))} />
                </div>
              </div>
              {expanded && (
                <div className="grid grid-cols-12 gap-1 mt-2 fade-in">
                  <input type="number" inputMode="numeric" autoFocus className="input !h-8 !rounded-lg !py-1 !text-xs col-span-4" placeholder="ลด 1" value={l.discount1_value||""} onChange={e=>updateLine(idx,{discount1_value:Number(e.target.value)||0, discount1_type: l.discount1_type||'baht'})}/>
                  <select className="input !h-8 !rounded-lg !py-1 !text-xs col-span-2" value={l.discount1_type||""} onChange={e=>updateLine(idx,{discount1_type:e.target.value||null})}>
                    <option value="">—</option><option value="baht">฿</option><option value="percent">%</option>
                  </select>
                  <input type="number" inputMode="numeric" className="input !h-8 !rounded-lg !py-1 !text-xs col-span-4" placeholder="ลด 2" value={l.discount2_value||""} onChange={e=>updateLine(idx,{discount2_value:Number(e.target.value)||0, discount2_type: l.discount2_type||'baht'})}/>
                  <select className="input !h-8 !rounded-lg !py-1 !text-xs col-span-2" value={l.discount2_type||""} onChange={e=>updateLine(idx,{discount2_type:e.target.value||null})}>
                    <option value="">—</option><option value="baht">฿</option><option value="percent">%</option>
                  </select>
                </div>
              )}
              {dispOpen && (
                <DisplayPricePanel line={l}
                  onApply={(v)=>{ updateLine(idx,{display_unit_price:v}); setExpandedDisp(s=>({...s,[idx]:false})); }}
                  onClear={()=>{ updateLine(idx,{display_unit_price:null}); setExpandedDisp(s=>({...s,[idx]:false})); }}/>
              )}
            </div>
          );
        })}
      </div>

      {cart.length > 0 && (
      <div className={"p-4 border-t hairline bg-surface-cream-strong " + (shaking ? "shake-error" : "")}>
        {/* Section: ข้อมูลบิล — promoted to premium Tiffany-blue gradient
            (same metallic 4-stop recipe as the gold ราคา card, just
            shifted into the iconic Tiffany teal hue family). Dark teal
            text + glass chip label so contrast holds against the bright
            top stop. */}
        <div className="relative overflow-hidden rounded-xl p-3 mb-2.5 border border-[rgba(10,80,75,0.50)] shadow-[0_1px_0_rgba(220,250,247,0.55)_inset,0_-1px_0_rgba(5,50,45,0.25)_inset]"
             style={{ background: 'linear-gradient(180deg, #9ce0db 0%, #48c4ba 35%, #0fa39a 65%, #077169 100%)' }}>
          {/* Top sheen — cool aqua tint matching the top stop */}
          <div className="absolute top-0 left-0 right-0 h-[35%] pointer-events-none rounded-t-xl"
               style={{ background: 'linear-gradient(180deg, rgba(225,250,247,0.40), transparent)' }}/>
          <div className="relative">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[rgba(5,50,45,0.18)] backdrop-blur text-[#053330] text-[10px] font-semibold uppercase tracking-wider border border-[rgba(5,50,45,0.30)] mb-2" style={{ textShadow: '0 1px 0 rgba(225,250,247,0.55)' }}>
              <Icon name="wallet" size={11}/> ข้อมูลบิล
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs uppercase tracking-wider text-[#053330] font-medium" style={{ textShadow: '0 1px 0 rgba(225,250,247,0.45)' }}>ช่องทาง</label>
                <select className="input mt-1 !h-10 !rounded-xl !py-2 !text-sm" value={channel} onChange={e=>setChannel(e.target.value)}>
                  {CHANNELS.map(c=> <option key={c.v} value={c.v}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider text-[#053330] font-medium" style={{ textShadow: '0 1px 0 rgba(225,250,247,0.45)' }}>ชำระโดย</label>
                <select className="input mt-1 !h-10 !rounded-xl !py-2 !text-sm" value={payment} onChange={e=>setPayment(e.target.value)}>
                  {availablePayments.map(p=> <option key={p.v} value={p.v}>{p.label}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Section: ราคา — promoted to premium gold (matches
            `.btn-settings-sidebar`'s 4-stop metallic gradient). Most-
            edited field in the bill, so the gold surface anchors it
            as a privileged action. Dark ink text + amber-tinted glass
            chip label so contrast survives against the bright gradient. */}
        <div className="relative overflow-hidden rounded-xl p-3 mb-2.5 border border-[rgba(120,85,15,0.55)] shadow-[0_1px_0_rgba(255,245,215,0.55)_inset,0_-1px_0_rgba(80,55,5,0.25)_inset]"
             style={{ background: 'linear-gradient(180deg, #f5dc8a 0%, #e2bc55 35%, #c89a2a 65%, #9a7414 100%)' }}>
          {/* Top sheen — warmer cream tint to blend with the gold mid-stop */}
          <div className="absolute top-0 left-0 right-0 h-[35%] pointer-events-none rounded-t-xl"
               style={{ background: 'linear-gradient(180deg, rgba(255,250,225,0.35), transparent)' }}/>
          <div className="relative">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[rgba(60,40,5,0.18)] backdrop-blur text-[#3a2607] text-[10px] font-semibold uppercase tracking-wider border border-[rgba(80,55,5,0.30)]" style={{ textShadow: '0 1px 0 rgba(255,240,200,0.45)' }}>
              <Icon name="credit-card" size={11}/> ราคาที่ลูกค้าจ่าย <span className="text-[#7a1414] ml-0.5">*</span>
            </div>
            {discountAmount > 0 && (
              <span className="text-[11px] text-[#3a2607] tabular-nums whitespace-nowrap font-medium" style={{ textShadow: '0 1px 0 rgba(255,240,200,0.45)' }}>ส่วนลด −{fmtTHB(discountAmount)}</span>
            )}
          </div>
          <div className={netPriceErr ? "field-error-glow" : ""}>
            <input
              ref={netPriceRef}
              type="number"
              inputMode="decimal"
              className="input !h-10 !rounded-xl !py-2 !text-sm"
              placeholder={subtotal>0 ? fmtTHB(subtotal) : "ราคาที่ลูกค้าจ่ายจริง"}
              value={netPriceValue}
              onChange={e=>setNetPrice(e.target.value)}
            />
          </div>
          {/* Quick-fill chips — eliminate manual typing for the common cases:
              full subtotal, round down to next 10/100. Tap = instant set.
              On the coral surface, inactive chips invert to white-glass
              (translucent dark on light) so they pop without fighting the
              background; active chip stays dark ink for unambiguous state. */}
          {subtotal > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {[
                { label: 'เต็ม', value: subtotal, hint: fmtTHB(subtotal) },
                { label: 'ปัดลง 10',  value: Math.floor(subtotal / 10)  * 10 },
                { label: 'ปัดลง 100', value: Math.floor(subtotal / 100) * 100 },
                { label: 'ลด 50',  value: Math.max(0, subtotal - 50) },
                { label: 'ลด 100', value: Math.max(0, subtotal - 100) },
              ].filter(c => c.value > 0).map(c => {
                const active = netPriceValue !== '' && Number(netPriceValue) === c.value;
                return (
                  <button key={c.label} type="button" onClick={()=>setNetPrice(c.label === 'เต็ม' && autoFullPrice ? null : String(c.value))}
                    className={"px-2.5 py-1.5 rounded-md text-xs font-medium border transition tabular-nums " + (
                      active
                        ? "bg-ink text-canvas border-ink shadow-sm"
                        : "bg-surface-strong/90 text-ink border-white/30 hover:bg-surface-strong"
                    )}>
                    {c.label} {c.hint && <span className="opacity-70 ml-0.5">· {c.hint}</span>}
                  </button>
                );
              })}
            </div>
          )}
          </div>
        </div>

        {ECOMMERCE_CHANNELS.has(channel) && (
          <div className="mb-2.5 fade-in">
            <label className="text-xs uppercase tracking-wider text-muted inline-flex items-center gap-1.5 font-medium mb-1">
              เลขคำสั่งซื้อ {CHANNEL_LABELS[channel] || channel}
              <span className="text-muted-soft font-normal normal-case tracking-normal">(กันคีย์ซ้ำ · ใช้กระทบยอดโอน)</span>
            </label>
            <input
              className="input !py-2 !text-sm"
              placeholder="เช่น 2611180001234"
              value={platformOrderNo}
              onChange={e=>setPlatformOrderNo(e.target.value)}
              autoComplete="off"
            />
          </div>
        )}
        {ECOMMERCE_CHANNELS.has(channel) && (
          // Strong red mini-card — the cashier MUST notice this field
          // because wrong values silently break the profit calc. Red
          // gradient mirrors btn-primary's recipe (top sheen + 3-stop +
          // inset rim) shifted to the danger hue. No outer glow per the
          // user's request — only the inset rim for the glossy slab feel.
          <div className={"relative overflow-hidden rounded-xl p-3 mb-2.5 fade-in border border-[rgba(255,180,180,0.18)] shadow-[0_1px_0_rgba(255,255,255,0.32)_inset,0_-1px_0_rgba(0,0,0,0.12)_inset] " + (netReceivedErr ? "field-error-glow" : "")}
               style={{ background: 'linear-gradient(180deg, #e85555 0%, #c52828 50%, #9a1414 100%)' }}>
            {/* Top sheen — white-to-transparent vertical fade matches
                btn-primary::before so the surface reads as a glossy slab.
                Pointer-events-none so input stays clickable. */}
            <div className="absolute top-0 left-0 right-0 h-1/2 pointer-events-none rounded-t-xl"
                 style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.22), transparent)' }}/>
            <div className="relative">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-strong/20 backdrop-blur text-white text-[10px] font-semibold uppercase tracking-wider border border-white/25">
                  <Icon name="store" size={11}/> เงินที่ร้านได้รับ
                  {deferNet
                    ? null
                    : requiresNetReceived(channel, payment)
                      ? <span className="text-white ml-0.5">*</span>
                      : <span className="text-white/70 ml-0.5 font-normal normal-case tracking-normal">(ทีหลังได้)</span>}
                </div>
                {!deferNet && netReceived !== "" && Number(netReceived) > 0 && grand > 0 && (
                  <div className="text-[11px] text-white/90 tabular-nums font-semibold">
                    ค่าธรรมเนียม {((grand - Number(netReceived)) / grand * 100).toFixed(1)}%
                  </div>
                )}
              </div>
              {deferNet ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 h-10 px-3 rounded-xl bg-surface-strong/15 border border-white/20 text-white/90 text-xs flex-1">
                    <Icon name="bell" size={14}/> จะกรอกยอดจริงภายหลังผ่านปุ่มกระดิ่ง
                  </div>
                  <DeferNetButton active={deferNet} onToggle={()=>setDeferNet(v=>!v)}/>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <input
                      ref={netReceivedRef}
                      type="number"
                      inputMode="decimal"
                      className="input !h-10 !rounded-xl !py-2 !text-sm w-full"
                      placeholder={payment === 'cod'
                        ? "รู้ทีหลังก็มาแก้ในหน้าขายได้"
                        : `ยอดที่ ${CHANNEL_LABELS[channel]||channel} โอนเข้าร้าน (บาท)`}
                      value={netReceived}
                      onChange={e=>setNetReceived(e.target.value)}
                      onBlur={handleNetReceivedBlur}
                    />
                  </div>
                  <DeferNetButton active={deferNet} onToggle={()=>setDeferNet(v=>!v)}/>
                </div>
              )}
              <div className="text-[11px] text-white/70 mt-1.5">
                ใช้คำนวณกำไร · ไม่แสดงในใบเสร็จลูกค้า
              </div>
            </div>
          </div>
        )}

        {/* Section: ตัวเลือกเสริม — mini-card. Same glass-soft surface. */}
        <div className="glass-soft !bg-surface-strong/75 ring-1 ring-hairline shadow-sm rounded-xl p-3 mb-3">
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-cream-strong text-muted text-[10px] font-semibold uppercase tracking-wider mb-2">
            <Icon name="plus" size={11}/> ตัวเลือกเสริม
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={()=>setTaxInvoiceModalOpen(true)}
              className={"flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-md text-xs font-medium border transition " + (taxInvoice?"text-white":"bg-surface-strong text-muted border-hairline hover:text-ink hover:bg-surface-strong/90")}
              style={taxInvoice ? { background: 'linear-gradient(180deg, rgba(204,120,92,0.85) 0%, rgba(184,100,72,0.92) 100%)', borderColor: 'rgba(255,255,255,0.18)', boxShadow: '0 2px 8px rgba(184,100,72,0.35), 0 1px 0 rgba(255,255,255,0.18) inset' } : {}}>
              <Icon name={taxInvoice?"check":"plus"} size={13}/> ใบกำกับภาษี
            </button>
            <button type="button" onClick={()=>setShowNotes(v=>!v)}
              className={"flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-md text-xs font-medium border transition " + (showNotes||notes?"text-white":"bg-surface-strong text-muted border-hairline hover:text-ink")}
              style={showNotes||notes ? { background: 'linear-gradient(180deg, rgba(204,120,92,0.85) 0%, rgba(184,100,72,0.92) 100%)', borderColor: 'rgba(255,255,255,0.18)', boxShadow: '0 2px 8px rgba(184,100,72,0.35), 0 1px 0 rgba(255,255,255,0.18) inset' } : {}}>
              <Icon name="edit" size={13}/> หมายเหตุ {notes && <span className="w-1.5 h-1.5 bg-surface-strong/70 rounded-full"/>}
            </button>
          </div>

          {taxInvoice && (
            <button type="button" onClick={()=>setTaxInvoiceModalOpen(true)}
              className={"w-full text-left bg-surface-cream-strong/60 border rounded-md p-2.5 mt-2 fade-in flex items-center gap-2 hover:bg-surface-cream-strong transition " + (buyerNameErr ? "border-error" : "hairline")}>
              <Icon name="receipt" size={14} className="text-primary flex-shrink-0"/>
              <div className="flex-1 min-w-0 text-xs">
                <div className="font-medium truncate">{buyer.name || <span className="text-error">— ยังไม่ได้กรอกชื่อ —</span>}</div>
                <div className="text-muted-soft truncate text-xs">
                  {[buyer.taxId, buyer.invoiceNo].filter(Boolean).join(' · ') || 'แตะเพื่อกรอกข้อมูลเพิ่มเติม'}
                </div>
              </div>
              <Icon name="edit" size={12} className="text-muted-soft flex-shrink-0"/>
            </button>
          )}

          {showNotes && (
            <textarea className="input !py-2 !text-sm mt-2 fade-in" rows="2" placeholder="หมายเหตุบนบิล (เช่น ลูกค้ามีรอยขีดข่วน, รอของลอตต่อ)" value={notes} onChange={e=>setNotes(e.target.value)}/>
          )}
        </div>

        {/* Total band — thicker top border + slight extra padding so the
            grand-total rows + "ชำระเงิน" CTA visually separate from the
            mini-cards above. No card wrapper here so the big number reads
            as the natural climax of the receipt. */}
        <div className="border-t-2 border-ink/10 pt-4 mt-1">
          <div className="flex justify-between text-sm text-muted mb-1"><span>รวมก่อนลด</span><span className="tabular-nums">{fmtTHB(subtotal)}</span></div>
          <div className="flex justify-between text-xs text-muted-soft mb-1"><span>ก่อนหัก VAT 7%</span><span className="tabular-nums">{fmtTHB(vatBreakdown(grand).exVat)}</span></div>
          <div className="flex justify-between text-xs text-muted-soft mb-2"><span>VAT 7%</span><span className="tabular-nums">{fmtTHB(vatBreakdown(grand).vat)}</span></div>
          {/* Cashier-only profit row — never printed/saved; just live
              feedback so the user can decide whether to discount further. */}
          {canSeeCost && (
            <button type="button" onClick={toggleProfit} aria-pressed={showProfit}
              className="text-xs text-muted underline underline-offset-2 hover:text-ink py-1 mb-1">
              {showProfit ? 'ซ่อนกำไร' : 'แสดงกำไร'}
            </button>
          )}
          {showProfit && (() => {
            if (totalProfit == null) {
              // E-commerce w/o net_received → tell the cashier why it's blank
              if (isEcom && cart.length > 0) {
                return (
                  <div className="flex justify-between text-xs text-muted-soft mb-2 italic">
                    <span>กำไร (ประมาณ)</span>
                    <span>— กรอก เงินที่ร้านได้รับ ก่อน</span>
                  </div>
                );
              }
              return null;
            }
            const totalProfitAfterVat = totalProfit / 1.07;
            const afterVatMarginPct = (profitRevenueBase > 0)
              ? (totalProfitAfterVat / profitRevenueBase) * 100
              : null;
            const cls = totalProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-error';
            const sign = totalProfit >= 0 ? '+' : '';
            return (
              <div className="mb-2">
                <div className={"flex justify-between text-sm font-medium " + cls}
                     title="กำไรประมาณก่อนหัก VAT — ใช้ทุนปัจจุบัน × จำนวน เทียบกับรายได้ (เงินที่ร้านได้รับ หรือ ราคาที่ลูกค้าจ่าย)">
                  <span>กำไร (ประมาณ)</span>
                  <span className="tabular-nums">
                    {sign}{fmtTHB(totalProfit)}
                    {profitMarginPct != null && <span className="opacity-80 ml-1">· {profitMarginPct.toFixed(1)}%</span>}
                  </span>
                </div>
                <div className={"flex justify-between text-xs italic mt-0.5 " + (totalProfitAfterVat >= 0 ? 'text-emerald-700/80 dark:text-emerald-400/80' : 'text-error/80')}
                     title="หลังหัก VAT 7% = กำไร ÷ 1.07">
                  <span className="underline underline-offset-2">หลังหัก VAT 7%</span>
                  <span className="tabular-nums underline underline-offset-2">
                    {totalProfitAfterVat >= 0 ? '+' : ''}{fmtTHB(totalProfitAfterVat)}
                    {afterVatMarginPct != null && <span className="opacity-80 ml-1 no-underline">· {afterVatMarginPct.toFixed(1)}%</span>}
                  </span>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
      )}
      </div>

      <div className="p-4 border-t hairline bg-surface-cream-strong flex-shrink-0">
      {/* Empty-cart footer: just a disabled "ชำระเงิน" button so the
          collapsed card still has a clear next-step affordance without
          the noise of the full bill form. Skip the entire bill content
          below to avoid rendering ~150 lines of inputs the cashier can't
          interact with yet. */}
      {!cart.length ? (
        <button type="button" disabled className="btn-primary w-full !py-3 !text-base opacity-60 cursor-not-allowed">
          เพิ่มสินค้าก่อนชำระเงิน
        </button>
      ) : (
      <>
          <div className="flex justify-between font-display text-3xl mb-2"><span>รวม</span><span className="tabular-nums">{fmtTHB(grandTween)}</span></div>

          {PayButton}
          {/* Missing-field chips — only after a failed submit attempt, so we
              don't nag the user before they're done filling things in. */}
          {showErrors && missingList.length > 0 && (
            <div className="mt-2 p-2.5 rounded-lg bg-error/8 border border-error/20 fade-in">
              <div className="text-sm font-medium text-error mb-1.5 inline-flex items-center gap-1.5">
                <Icon name="alert" size={16}/> ยังกรอกไม่ครบ — ต้องกรอก:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {missingList.map(label => (
                  <span key={label} className="inline-flex items-center px-2 py-1 rounded-md bg-error/15 text-error text-xs font-medium">
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}
      </>
      )}
      </div>
    </>
  );

  return (
    <>
      <Modal
        open={Boolean(tiktokOverlap?.length)}
        onClose={() => setTiktokOverlap(null)}
        title="ออเดอร์ TikTok API รอยืนยัน"
        footer={
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn-ghost" onClick={() => setTiktokOverlap(null)}>
              ยกเลิก — ไปยืนยันใน TikTok
            </button>
            <button type="button" className="btn-ruby-premium" onClick={confirmTikTokOverlapProceed}>
              บันทึกต่อ (manual)
            </button>
          </div>
        }
      >
        <p className="text-sm text-muted mb-3">
          {formatOverlapWarning(tiktokOverlap || [])}
        </p>
        <p className="text-sm">
          หากเป็นออเดอร์เดียวกับ TikTok Shop ให้กด <strong>ยกเลิก</strong> แล้วเปิด
          &quot;ออเดอร์ TikTok รอยืนยัน&quot; ด้านบน — การ key-in manual ซ้ำจะตัดสต็อกและนับยอดขายสองครั้ง
        </p>
      </Modal>
      {/* Desktop page header — owned by POSView (not App) so we can drop
          the live cart-count glow badge into the header's `right` slot
          without lifting cart state up. App skips the global header for
          'pos' view; mobile uses MobileTopBar instead. */}
      <div className="pos-desktop-shell hidden lg:flex flex-col">
      <PageHeader
        title="ขายสินค้า"
        subtitle="POS"
        right={<div className="flex items-center gap-3"><CartGlowBadge count={totalQty}/><TikTokPosBadges toast={toast.push} onConfirmed={setReceiptOrderId}/></div>}
        farRight={<PendingNetBell toast={toast.push} size={50}/>}
      />
      {/* DESKTOP LAYOUT */}
      <div className="flex-1 min-h-0 grid grid-cols-12 grid-rows-[minmax(0,1fr)] gap-6 px-10 py-5">
        <div className="col-span-7 min-h-0 flex flex-col overflow-hidden">
          <div className="card-canvas p-3 mb-4 flex-shrink-0">{SearchInput}</div>
          <div className="flex-1 flex flex-col min-h-0">{ResultsList}</div>
        </div>
        <div className="col-span-5 min-h-0 flex flex-col">
          {/* Cart card collapses to a compact header+placeholder card when
              empty so the right column doesn't feel like a vast empty
              canvas; expands to full column height the moment the first
              item lands so the cashier sees items + the full bill form.
              Animation is a height transition (% → rem, both compute to
              px under the fixed-height grid row, so it interpolates).
              `overflow-hidden` is essential — without it the bill panel
              would spill out during the collapse keyframes. */}
          <div className={"card-cream flex flex-col overflow-hidden transition-[height] duration-[450ms] ease-[cubic-bezier(0.4,0,0.2,1)] " + (cart.length ? "h-full" : "h-[19rem]")}>
            <div className="px-5 py-3 border-b hairline flex items-center justify-between flex-shrink-0">
              <div>
                <div className="font-display text-2xl">ตะกร้า</div>
                <div className="text-xs text-muted mt-0.5">{cart.length} รายการ · {totalQty} ชิ้น</div>
              </div>
              {cart.length>0 && <button className="btn-ruby-premium !px-4 gap-1.5" onClick={confirmClearCart}><Icon name="trash" size={13}/>ล้างตะกร้า</button>}
            </div>
            {CartContent()}
          </div>
        </div>
      </div>
      </div>

      {/* MOBILE LAYOUT */}
      <div className="lg:hidden px-4 py-4 pos-mobile-clearance">
        <div className="mb-3">{SearchInput}</div>
        {ResultsList}
      </div>

      {/* MOBILE FLOATING CART BUTTON — sits just above the new bottom-
          attached mobile tab bar (≈ 76px tall + iPhone home indicator).
          Using calc() so the gap stays consistent across all iPhones
          regardless of safe-area-inset-bottom value. */}
      {cart.length>0 && !cartOpen && (
        <button type="button" className="lg:hidden fixed left-4 right-4 z-30 btn-primary !rounded-xl !py-4 !px-5 flex items-center justify-between fade-in pos-cart-fab" onClick={()=>setCartOpen(true)}>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Icon name="cart" size={24}/>
              <span className="absolute -top-2 -right-2 bg-canvas text-ink text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-md">{totalQty}</span>
            </div>
            <span className="font-medium text-base">ดูตะกร้า</span>
          </div>
          <span className="font-display text-2xl tabular-nums">{fmtTHB(grandTween)}</span>
        </button>
      )}

      {/* MOBILE CART SHEET — three-section layout:
          (1) header (drag-to-close, count, clear) with safe-area-top padding
          (2) items list — flex-1 with min-height so it stays visible
          (3) bill section: collapsed summary bar OR expanded form
          (4) sticky checkout (total + pay button) always visible
          Desktop continues to use the original `CartContent()` layout. */}
      {cartSheetRender && (
        <div className={"lg:hidden fixed inset-0 modal-overlay z-[100] flex items-end " + (cartSheetClosing?"overlay-out":"overlay-in")} onClick={()=>setCartOpen(false)}>
          <div ref={sheetRef} className={"cart-sheet-mobile flex flex-col card-cream " + (cartSheetClosing?"sheet-out":"sheet-anim")} onClick={e=>e.stopPropagation()}>
            {/* (1) Drag-handle header */}
            <div
              className="cart-sheet-header flex-shrink-0 cursor-grab active:cursor-grabbing touch-none select-none"
              onPointerDown={onSheetDragStart}
              onPointerMove={onSheetDragMove}
              onPointerUp={onSheetDragEnd}
              onPointerCancel={onSheetDragEnd}
            >
              <div className="w-10 h-1 rounded-full bg-muted-soft/40 mx-auto mb-2" aria-hidden="true"/>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display text-xl leading-none">ตะกร้า</div>
                  <div className="text-xs text-muted mt-1">{cart.length} รายการ · {totalQty} ชิ้น</div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {cart.length > 0 && (
                    <button className="btn-ghost !text-xs !px-2 !py-1.5 !min-h-0 text-muted hover:!text-error" onClick={confirmClearCart}>ล้าง</button>
                  )}
                  <button className="btn-ghost !p-2 !min-h-0" onClick={()=>setCartOpen(false)} aria-label="ปิดตะกร้า"><Icon name="x" size={20}/></button>
                </div>
              </div>
            </div>

            {/* (2) Items list */}
            <div className="cart-items-area">
              {!cart.length && (
                <div className="p-8 text-center">
                  <div className="inline-flex w-14 h-14 items-center justify-center rounded-full bg-surface-card text-muted mb-3"><Icon name="cart" size={28}/></div>
                  <div className="text-ink font-medium">ยังไม่มีสินค้า</div>
                  <div className="text-muted text-sm mt-1">ปิดหน้านี้ → ค้นหาหรือสแกนบาร์โค้ด แล้วแตะสินค้าเพื่อลงตะกร้า</div>
                </div>
              )}
              {cart.map((l, idx) => {
                const expanded = expandedDisc[idx];
                const dispOpen = expandedDisp[idx];
                const hasDisp  = l.display_unit_price != null;
                return (
                  <div key={l.product_id} style={{ '--i': Math.min(idx, 8) }} className="glass-soft rounded-lg p-3 mb-2 hover-lift fade-in stagger">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate flex items-center gap-1.5 min-w-0">
                    <span className="truncate">{l.product_name}</span>
                    {tiktokBadgeOn && tiktokBadgeByProductId[l.product_id] && (
                      <TikTokLinkedBadge mapping={tiktokBadgeByProductId[l.product_id]} productId={l.product_id} />
                    )}
                  </div>
                        <div className="text-xs text-muted font-mono truncate">{l.barcode||''}</div>
                        <button
                          type="button"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                          onClick={() => setSwapLineIdx(idx)}
                        >
                          <Icon name="refresh" size={11}/> เปลี่ยนรุ่น
                        </button>
                      </div>
                      <button className="btn-ruby-premium" onClick={()=>confirmRemoveLine(idx)} aria-label="ลบสินค้านี้">
                        <Icon name="trash" size={13}/>
                        <span>ลบ</span>
                      </button>
                    </div>
                    <div className="flex items-stretch gap-2 mt-2">
                      <div className="flex flex-col gap-1.5 flex-shrink-0">
                        <div className="flex items-center bg-surface-strong/60 backdrop-blur rounded-lg border border-white/50 shadow-sm overflow-hidden">
                          <button className="stepper-btn rounded-l-lg text-ink" onClick={()=>updateLine(idx,{quantity:Math.max(1,l.quantity-1)})}><Icon name="minus" size={16}/></button>
                          <input type="number" min="1" max={l.current_stock||undefined} inputMode="numeric" className="w-12 text-center bg-transparent text-base font-medium border-0 focus:!outline-none focus:!shadow-none py-1" value={l.quantity} onChange={e=>{
                            const v = Math.max(1, Number(e.target.value)||1);
                            const cap = Number(l.current_stock)||v;
                            if (v > cap) toast.push(`เกินสต็อก (${cap} ชิ้น)`, 'error');
                            updateLine(idx,{quantity: Math.min(v, cap)});
                          }}/>
                          <button className="stepper-btn rounded-r-lg text-ink disabled:opacity-40 disabled:cursor-not-allowed" disabled={l.quantity >= (Number(l.current_stock)||l.quantity)} onClick={()=>{
                            const cap = Number(l.current_stock)||l.quantity;
                            if (l.quantity >= cap) { toast.push(`เกินสต็อก (${cap} ชิ้น)`, 'error'); return; }
                            updateLine(idx,{quantity: l.quantity+1});
                          }}><Icon name="plus" size={16}/></button>
                        </div>
                        {(() => {
                          const hasDisc = (Number(l.discount1_value)||0) > 0 || (Number(l.discount2_value)||0) > 0;
                          return (
                            <button
                              type="button"
                              className={"w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition whitespace-nowrap " + (
                                expanded
                                  ? "bg-primary/15 text-primary border-primary/30"
                                  : hasDisc
                                    ? "bg-primary/10 text-primary border-primary/20 hover:bg-primary/15"
                                    : "bg-surface-strong/60 text-muted border-hairline hover:text-primary hover:bg-surface-strong"
                              )}
                              onClick={()=>setExpandedDisc(s=>({...s,[idx]:!expanded}))}
                              aria-expanded={expanded}
                            >
                              <Icon name="tag" size={12}/>
                              <span>{hasDisc ? 'มีส่วนลด' : 'ส่วนลด'}</span>
                            </button>
                          );
                        })()}
                      </div>
                      <div className="flex-1 min-w-0 self-center">
                        <div className={"text-xs tabular-nums truncate " + (hasDisp ? "text-muted-soft line-through" : "text-muted")}>@ {fmtTHB(l.unit_price)}</div>
                        {hasDisp && (
                          <div className="text-[11px] text-primary tabular-nums truncate font-medium">บิล: {fmtTHB(l.display_unit_price)}</div>
                        )}
                      </div>
                      <div className="flex flex-col items-end justify-between gap-1.5 flex-shrink-0">
                        <div className="font-medium text-sm tabular-nums">{fmtTHB(lineNet(l))}</div>
                        <DisplayPriceButton open={dispOpen} hasDisp={hasDisp}
                          onClick={()=>setExpandedDisp(s=>({...s,[idx]:!dispOpen}))} />
                      </div>
                    </div>
                    {expanded && (
                      <div className="grid grid-cols-12 gap-1 mt-2 fade-in">
                        <input type="number" inputMode="numeric" autoFocus className="input !h-8 !rounded-lg !py-1 !text-xs col-span-4" placeholder="ลด 1" value={l.discount1_value||""} onChange={e=>updateLine(idx,{discount1_value:Number(e.target.value)||0, discount1_type: l.discount1_type||'baht'})}/>
                        <select className="input !h-8 !rounded-lg !py-1 !text-xs col-span-2" value={l.discount1_type||""} onChange={e=>updateLine(idx,{discount1_type:e.target.value||null})}>
                          <option value="">—</option><option value="baht">฿</option><option value="percent">%</option>
                        </select>
                        <input type="number" inputMode="numeric" className="input !h-8 !rounded-lg !py-1 !text-xs col-span-4" placeholder="ลด 2" value={l.discount2_value||""} onChange={e=>updateLine(idx,{discount2_value:Number(e.target.value)||0, discount2_type: l.discount2_type||'baht'})}/>
                        <select className="input !h-8 !rounded-lg !py-1 !text-xs col-span-2" value={l.discount2_type||""} onChange={e=>updateLine(idx,{discount2_type:e.target.value||null})}>
                          <option value="">—</option><option value="baht">฿</option><option value="percent">%</option>
                        </select>
                      </div>
                    )}
                    {dispOpen && (
                      <DisplayPricePanel line={l}
                        onApply={(v)=>{ updateLine(idx,{display_unit_price:v}); setExpandedDisp(s=>({...s,[idx]:false})); }}
                        onClear={()=>{ updateLine(idx,{display_unit_price:null}); setExpandedDisp(s=>({...s,[idx]:false})); }}/>
                    )}
                  </div>
                );
              })}
            </div>

            {/* (3) Collapsible bill section */}
            <div className={"cart-bill-section " + (billExpanded ? "cart-bill-section--open " : "") + (shaking ? "shake-error" : "")}>
              {!billExpanded ? (
                <button type="button" onClick={()=>setBillExpanded(true)} className="cart-bill-collapsed" aria-expanded="false">
                  <div className="cart-bill-collapsed-summary">
                    <div className="text-[11px] uppercase tracking-[0.12em] text-muted-soft font-medium">รายละเอียดบิล</div>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <ChannelBadge channel={channel} iconOnly size={16} />
                      <PaymentMethodIcon method={payment} size={24} />
                      {netPriceFilled && <span className="text-xs text-muted-soft tabular-nums">รับ {fmtTHB(Number(netPriceValue))}</span>}
                      {taxInvoice && <Icon name="receipt" size={14} className="text-primary" title="ใบกำกับภาษี" />}
                      {notes && <Icon name="edit" size={14} className="text-muted-soft" title="มีหมายเหตุ" />}
                    </div>
                    {showErrors && !canSubmit && cart.length>0 && (
                      <div className="text-xs text-error mt-1 inline-flex items-center gap-1">
                        <Icon name="alert" size={10}/> ข้อมูลยังไม่ครบ — แตะเพื่อกรอก
                      </div>
                    )}
                  </div>
                  <Icon name="chevron-u" size={18} className="text-muted flex-shrink-0"/>
                </button>
              ) : (
                <div className="cart-bill-expanded">
                  {/* ข้อมูลบิล */}
                  <div className="text-[11px] uppercase tracking-[0.12em] text-muted-soft font-medium mb-1.5">ข้อมูลบิล</div>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div>
                      <label className="text-xs uppercase tracking-wider text-muted">ช่องทาง</label>
                      <select className="input mt-1 !h-10 !rounded-xl !py-2 !text-sm" value={channel} onChange={e=>setChannel(e.target.value)}>
                        {CHANNELS.map(c=> <option key={c.v} value={c.v}>{c.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs uppercase tracking-wider text-muted">ชำระโดย</label>
                      <select className="input mt-1 !h-10 !rounded-xl !py-2 !text-sm" value={payment} onChange={e=>setPayment(e.target.value)}>
                        {availablePayments.map(p=> <option key={p.v} value={p.v}>{p.label}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* ราคา */}
                  <div className="text-[11px] uppercase tracking-[0.12em] text-muted-soft font-medium mb-1.5">ราคา</div>
                  <div className="mb-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs uppercase tracking-wider text-muted inline-flex items-center gap-1.5">
                        <Icon name="credit-card" size={12}/>
                        ราคาที่ลูกค้าจ่าย <span className="text-error">*</span>
                      </label>
                      {discountAmount > 0 && (
                        <span className="text-xs text-primary tabular-nums">ส่วนลด −{fmtTHB(discountAmount)}</span>
                      )}
                    </div>
                    <div className={netPriceErr ? "field-error-glow mt-1" : "mt-1"}>
                      <input
                        ref={netPriceRef}
                        type="number"
                        inputMode="decimal"
                        className="input !h-10 !rounded-xl !py-2 !text-sm"
                        placeholder={subtotal>0 ? fmtTHB(subtotal) : "ราคาที่ลูกค้าจ่ายจริง"}
                        value={netPriceValue}
                        onChange={e=>setNetPrice(e.target.value)}
                      />
                    </div>
                    {/* Mobile mirror of desktop quick-fill chips. */}
                    {subtotal > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {[
                          { label: 'เต็ม', value: subtotal, hint: fmtTHB(subtotal) },
                          { label: 'ปัดลง 10',  value: Math.floor(subtotal / 10)  * 10 },
                          { label: 'ปัดลง 100', value: Math.floor(subtotal / 100) * 100 },
                          { label: 'ลด 50',  value: Math.max(0, subtotal - 50) },
                          { label: 'ลด 100', value: Math.max(0, subtotal - 100) },
                        ].filter(c => c.value > 0).map(c => {
                          const active = netPriceValue !== '' && Number(netPriceValue) === c.value;
                          return (
                            <button key={c.label} type="button" onClick={()=>setNetPrice(c.label === 'เต็ม' && autoFullPrice ? null : String(c.value))}
                              className={"px-2.5 py-1.5 rounded-md text-xs font-medium border transition tabular-nums " + (
                                active
                                  ? "bg-primary text-on-primary border-primary shadow-sm"
                                  : "bg-surface-strong text-muted border-hairline hover:text-ink hover:bg-surface-strong/90"
                              )}>
                              {c.label} {c.hint && <span className="opacity-70 ml-0.5">· {c.hint}</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {ECOMMERCE_CHANNELS.has(channel) && (
                    <div className="mb-3 fade-in">
            <label className="text-xs uppercase tracking-wider text-muted inline-flex items-center gap-1.5 font-medium mb-1">
              เลขคำสั่งซื้อ {CHANNEL_LABELS[channel] || channel}
              <span className="text-muted-soft font-normal normal-case tracking-normal">(กันคีย์ซ้ำ · ใช้กระทบยอดโอน)</span>
            </label>
            <input
              className="input !py-2 !text-sm"
              placeholder="เช่น 2611180001234"
              value={platformOrderNo}
              onChange={e=>setPlatformOrderNo(e.target.value)}
              autoComplete="off"
            />
          </div>
                  )}
                  {ECOMMERCE_CHANNELS.has(channel) && (
                    <div className={"rounded-xl p-3 mb-3 bg-primary/5 border border-primary/15 fade-in " + (netReceivedErr ? "field-error-glow" : "")}>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs uppercase tracking-wider text-primary inline-flex items-center gap-1.5 font-medium">
                          <Icon name="store" size={12}/>
                          เงินที่ร้านได้รับ
                          {deferNet
                            ? null
                            : requiresNetReceived(channel, payment)
                              ? <span className="text-error ml-0.5">*</span>
                              : <span className="text-muted-soft ml-0.5 font-normal normal-case tracking-normal">(ทีหลังได้)</span>}
                        </label>
                        <button
                          type="button"
                          onClick={()=>setDeferNet(v=>!v)}
                          aria-pressed={deferNet}
                          className={"inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-semibold border transition flex-shrink-0 " + (
                            deferNet
                              ? "bg-primary text-on-primary border-primary"
                              : "bg-surface-strong text-muted border-hairline hover:text-ink"
                          )}
                        >
                          <Icon name={deferNet ? "check" : "calendar"} size={12}/> ใส่ทีหลัง
                        </button>
                      </div>
                      {deferNet ? (
                        <div className="flex items-center gap-2 mt-1 h-10 px-3 rounded-xl bg-primary/10 border border-primary/20 text-muted text-xs">
                          <Icon name="bell" size={14}/> จะกรอกยอดจริงภายหลังผ่านปุ่มกระดิ่ง
                        </div>
                      ) : (
                        <>
                          {netReceived !== "" && Number(netReceived) > 0 && grand > 0 && (
                            <div className="text-xs text-muted-soft tabular-nums text-right mt-1">
                              ค่าธรรมเนียม {((grand - Number(netReceived)) / grand * 100).toFixed(1)}%
                            </div>
                          )}
                          <input
                            ref={netReceivedRef}
                            type="number"
                            inputMode="decimal"
                            className="input !h-10 !rounded-xl !py-2 !text-sm mt-1 w-full"
                            placeholder={payment === 'cod'
                              ? "รู้ทีหลังก็มาแก้ในหน้าขายได้"
                              : `ยอดที่ ${CHANNEL_LABELS[channel]||channel} โอนเข้าร้าน (บาท)`}
                            value={netReceived}
                            onChange={e=>setNetReceived(e.target.value)}
                            onBlur={handleNetReceivedBlur}
                          />
                        </>
                      )}
                      <div className="text-xs text-muted-soft mt-1">
                        ใช้คำนวณกำไร · ไม่แสดงในใบเสร็จลูกค้า
                      </div>
                    </div>
                  )}

                  <details className="mb-2 group">
                  <summary className="text-[11px] uppercase tracking-[0.12em] text-muted-soft font-medium mb-1.5 cursor-pointer list-none flex items-center justify-between">
                    <span>ตัวเลือกเพิ่มเติม</span>
                    <Icon name="chevron-d" size={14} className="group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="flex gap-2 mb-2 mt-2">
                    <button type="button" onClick={()=>setTaxInvoiceModalOpen(true)}
                      className={"flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium border transition " + (taxInvoice?"text-white":"bg-surface-strong text-muted border-hairline hover:text-ink hover:bg-surface-strong/90")}
                      style={taxInvoice ? { background: 'linear-gradient(180deg, rgba(204,120,92,0.85) 0%, rgba(184,100,72,0.92) 100%)', borderColor: 'rgba(255,255,255,0.18)', boxShadow: '0 2px 8px rgba(184,100,72,0.35), 0 1px 0 rgba(255,255,255,0.18) inset' } : {}}>
                      <Icon name={taxInvoice?"check":"plus"} size={13}/> ใบกำกับภาษี
                    </button>
                    <button type="button" onClick={()=>setShowNotes(v=>!v)}
                      className={"flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium border transition " + (showNotes||notes?"text-white":"bg-surface-strong text-muted border-hairline hover:text-ink")}
                      style={showNotes||notes ? { background: 'linear-gradient(180deg, rgba(204,120,92,0.85) 0%, rgba(184,100,72,0.92) 100%)', borderColor: 'rgba(255,255,255,0.18)', boxShadow: '0 2px 8px rgba(184,100,72,0.35), 0 1px 0 rgba(255,255,255,0.18) inset' } : {}}>
                      <Icon name="edit" size={13}/> หมายเหตุ {notes && <span className="w-1.5 h-1.5 bg-surface-strong/70 rounded-full"/>}
                    </button>
                  </div>

                  {taxInvoice && (
                    <button type="button" onClick={()=>setTaxInvoiceModalOpen(true)}
                      className={"w-full text-left bg-surface-strong border rounded-md p-2.5 mb-2 fade-in flex items-center gap-2 hover:bg-surface-strong/80 transition " + (buyerNameErr ? "border-error" : "hairline")}>
                      <Icon name="receipt" size={14} className="text-primary flex-shrink-0"/>
                      <div className="flex-1 min-w-0 text-xs">
                        <div className="font-medium truncate">{buyer.name || <span className="text-error">— ยังไม่ได้กรอกชื่อ —</span>}</div>
                        <div className="text-muted-soft truncate text-xs">
                          {[buyer.taxId, buyer.invoiceNo].filter(Boolean).join(' · ') || 'แตะเพื่อกรอกข้อมูลเพิ่มเติม'}
                        </div>
                      </div>
                      <Icon name="edit" size={12} className="text-muted-soft flex-shrink-0"/>
                    </button>
                  )}

                  {showNotes && (
                    <textarea className="input !py-2 !text-sm mb-2 fade-in" rows="2" placeholder="หมายเหตุบนบิล (เช่น ลูกค้ามีรอยขีดข่วน, รอของลอตต่อ)" value={notes} onChange={e=>setNotes(e.target.value)}/>
                  )}
                  </details>

                  {/* VAT breakdown */}
                  <div className="border-t hairline pt-2 mt-1">
                    <div className="flex justify-between text-xs text-muted mb-0.5"><span>รวมก่อนลด</span><span className="tabular-nums">{fmtTHB(subtotal)}</span></div>
                    <div className="flex justify-between text-xs text-muted-soft mb-0.5"><span>ก่อนหัก VAT 7%</span><span className="tabular-nums">{fmtTHB(vatBreakdown(grand).exVat)}</span></div>
                    <div className="flex justify-between text-xs text-muted-soft"><span>VAT 7%</span><span className="tabular-nums">{fmtTHB(vatBreakdown(grand).vat)}</span></div>
                  </div>

                  <button type="button" onClick={()=>setBillExpanded(false)}
                    className="w-full inline-flex items-center justify-center gap-1 mt-2 py-1.5 text-xs text-muted hover:text-ink">
                    ยุบ <Icon name="chevron-d" size={12}/>
                  </button>
                </div>
              )}
            </div>

            {/* (4) Sticky checkout */}
            <div className="cart-checkout-sticky">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-sm text-muted">รวมทั้งสิ้น</span>
                <span className="font-display text-2xl tabular-nums">{fmtTHB(grandTween)}</span>
              </div>
              {PayButton}
              {/* Mobile mirror of the desktop missing-field chip list — same data,
                  rendered under the sticky checkout so 50+ users see exactly
                  what they still need to fill in. */}
              {showErrors && missingList.length > 0 && (
                <div className="mt-2 p-2 rounded-lg bg-error/8 border border-error/20 fade-in">
                  <div className="text-xs font-medium text-error mb-1 inline-flex items-center gap-1">
                    <Icon name="alert" size={14}/> ยังกรอกไม่ครบ — ต้องกรอก:
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {missingList.map(label => (
                      <span key={label} className="inline-flex items-center px-2 py-0.5 rounded-md bg-error/15 text-error text-xs font-medium">
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tax-invoice details — opens from the "ใบกำกับภาษี" button.
          Saving sets taxInvoice=true; "ลบใบกำกับ" clears the flag and
          all buyer fields. */}
      <Modal open={taxInvoiceModalOpen} onClose={()=>setTaxInvoiceModalOpen(false)}
        title="ข้อมูลใบกำกับภาษี"
        footer={<>
          {taxInvoice && (
            <button className="btn-secondary !text-error hover:!bg-error/10" onClick={()=>{
              setTaxInvoice(false);
              setBuyer({ name: "", taxId: "", address: "", branch: "สำนักงานใหญ่" });
              setTaxInvoiceModalOpen(false);
            }}>
              <Icon name="trash" size={14}/> ลบใบกำกับ
            </button>
          )}
          <button className="btn-secondary" onClick={()=>setTaxInvoiceModalOpen(false)}>ปิด</button>
          <button className="btn-primary" disabled={!fullBuyerValid(buyer)} onClick={()=>{
            setTaxInvoice(true);
            setTaxInvoiceModalOpen(false);
          }}>บันทึก</button>
        </>}>
        <div className="space-y-3">
          <div className="text-[11px] text-muted-soft bg-surface-soft rounded-lg px-3 py-2 border hairline">
            เลขที่ใบกำกับภาษีจะออกให้อัตโนมัติเมื่อบันทึกบิล (รันต่อเนื่องรายปี ห้ามซ้ำ)
          </div>
          <div>
            <label className="text-xs uppercase tracking-wider text-muted">ชื่อผู้ซื้อ / บริษัท <span className="text-error">*</span></label>
            <input className="input mt-1" autoFocus placeholder="เช่น บริษัท ABC จำกัด" value={buyer.name} onChange={e=>setBuyer(b=>({...b,name:e.target.value}))}/>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs uppercase tracking-wider text-muted">เลขผู้เสียภาษี <span className="text-error">*</span></label>
              <input className="input mt-1 font-mono" inputMode="numeric" maxLength={13} placeholder="10-13 หลัก" value={buyer.taxId} onChange={e=>setBuyer(b=>({...b,taxId:e.target.value.replace(/\D/g,'').slice(0,13)}))}/>
            </div>
            <div>
              <label className="text-xs uppercase tracking-wider text-muted">สำนักงานใหญ่ / สาขา</label>
              <input className="input mt-1" placeholder="สำนักงานใหญ่" value={buyer.branch} onChange={e=>setBuyer(b=>({...b,branch:e.target.value}))}/>
            </div>
          </div>
          <div>
            <label className="text-xs uppercase tracking-wider text-muted">ที่อยู่ <span className="text-error">*</span></label>
            <textarea className="input mt-1" rows="3" placeholder="ที่อยู่ผู้ซื้อ (พิมพ์ในใบกำกับภาษี)" value={buyer.address} onChange={e=>setBuyer(b=>({...b,address:e.target.value}))}/>
          </div>
        </div>
      </Modal>

      {/* Receipt modal — opens after successful sale. On close we
          clear any leftover search text from the previous bill (cashier
          may have a half-typed query lingering) and re-focus the product
          search input so the next barcode scan lands directly without
          the cashier hunting for the field. */}
      <ReceiptModal
        open={!!receiptOrderId}
        onClose={()=>{
          setReceiptOrderId(null);
          setSearch("");
          setResults([]);
          // Wait until after Modal's 220ms exit animation completes.
          // Modal's own cleanup (focus-trap) restores focus to whatever
          // had it when the modal opened (the pay button) — that fires
          // synchronously on the close commit, BEFORE rAF, so a one-frame
          // defer loses the race. 260ms is safely past the exit timer.
          setTimeout(() => {
            searchRef.current?.focus();
          }, 260);
        }}
        orderId={receiptOrderId}
      />

      {/* Camera barcode scanner — mobile/tablet only (FAB and inline button hidden on desktop). */}
      <BarcodeScannerModal
        open={scannerOpen}
        onClose={()=>setScannerOpen(false)}
        onScan={handleCameraScan}
        mode="continuous"
        title="สแกนสินค้าเข้าตะกร้า"
      />

      <PosCartSwapSheet
        open={swapLineIdx != null}
        line={swapLineIdx != null ? cart[swapLineIdx] : null}
        onClose={() => setSwapLineIdx(null)}
        onSwap={(p) => { if (swapLineIdx != null) swapCartLineProduct(swapLineIdx, p); }}
      />
    </>
  );
}

/* =========================================================
   PRODUCT FILTER RULES — extracted to src/lib/product-classify.js.
   See that module for BRAND_RULES, SERIES_RULES, SERIES_SUBS,
   MATERIAL_MAP, COLOR_MAP, PRICE_PRESETS and pure helpers
   (classifyBrand, classifySeries, parseCasioModel, enrichProduct,
   matchSubType, filterProducts, sortProducts).
========================================================= */

/* =========================================================
   PRODUCTS VIEW
========================================================= */
const PRODUCTS_PAGE = 100;

function ProductsView() {
  const toast = useToast();
  const { shop } = useShop();
  // Without products.edit the catalog is browse-only: rows don't open the
  // editor. Cost columns need products.view_cost; stock tools their own key.
  const { can, role } = usePerms();
  const canEdit = can('products.edit');
  const canSeeCost = can('products.view_cost');
  const canBulkAdjust = can('products.stock_adjust');
  const canExport = can('products.export');
  // BigSeller export is super admin only (not a grantable permission; migration 088).
  const canBigSeller = role === 'super_admin';
  // Search-first (Tier B): server search by default; full ~6k catalog loads only
  // for chip browse, advanced filter sheet, or export (shared session cache).
  const [allRows, setAllRows] = useState([]);
  const [searchRows, setSearchRows] = useState([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  // Wrapper so visitor row clicks become a no-op (the editor never opens).
  // Use this in place of `setEditing` for every "open editor" callsite.
  const openEditor = (p) => { if (canEdit) setEditing(p); };
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [exportAuthOpen, setExportAuthOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [bigSellerOpen, setBigSellerOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [exportScope, setExportScope] = useState('all');
  const [exportUserEmail, setExportUserEmail] = useState('');
  const [exportUserName, setExportUserName] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [brandPickerOpen, setBrandPickerOpen] = useState(false);
  const [bulkAdjustOpen, setBulkAdjustOpen] = useState(false);
  const [bulkAdjustUserEmail, setBulkAdjustUserEmail] = useState('');
  // Catalog display: 'grid' (Catalog Cards, default) | 'list' (legacy table/cards).
  const [viewMode, setViewMode] = useState(() => {
    try {
      const v = localStorage.getItem('times-pos.products.viewMode');
      return v === 'list' || v === 'grid' ? v : 'grid';
    } catch { return 'grid'; }
  });
  const setProductsViewMode = (k) => {
    setViewMode(k);
    try { localStorage.setItem('times-pos.products.viewMode', k); } catch { /* private mode */ }
  };
  // Paged list: PRODUCTS_PAGE rows per page keeps paint fast even when the
  // brand chip is "ทั้งหมด" (6k items). pageDir drives the slide animation.
  const [page, setPage] = useState(0);
  const [pageDir, setPageDir] = useState('next');
  const pageTopRef = useRef(null);
  // Search input uses a local state so typing stays responsive even when
  // the catalog is large (~6k rows). The debounced effect below pushes the
  // text into `filter.query` after a short idle window so the heavy
  // useMemo over the filtered list doesn't run on every keystroke.
  const [queryInput, setQueryInput] = useState('');
  const prevSearchQueryRef = useRef('');
  const prevBrowseModeRef = useRef(false);
  const [filter, setFilter] = useState({
    query: '',
    brand: 'all',           // all | casio | citizen | seiko | alba | other
    series: '',             // gshock | babyg | edifice | protrek | standard (casio only)
    subType: '',            // SERIES_SUBS[*].id
    material: '',           // MATERIAL_MAP key
    color: '',              // COLOR_MAP key '1'..'9'
    minPrice: 0,
    maxPrice: 0,
    inStockOnly: false,
    sort: 'newest',         // newest | stock-desc | oldest | price-asc | price-desc | name
  });

  // Debounce: 180ms idle before the typed text becomes a filter input. Short
  // enough to feel instant, long enough to skip work between keystrokes.
  // Barcode-length strings (>=8 digits, no dashes/spaces) flush immediately
  // so a USB scanner's full code triggers the exact-match path on the same
  // tick — no perceptible "the scanner missed" delay.
  useEffect(() => {
    const trimmed = queryInput.trim();
    const looksLikeBarcode = /^\d{8,}$/.test(trimmed);
    if (looksLikeBarcode) {
      setFilter(f => (f.query === queryInput ? f : { ...f, query: queryInput }));
      return;
    }
    const t = setTimeout(() => {
      setFilter(f => (f.query === queryInput ? f : { ...f, query: queryInput }));
    }, 180);
    return () => clearTimeout(t);
  }, [queryInput]);

  useEffect(() => {
    if (!canBulkAdjust) return;
    sb.auth.getSession().then(({ data }) => {
      setBulkAdjustUserEmail(data.session?.user?.email || '');
    });
  }, [canBulkAdjust]);

  const loadTaxonomy = useCallback(async () => {
    const [b, c] = await Promise.all([
      sb.from('brands').select('*').order('name'),
      sb.from('categories').select('*').order('name'),
    ]);
    setBrands(b.data || []);
    setCategories(c.data || []);
  }, []);

  const loadProducts = useCallback(async ({ force = false } = {}) => {
    const { bundle, error, fromCache } = await getProductListBundle(sb, { force });
    if (!fromCache) setLoading(true);
    if (error) {
      toast.push('โหลดสินค้าไม่ได้: ' + (error.message || mapError(error)), 'error');
      setLoading(false);
      return false;
    }

    const imgMap = bundle.imageByProductId;
    const enriched = (bundle.products || []).map(p => enrichProduct({
      ...p,
      _imageRow: imgMap.get(p.id) || null,
    }));
    setAllRows(enriched);
    setCatalogLoaded(true);
    setLoading(false);

    const orphans = enriched.filter(p => p._brand === 'other');
    if (orphans.length) {
      // eslint-disable-next-line no-console
      console.info('[ProductsView] %d products fell into "อื่น ๆ" — sample names:',
        orphans.length, orphans.slice(0, 20).map(p => p.name));
    }
    return true;
  }, [toast]);

  const ensureBrowseCatalog = useCallback(async ({ force = false } = {}) => {
    if (catalogLoaded && !force) return true;
    return loadProducts({ force });
  }, [catalogLoaded, loadProducts]);

  useEffect(() => { loadTaxonomy(); }, [loadTaxonomy]);

  // Server search when not in browse/chip mode (default path — no 6k fetch).
  useEffect(() => {
    if (catalogLoaded && needsBrowseCatalog(filter)) return;

    const q = filter.query.trim();
    if (!q) {
      setSearchRows([]);
      setSearchLoading(false);
      return;
    }

    let cancelled = false;
    setSearchLoading(true);
    const t = setTimeout(async () => {
      const { data, error } = await searchProducts(sb, q);
      if (cancelled) return;
      if (error) {
        toast.push('ค้นหาไม่ได้: ' + mapError(error), 'error');
        setSearchRows([]);
      } else {
        setSearchRows((data || []).map(p => enrichProduct(p)));
      }
      setSearchLoading(false);
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [filter, catalogLoaded, toast]);
  useEffect(() => {
    try {
      if (sessionStorage.getItem(PRODUCTS_EXPORT_PENDING_KEY) === '1') {
        sessionStorage.removeItem(PRODUCTS_EXPORT_PENDING_KEY);
        ensureBrowseCatalog().then((ok) => { if (ok) setExportOpen(true); });
      }
    } catch { /* private mode */ }
  }, [ensureBrowseCatalog]);
  useEffect(() => {
    if (!exportAuthOpen && !exportOpen) return;
    sb.auth.getUser().then(({ data }) => {
      const user = data?.user;
      setExportUserEmail(user?.email || '');
      setExportUserName(exporterDisplayName(user));
    });
  }, [exportAuthOpen, exportOpen]);
  // Realtime: stock-only UPDATE patches one row in memory; INSERT/DELETE or
  // catalog field changes debounce a full reload.
  useEffect(() => {
    const { schedule: scheduleReload, dispose } = createDebouncedInvalidate({
      debounceMs: 300,
      minIntervalMs: 5000,
      onInvalidate: () => {
        invalidateProductCatalogCache();
        setCatalogLoaded(false);
        loadProducts({ force: true });
      },
    });

    const patchStockIfOnlyChange = (payload) => {
      const n = payload?.new;
      const o = payload?.old;
      if (!n?.id || payload.eventType !== 'UPDATE') return false;
      const ignore = new Set(['current_stock', 'updated_at']);
      const keys = new Set([...Object.keys(n), ...Object.keys(o || {})]);
      for (const k of keys) {
        if (ignore.has(k)) continue;
        if (String(n[k] ?? '') !== String(o?.[k] ?? '')) return false;
      }
      if (n.current_stock === o?.current_stock) return false;
      patchProductStockInCache(n.id, n.current_stock);
      const patchRow = (p) => (p.id === n.id
        ? enrichProduct({ ...p, current_stock: n.current_stock })
        : p);
      setAllRows(rows => rows.map(patchRow));
      setSearchRows(rows => rows.map(patchRow));
      return true;
    };

    const unsubs = [
      subscribeTable(sb, 'products', (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'DELETE') {
          scheduleReload();
          return;
        }
        if (!patchStockIfOnlyChange(payload)) scheduleReload();
      }),
    ];
    return () => {
      dispose();
      unsubs.forEach(u => u());
    };
  }, [loadProducts]);

  const brandName = (id) => brands.find(b => b.id === id)?.name;
  const catName   = (id) => categories.find(c => c.id === id)?.name;

  const browseMode = catalogLoaded && needsBrowseCatalog(filter);

  // Server-search default sort: stock high → low. Browse/chip mode keeps newest.
  useEffect(() => {
    const q = filter.query.trim();
    const prevQ = prevSearchQueryRef.current.trim();
    const wasBrowse = prevBrowseModeRef.current;
    prevSearchQueryRef.current = filter.query;
    prevBrowseModeRef.current = browseMode;

    if (browseMode) {
      if (filter.sort === 'stock-desc') {
        setFilter(f => (f.sort === 'stock-desc' ? { ...f, sort: 'newest' } : f));
      }
      return;
    }

    if (q && (!prevQ || wasBrowse)) {
      setFilter(f => ({ ...f, sort: 'stock-desc' }));
    } else if (!q && prevQ) {
      setFilter(f => (f.sort === 'stock-desc' ? { ...f, sort: 'newest' } : f));
    }
  }, [filter.query, filter.sort, browseMode]);

  // ===== Filter + sort + pagination =====
  const filtered = useMemo(() => {
    if (browseMode) {
      return sortProducts(filterProducts(allRows, filter), filter.sort);
    }
    if (filter.query.trim()) {
      let d = searchRows;
      if (filter.inStockOnly) d = d.filter(p => Number(p.current_stock) > 0);
      return sortProducts(d, filter.sort);
    }
    return [];
  }, [browseMode, allRows, searchRows, filter]);

  const pages = pageCount(filtered.length, PRODUCTS_PAGE);
  const safePage = Math.min(page, pages - 1);
  const pageStart = safePage * PRODUCTS_PAGE;
  const visibleRows = useMemo(
    () => filtered.slice(pageStart, pageStart + PRODUCTS_PAGE),
    [filtered, pageStart],
  );
  const goPage = useCallback((next) => {
    const target = Math.max(0, Math.min(next, pages - 1));
    if (target === safePage) return;
    setPageDir(target > safePage ? 'next' : 'prev');
    setPage(target);
    pageTopRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [pages, safePage]);
  const productsTiktokIds = useMemo(() => visibleRows.map(p => p.id), [visibleRows]);
  const { connected: tiktokBadgeOn, mappingsByProductId: tiktokBadgeByProductId } =
    useTikTokProductMappings(productsTiktokIds);

  // Back to page 1 whenever the filter changes.
  useEffect(() => { setPage(0); setPageDir('next'); }, [filter]);

  // ===== Cascading state setters (parent change resets children) =====
  const setBrand = (b) => {
    if (b !== 'all') ensureBrowseCatalog();
    setFilter(f => ({ ...f, brand: b, series: '', subType: '', material: '', color: '' }));
  };
  const setSeries  = (s) => setFilter(f => ({ ...f, series: s,  subType: '', material: '', color: '' }));
  const setSubType = (s) => setFilter(f => ({ ...f, subType: s, material: '', color: '' }));

  const openFilterSheet = () => {
    ensureBrowseCatalog();
    setSheetOpen(true);
  };

  const openExport = () => {
    ensureBrowseCatalog().then((ok) => { if (ok) setExportAuthOpen(true); });
  };

  // ===== Facet counts =====
  const brandCounts = useMemo(() => {
    if (!catalogLoaded) return { all: null };
    const c = { all: allRows.length };
    allRows.forEach(p => { c[p._brand] = (c[p._brand] || 0) + 1; });
    return c;
  }, [allRows, catalogLoaded]);

  const seriesCounts = useMemo(() => {
    if (filter.brand !== 'casio') return {};
    const c = { __total: 0 };
    allRows.forEach(p => {
      if (p._brand !== 'casio') return;
      c.__total++;
      if (p._series) c[p._series] = (c[p._series] || 0) + 1;
    });
    return c;
  }, [allRows, filter.brand]);

  const subTypeCounts = useMemo(() => {
    if (filter.brand !== 'casio' || !filter.series) return {};
    const subs = SERIES_SUBS[filter.series] || [];
    if (!subs.length) return {};
    const base = allRows.filter(p => p._brand === 'casio' && p._series === filter.series);
    const c = { __total: base.length };
    subs.forEach(s => { c[s.id] = base.filter(p => matchSubType(p, s)).length; });
    return c;
  }, [allRows, filter.brand, filter.series]);

  // Material/color counts respect the currently-applied series + subtype + price
  // (so the sheet shows "real" availability, not catalog-wide totals).
  const materialCounts = useMemo(() => {
    if (filter.brand !== 'casio') return {};
    const base = filterProducts(allRows, { ...filter, material: '', color: '' });
    const c = {};
    base.forEach(p => { if (p._material) c[p._material] = (c[p._material] || 0) + 1; });
    return c;
  }, [allRows, filter]);

  const colorCounts = useMemo(() => {
    if (filter.brand !== 'casio') return {};
    const base = filterProducts(allRows, { ...filter, color: '' });
    const c = {};
    base.forEach(p => { if (p._color) c[p._color] = (c[p._color] || 0) + 1; });
    return c;
  }, [allRows, filter]);

  // Active price preset (for highlighting + closing chip)
  const activePricePreset = PRICE_PRESETS.find(p => p.min === filter.minPrice && p.max === filter.maxPrice);

  // Badge count on the "ตัวกรอง" button (price + material + color + stock)
  const advancedCount = (filter.material ? 1 : 0) + (filter.color ? 1 : 0)
    + ((filter.minPrice > 0 || filter.maxPrice > 0) ? 1 : 0)
    + (filter.inStockOnly ? 1 : 0)
    + (filter.series ? 1 : 0) + (filter.subType ? 1 : 0);

  const hasAnyFilter = !!filter.query || filter.brand !== 'all' || !!filter.series
    || !!filter.subType || !!filter.material || !!filter.color
    || filter.minPrice > 0 || filter.maxPrice > 0 || filter.inStockOnly;

  const clearAll = () => {
    setQueryInput('');
    setFilter(f => ({
      query: '', brand: 'all', series: '', subType: '', material: '', color: '',
      minPrice: 0, maxPrice: 0, inStockOnly: false, sort: f.sort,
    }));
  };

  const save = async (p) => {
    try {
      // Catalog-only fields. Stock & cost lifecycle is owned by stock_movements
      // (see StockMovementForm + create_stock_movement_with_items RPC), so we
      // strip current_stock from update payloads and force it to 0 on insert.
      const payload = {
        name: p.name, barcode: p.barcode || null,
        retail_price: p.retail_price || 0,
        brand_id: p.brand_id || null,
        category_id: p.category_id || null,
      };
      if (p.id) {
        payload.cost_price = p.cost_price || 0;
        // updated_at stamped server-side (see tg_set_updated_at trigger).
        const { error } = await sb.from('products').update(payload).eq('id', p.id);
        if (error) throw error;
        toast.push("บันทึกสินค้าสำเร็จ", "success");
      } else {
        payload.cost_price = Number(p.cost_price) || 0;
        payload.current_stock = 0;
        const { error } = await sb.from('products').insert(payload);
        if (error) throw error;
        toast.push("เพิ่มสินค้าสำเร็จ — ไปหน้า \"รับเข้า\" เพื่อเพิ่มสต็อก", "success");
      }
      setEditing(null);
      invalidateProductCatalogCache();
      const wasCatalogLoaded = catalogLoaded;
      setCatalogLoaded(false);
      if (needsBrowseCatalog(filter) || wasCatalogLoaded) {
        loadProducts({ force: true });
      } else if (filter.query.trim()) {
        const { data, error } = await searchProducts(sb, filter.query.trim());
        if (!error) setSearchRows((data || []).map(p => enrichProduct(p)));
      }
    } catch (e) {
      toast.push("บันทึกไม่ได้: " + e.message, "error");
    }
  };

  const addBrand = async (name) => {
    const t = (name || "").trim(); if (!t) return null;
    const { data, error } = await sb.from('brands').insert({ name: t }).select().single();
    if (error) { toast.push("เพิ่มแบรนด์ไม่ได้: " + mapError(error), 'error'); return null; }
    setBrands(b => [...b, data].sort((a, b) => a.name.localeCompare(b.name)));
    return data.id;
  };
  const addCategory = async (name) => {
    const t = (name || "").trim(); if (!t) return null;
    const { data, error } = await sb.from('categories').insert({ name: t }).select().single();
    if (error) { toast.push("เพิ่มหมวดไม่ได้: " + mapError(error), 'error'); return null; }
    setCategories(c => [...c, data].sort((a, b) => a.name.localeCompare(b.name)));
    return data.id;
  };

  const chipCls = (active) =>
    "px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap inline-flex items-center gap-1 " +
    (active
      ? "lg-tile-dark"
      : "lg-tile text-muted hover:text-ink");

  const brandFilterLabel = filter.brand === 'all'
    ? 'ทั้งหมด'
    : (BRAND_RULES.find((b) => b.id === filter.brand)?.label || filter.brand);

  // Phone/tablet: these live behind one "เครื่องมือ" button. Side by side they
  // were wider than the screen and pushed the bottom menu out of view.
  const toolActions = [
    canExport && { label: 'Export สต็อกเป็น CSV', icon: 'csv-export', run: openExport },
    canBigSeller && { label: 'Export ไป BigSeller', icon: 'download', run: () => setBigSellerOpen(true) },
    canBigSeller && { label: 'รวมสินค้าซ้ำ', icon: 'link', run: () => setMergeOpen(true) },
    canBulkAdjust && { label: 'ปรับสต็อกกลุ่ม', icon: 'bulk-adjust', run: () => setBulkAdjustOpen(true) },
  ].filter(Boolean);

  const openBrandPicker = () => {
    ensureBrowseCatalog();
    setBrandPickerOpen(true);
  };

  return (
    <div className="px-4 py-4 lg:px-10 lg:py-6 lg:h-[calc(100vh-180px)] lg:flex lg:flex-col">
      {/* Toolbar: 2 rows mobile — search+filter / sort+actions; 1 row on lg+ */}
      <div className="products-toolbar mb-2 flex-shrink-0">
        <div className="products-toolbar__line products-toolbar__line--search">
          <div className="products-search-wrap">
            <span className="products-search-icon" aria-hidden="true">
              <Icon name="search" size={17} strokeWidth={2.25}/>
            </span>
            <input
              className={"input products-search-input w-full !h-11 !text-sm" + (queryInput ? ' has-clear' : '')}
              placeholder="ชื่อรุ่น หรือ บาร์โค้ด"
              value={queryInput}
              onChange={e=>setQueryInput(e.target.value)}
              autoFocus={!isMobileViewport()}
            />
            {queryInput && (
              <button
                type="button"
                onClick={()=>{ setQueryInput(''); setFilter(f=>({...f, query: ''})); }}
                className="products-search-clear"
                aria-label="ล้างคำค้น"
              >
                <Icon name="x" size={14}/>
              </button>
            )}
            <button
              type="button"
              className="scan-inline-btn scan-inline-btn--in-field"
              onClick={()=>setScannerOpen(true)}
              aria-label="สแกนด้วยกล้อง"
            >
              <Icon name="camera" size={17}/>
            </button>
          </div>
          <button
            type="button"
            className="products-toolbar__filter products-toolbar__icon-btn btn-secondary relative icon-btn-44 !p-0 !w-11 !h-11 flex-shrink-0"
            onClick={openFilterSheet}
            title="ตัวกรองขั้นสูง (วัสดุ / สี / ราคา / สต็อก)"
            aria-label="ตัวกรองขั้นสูง"
          >
            <Icon name="sliders-h" size={20} strokeWidth={1.75}/>
            {advancedCount > 0 && (
              <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-on-primary text-[10px] font-bold tabular-nums border border-canvas">
                {advancedCount}
              </span>
            )}
          </button>
          {toolActions.length > 0 && (
            <button
              type="button"
              className="products-toolbar__icon-btn btn-secondary icon-btn-44 !p-0 !w-11 !h-11 lg:hidden"
              onClick={() => setToolsOpen(true)}
              aria-label="เครื่องมือเพิ่มเติม"
              aria-haspopup="dialog"
            >
              <Icon name="menu" size={20}/>
            </button>
          )}
        </div>
        <div className="products-toolbar__line products-toolbar__line--controls">
          <select
            className="input products-toolbar__sort !py-1.5 !text-sm !h-11"
            value={filter.sort}
            onChange={e=>setFilter(f=>({...f, sort: e.target.value}))}
            aria-label="เรียงลำดับสินค้า"
          >
            <option value="newest">ใหม่ล่าสุด</option>
            <option value="stock-desc">สต็อก มาก → น้อย</option>
            <option value="oldest">เก่าสุด</option>
            <option value="price-asc">ราคา ต่ำ → สูง</option>
            <option value="price-desc">ราคา สูง → ต่ำ</option>
            <option value="name">ชื่อรุ่น A-Z</option>
          </select>
          <button
            type="button"
            className="products-toolbar__brand btn-secondary !h-11 !px-2.5 !text-sm lg:hidden"
            onClick={openBrandPicker}
            aria-label="เลือกแบรนด์"
          >
            <Icon name="tag" size={14} className="shrink-0"/>
            <span className="truncate max-w-[5rem]">{brandFilterLabel}</span>
            <Icon name="chevron-d" size={12} className="shrink-0 opacity-70"/>
          </button>
          <KindTabs
            className="products-view-tabs"
            ariaLabel="รูปแบบการแสดงผลสินค้า"
            current={viewMode}
            onChange={setProductsViewMode}
            Icon={Icon}
            tabs={[
              { k: 'grid', label: 'การ์ด', shortLabel: 'การ์ด', icon: 'layout-grid' },
              { k: 'list', label: 'รายการ', shortLabel: 'รายการ', icon: 'layout-list' },
            ]}
          />
          <div className="hidden lg:contents">
          {canExport && (
          <button
            type="button"
            className="products-toolbar__export products-toolbar__icon-btn btn-secondary icon-btn-44 !p-0 !w-11 !h-11 flex-shrink-0"
            onClick={openExport}
            title="Export สต็อกเป็น CSV"
            aria-label="Export สต็อกเป็น CSV"
          >
            <Icon name="csv-export" size={20} strokeWidth={1.75}/>
          </button>
          )}
          {canBigSeller && (
            <button
              type="button"
              className="products-toolbar__bigseller btn-secondary !h-11 !px-2.5 !text-sm whitespace-nowrap flex-shrink-0 inline-flex items-center gap-1.5"
              onClick={() => setBigSellerOpen(true)}
              title="Export ไป BigSeller"
            >
              <Icon name="download" size={16} className="shrink-0"/>
              <span className="hidden sm:inline">Export ไป BigSeller</span>
            </button>
          )}
          {canBigSeller && (
            <button
              type="button"
              className="products-toolbar__merge btn-secondary !h-11 !px-2.5 !text-sm whitespace-nowrap flex-shrink-0 inline-flex items-center gap-1.5"
              onClick={() => setMergeOpen(true)}
              title="รวมสินค้าซ้ำ"
            >
              <Icon name="link" size={16} className="shrink-0"/>
              <span className="hidden sm:inline">รวมสินค้าซ้ำ</span>
            </button>
          )}
          {canBulkAdjust && (
            <button
              type="button"
              className="products-toolbar__bulk-adjust btn-secondary !h-11 !px-2.5 !text-sm whitespace-nowrap flex-shrink-0 inline-flex items-center gap-1.5"
              onClick={() => setBulkAdjustOpen(true)}
              title="ปรับสต็อกหลายรายการ"
            >
              <Icon name="bulk-adjust" size={16} className="shrink-0"/>
              <span className="hidden sm:inline">ปรับสต็อกกลุ่ม</span>
            </button>
          )}
          </div>
        </div>
      </div>

      <BottomSheet open={toolsOpen} onClose={() => setToolsOpen(false)} title="เครื่องมือ">
        <div className="p-3 grid gap-2">
          {toolActions.map((a) => (
            <button key={a.label} type="button" className="btn-secondary w-full !justify-start gap-3 !h-12"
              onClick={() => { setToolsOpen(false); a.run(); }}>
              <Icon name={a.icon} size={18}/> {a.label}
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* Brand chips — desktop only; mobile uses picker button */}
      <div className="hidden lg:flex gap-1.5 mb-2 flex-shrink-0 overflow-x-auto pb-1 scrollbar-thin">
        <button type="button" onClick={()=>setBrand('all')} className={chipCls(filter.brand === 'all')}>
          ทั้งหมด {catalogLoaded && <span className="opacity-60 tabular-nums">{brandCounts.all || 0}</span>}
        </button>
        {BRAND_RULES.map(b => {
          const count = catalogLoaded ? (brandCounts[b.id] || 0) : null;
          if (catalogLoaded && count === 0 && filter.brand !== b.id) return null;
          return (
            <button key={b.id} type="button" onClick={()=>setBrand(b.id)} className={chipCls(filter.brand === b.id)}>
              {b.label}{count != null && <span className="opacity-60 tabular-nums"> {count}</span>}
            </button>
          );
        })}
      </div>

      {/* Series chips — desktop only; mobile uses filter sheet */}
      {filter.brand === 'casio' && (
        <div className="hidden lg:flex gap-1.5 mb-2 flex-shrink-0 overflow-x-auto pb-1 scrollbar-thin">
          <button type="button" onClick={()=>setSeries('')} className={chipCls(!filter.series)}>
            ทุก Series <span className="opacity-60 tabular-nums">{seriesCounts.__total || 0}</span>
          </button>
          {SERIES_RULES.map(s => {
            const count = seriesCounts[s.id] || 0;
            if (count === 0 && filter.series !== s.id) return null;
            return (
              <button key={s.id} type="button" onClick={()=>setSeries(s.id)} className={chipCls(filter.series === s.id)}>
                {s.label} <span className="opacity-60 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {filter.brand === 'casio' && filter.series && SERIES_SUBS[filter.series] && (
        <div className="hidden lg:flex gap-1.5 mb-2 flex-shrink-0 overflow-x-auto pb-1 scrollbar-thin">
          <button type="button" onClick={()=>setSubType('')} className={chipCls(!filter.subType)}>
            ทุกประเภท <span className="opacity-60 tabular-nums">{subTypeCounts.__total || 0}</span>
          </button>
          {SERIES_SUBS[filter.series].map(s => {
            const count = subTypeCounts[s.id] || 0;
            if (count === 0 && filter.subType !== s.id) return null;
            return (
              <button key={s.id} type="button" onClick={()=>setSubType(s.id)} className={chipCls(filter.subType === s.id)}>
                {s.label} <span className="opacity-60 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Active advanced-filter chips (price / material / color / stock) — closeable */}
      {(filter.material || filter.color || filter.series || filter.subType || activePricePreset || filter.minPrice > 0 || filter.maxPrice > 0 || filter.inStockOnly) && (
        <div className="flex flex-wrap gap-1.5 mb-2 items-center flex-shrink-0">
          {activePricePreset
            ? <button type="button" onClick={()=>setFilter(f=>({...f, minPrice:0, maxPrice:0}))}
                className="px-2.5 py-1 rounded-full text-xs bg-primary/10 text-primary border border-primary/20 inline-flex items-center gap-1.5 hover:bg-primary/20">
                <Icon name="tag" size={11}/> {activePricePreset.label}
                <Icon name="x" size={11} className="opacity-70"/>
              </button>
            : (filter.minPrice > 0 || filter.maxPrice > 0) && (
              <button type="button" onClick={()=>setFilter(f=>({...f, minPrice:0, maxPrice:0}))}
                className="px-2.5 py-1 rounded-full text-xs bg-primary/10 text-primary border border-primary/20 inline-flex items-center gap-1.5 hover:bg-primary/20">
                <Icon name="tag" size={11}/>
                {filter.minPrice > 0 && filter.maxPrice > 0 ? `฿${filter.minPrice.toLocaleString()}–${filter.maxPrice.toLocaleString()}`
                  : filter.minPrice > 0 ? `≥ ฿${filter.minPrice.toLocaleString()}`
                  : `≤ ฿${filter.maxPrice.toLocaleString()}`}
                <Icon name="x" size={11} className="opacity-70"/>
              </button>
            )
          }
          {filter.material && MATERIAL_MAP[filter.material] && (
            <button type="button" onClick={()=>setFilter(f=>({...f, material: '', color: ''}))}
              className="px-2.5 py-1 rounded-full text-xs bg-primary/10 text-primary border border-primary/20 inline-flex items-center gap-1.5 hover:bg-primary/20">
              วัสดุ: {MATERIAL_MAP[filter.material].label}
              <Icon name="x" size={11} className="opacity-70"/>
            </button>
          )}
          {filter.color && COLOR_MAP[filter.color] && (
            <button type="button" onClick={()=>setFilter(f=>({...f, color: ''}))}
              className="px-2.5 py-1 rounded-full text-xs bg-primary/10 text-primary border border-primary/20 inline-flex items-center gap-1.5 hover:bg-primary/20">
              <span className="inline-block w-3 h-3 rounded-full border border-white/40" style={{background: COLOR_MAP[filter.color].hex}}/>
              สี: {COLOR_MAP[filter.color].label}
              <Icon name="x" size={11} className="opacity-70"/>
            </button>
          )}
          {filter.inStockOnly && (
            <button type="button" onClick={()=>setFilter(f=>({...f, inStockOnly: false}))}
              className="px-2.5 py-1 rounded-full text-xs bg-primary/10 text-primary border border-primary/20 inline-flex items-center gap-1.5 hover:bg-primary/20">
              <Icon name="check" size={11}/> เฉพาะของพร้อมขาย
              <Icon name="x" size={11} className="opacity-70"/>
            </button>
          )}
          {filter.series && SERIES_RULES.find(s => s.id === filter.series) && (
            <button type="button" onClick={()=>setSeries('')}
              className="px-2.5 py-1 rounded-full text-xs bg-primary/10 text-primary border border-primary/20 inline-flex items-center gap-1.5 hover:bg-primary/20">
              {SERIES_RULES.find(s => s.id === filter.series).label}
              <Icon name="x" size={11} className="opacity-70"/>
            </button>
          )}
          {filter.subType && filter.series && SERIES_SUBS[filter.series]?.find(s => s.id === filter.subType) && (
            <button type="button" onClick={()=>setSubType('')}
              className="px-2.5 py-1 rounded-full text-xs bg-primary/10 text-primary border border-primary/20 inline-flex items-center gap-1.5 hover:bg-primary/20">
              {SERIES_SUBS[filter.series].find(s => s.id === filter.subType).label}
              <Icon name="x" size={11} className="opacity-70"/>
            </button>
          )}
          {hasAnyFilter && (
            <button type="button" onClick={clearAll}
              className="px-2.5 py-1 rounded-full text-xs text-muted hover:text-ink inline-flex items-center gap-1 underline underline-offset-2">
              <Icon name="x" size={11}/> ล้างทั้งหมด
            </button>
          )}
        </div>
      )}

      {/* Result count */}
      <div className="text-xs text-muted mb-2 flex-shrink-0 flex items-center gap-2">
        <span>พบ <span className="font-medium text-ink tabular-nums">{filtered.length.toLocaleString('th-TH')}</span> รายการ</span>
        {pages > 1 && (
          <span className="text-muted-soft tabular-nums">
            · แสดง {(pageStart + 1).toLocaleString('th-TH')}–{(pageStart + visibleRows.length).toLocaleString('th-TH')} · หน้า {safePage + 1}/{pages}
          </span>
        )}
        {hasAnyFilter && filtered.length === 0 && (
          <button type="button" onClick={clearAll} className="ml-auto text-primary hover:underline">ล้างตัวกรอง</button>
        )}
      </div>

      {/* Catalog grid (default) — same outer frame as list mode */}
      {viewMode === 'grid' && (
        <div className="flex flex-col flex-1 min-h-0 card-canvas overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto product-catalog-scroll">
            {(loading && browseMode) || (searchLoading && !browseMode) ? (
              <div className="p-4 text-muted text-sm flex items-center gap-2">
                <span className="spinner"/>
                {browseMode ? 'กำลังโหลดสินค้า...' : 'กำลังค้นหา...'}
              </div>
            ) : (
              <div
                key={'pg' + safePage}
                ref={pageTopRef}
                className={'product-catalog-grid page-anim page-anim--' + pageDir}
              >
                {!loading && !searchLoading && filtered.length === 0 && (
                  <div className="product-catalog-empty">
                    {browseMode && hasAnyFilter ? 'ไม่พบสินค้าตรงกับตัวกรอง'
                      : filter.query.trim() ? 'ไม่พบสินค้า — ลองคำค้นอื่น'
                      : 'พิมพ์ชื่อรุ่นหรือบาร์โค้ดเพื่อค้นหา'}
                  </div>
                )}
                {visibleRows.map(p => (
                  <ProductCatalogCard
                    key={p.id}
                    product={p}
                    canEdit={canEdit}
                    showCost={canSeeCost}
                    onOpen={openEditor}
                    showTikTokBadge={tiktokBadgeOn}
                    tiktokMapping={tiktokBadgeByProductId[p.id] || null}
                    isNew={isNewProduct(p)}
                  />
                ))}
              </div>
            )}
            <Pager page={safePage} count={pages} onChange={goPage} className="pt-3 pb-4"/>
          </div>
        </div>
      )}

      {/* Legacy list: desktop table */}
      {viewMode === 'list' && (
      <div className="hidden lg:flex lg:flex-col lg:flex-1 lg:min-h-0 card-canvas overflow-hidden">
        <div className="grid grid-cols-12 px-4 py-3 text-xs uppercase tracking-wider text-muted border-b hairline bg-surface-soft flex-shrink-0">
          <div className="col-span-3">ชื่อรุ่น</div>
          <div className="col-span-2">บาร์โค้ด</div>
          <div className="col-span-2 text-right" title="ทุนตั้งต้น (catalog)">{canSeeCost ? 'ทุนตั้งต้น' : ''}</div>
          <div className="col-span-3 text-center">ราคาป้าย</div>
          <div className="col-span-2 text-center">คงเหลือ</div>
        </div>
        <div className="flex-1 overflow-y-auto min-h-0">
          {loading && browseMode && <SkeletonRows n={8} label="กำลังโหลดสินค้า" />}
          {searchLoading && !browseMode && <SkeletonRows n={4} label="กำลังค้นหา" />}
          {!loading && !searchLoading && filtered.length===0 && (
            <div className="p-6 text-muted text-sm text-center">
              {browseMode && hasAnyFilter ? 'ไม่พบสินค้าตรงกับตัวกรอง'
                : filter.query.trim() ? 'ไม่พบสินค้า — ลองคำค้นอื่น'
                : 'พิมพ์ชื่อรุ่นหรือบาร์โค้ดเพื่อค้นหา'}
            </div>
          )}
          <div key={'pg' + safePage} ref={pageTopRef} className={'page-anim page-anim--' + pageDir}>
          {visibleRows.map(p => {
            const fmtPlain = (n) => roundMoney(n).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
            const stockRowCls = Number(p.current_stock) > 0 ? 'product-row--in-stock' : 'product-row--out-of-stock';
            return (
              <div key={p.id}
                className={"product-row " + stockRowCls + " grid grid-cols-12 px-4 py-3.5 items-center border-b hairline last:border-0 transition-colors " + (canEdit ? "hover:bg-surface-strong/40 cursor-pointer" : "cursor-default")}
                onClick={canEdit ? (()=>openEditor(p)) : undefined}>
                <div className="col-span-3 font-medium truncate flex items-center gap-2.5">
                  <ProductThumb product={p} size="sm" />
                  <span className="truncate inline-flex items-center gap-1.5 min-w-0">
                    {p.name}
                    {tiktokBadgeOn && tiktokBadgeByProductId[p.id] && (
                      <TikTokLinkedBadge mapping={tiktokBadgeByProductId[p.id]} productId={p.id} />
                    )}
                    {isNewProduct(p) && <span className="new-product-badge ml-1.5 align-middle">ใหม่</span>}
                  </span>
                </div>
                <div className="col-span-2 font-mono text-sm text-muted truncate">{p.barcode||'—'}</div>
                <div className="col-span-2 text-right tabular-nums font-medium text-ink">{canSeeCost ? fmtPlain(p.cost_price) : ''}</div>
                <div className="col-span-3 flex justify-center">
                  <div className="price-gem">
                    <span className="price-gem__num">{fmtPlain(p.retail_price)}</span>
                  </div>
                </div>
                <div className="col-span-2 flex justify-center">
                  <div className={
                    'stock-gem stock-gem--md ' +
                    (p.current_stock <= 0 ? 'stock-gem--out' : 'stock-gem--in')
                  }>
                    <span className="stock-gem__num">{p.current_stock}</span>
                  </div>
                </div>
              </div>
            );
          })}
          </div>
          {pages > 1 && (
            <div className="p-3 border-t hairline">
              <Pager page={safePage} count={pages} onChange={goPage}/>
            </div>
          )}
        </div>
      </div>
      )}

      {/* Legacy list: mobile cards */}
      {viewMode === 'list' && (
      <div className="lg:hidden space-y-2">
        {(loading && browseMode) && <div className="p-4 text-muted text-sm flex items-center gap-2"><span className="spinner"/>กำลังโหลด...</div>}
        {searchLoading && !browseMode && <div className="p-4 text-muted text-sm flex items-center gap-2"><span className="spinner"/>กำลังค้นหา...</div>}
        {!loading && !searchLoading && filtered.length===0 && (
          <div className="p-4 text-muted text-sm text-center">
            {browseMode && hasAnyFilter ? 'ไม่พบสินค้าตรงกับตัวกรอง'
              : filter.query.trim() ? 'ไม่พบสินค้า — ลองคำค้นอื่น'
              : 'พิมพ์ชื่อรุ่นหรือบาร์โค้ดเพื่อค้นหา'}
          </div>
        )}
        <div key={'pg' + safePage} ref={pageTopRef} className={'page-anim page-anim--' + pageDir}>
        {visibleRows.map(p => {
          const stockRowCls = Number(p.current_stock) > 0 ? 'product-row--in-stock' : 'product-row--out-of-stock';
          return (
            <div key={p.id}
              className={"product-row " + stockRowCls + " card-canvas p-3.5 flex items-center gap-3 " + (canEdit ? "pressable" : "cursor-default")}
              onClick={canEdit ? (()=>openEditor(p)) : undefined}>
              <ProductThumb product={p} size="md" />
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate text-[15px] flex items-center gap-1.5 min-w-0">
                  <span className="truncate">{p.name}</span>
                  {tiktokBadgeOn && tiktokBadgeByProductId[p.id] && (
                    <TikTokLinkedBadge mapping={tiktokBadgeByProductId[p.id]} productId={p.id} />
                  )}
                  {isNewProduct(p) && <span className="new-product-badge ml-1.5 align-middle shrink-0">ใหม่</span>}
                </div>
                <div className="flex items-baseline gap-2 mt-1.5 min-w-0 text-sm">
                  <span className="tabular-nums text-primary truncate">ป้าย {roundMoney(p.retail_price).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
                  {canSeeCost && (<>
                  <span className="text-muted-soft leading-none">|</span>
                  <span className="tabular-nums truncate text-ink font-medium">ต้นทุน {roundMoney(p.cost_price).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
                  </>)}
                </div>
                {p.barcode && (
                  <div className="flex items-center gap-1 mt-1 text-[11px] text-muted-soft font-mono" title={p.barcode}>
                    <Icon name="barcode" size={12} className="shrink-0"/>
                    <span>···{String(p.barcode).slice(-4)}</span>
                  </div>
                )}
              </div>
              <div className={
                'stock-gem stock-gem--lg ' +
                (p.current_stock <= 0 ? 'stock-gem--out' : 'stock-gem--in')
              }>
                <span className="stock-gem__num">{p.current_stock}</span>
              </div>
            </div>
          );
        })}
        </div>
        <Pager page={safePage} count={pages} onChange={goPage} className="pt-2"/>
      </div>
      )}

      <ProductEditor editing={editing} onClose={()=>setEditing(null)} onSave={save}
        onDeleted={async () => {
          setEditing(null);
          invalidateProductCatalogCache();
          const wasCatalogLoaded = catalogLoaded;
          setCatalogLoaded(false);
          if (needsBrowseCatalog(filter) || wasCatalogLoaded) {
            loadProducts({ force: true });
          } else if (filter.query.trim()) {
            const { data, error } = await searchProducts(sb, filter.query.trim());
            if (!error) setSearchRows((data || []).map(p => enrichProduct(p)));
          }
        }}
        brands={brands} categories={categories} addBrand={addBrand} addCategory={addCategory} />

      <BulkStockAdjustView
        open={bulkAdjustOpen}
        onClose={() => setBulkAdjustOpen(false)}
        userEmail={bulkAdjustUserEmail}
        toast={toast}
        onSuccess={() => {
          invalidateProductCatalogCache();
          const wasCatalogLoaded = catalogLoaded;
          setCatalogLoaded(false);
          if (needsBrowseCatalog(filter) || wasCatalogLoaded) {
            loadProducts({ force: true });
          } else if (filter.query.trim()) {
            searchProducts(sb, filter.query.trim()).then(({ data, error }) => {
              if (!error) setSearchRows((data || []).map(p => enrichProduct(p)));
            });
          }
        }}
      />

      <ProductStockExportAuthModal
        open={exportAuthOpen}
        onClose={()=>setExportAuthOpen(false)}
        email={exportUserEmail}
        onSuccess={() => {
          try { sessionStorage.setItem(PRODUCTS_EXPORT_PENDING_KEY, '1'); } catch { /* ignore */ }
          setExportOpen(true);
          setExportAuthOpen(false);
        }}
      />

      <ProductStockExportModal
        open={exportOpen}
        onClose={()=>setExportOpen(false)}
        scope={exportScope}
        onScopeChange={setExportScope}
        products={allRows}
        shopName={shop?.shop_name}
        exporter={{ email: exportUserEmail, name: exportUserName }}
        toast={toast}
      />

      <BigSellerExportModal
        open={bigSellerOpen}
        onClose={() => setBigSellerOpen(false)}
        toast={toast}
      />

      <MergeProductsModal
        open={mergeOpen}
        onClose={() => setMergeOpen(false)}
        toast={toast}
        onMerged={() => { invalidateProductCatalogCache(); setCatalogLoaded(false); loadProducts({ force: true }); }}
      />

      <ProductFilterSheet
        open={sheetOpen} onClose={()=>setSheetOpen(false)}
        filter={filter} setFilter={setFilter}
        materialCounts={materialCounts} colorCounts={colorCounts}
        seriesCounts={seriesCounts} subTypeCounts={subTypeCounts}
        setSeries={setSeries} setSubType={setSubType}
        showCasioFacets={filter.brand === 'casio'}
      />

      <ProductBrandPickerSheet
        open={brandPickerOpen}
        onClose={()=>setBrandPickerOpen(false)}
        filter={filter}
        brandCounts={brandCounts}
        catalogLoaded={catalogLoaded}
        onPick={(b) => { setBrand(b); setBrandPickerOpen(false); }}
      />

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={()=>setScannerOpen(false)}
        onScan={(code) => { setQueryInput(code); setScannerOpen(false); }}
      />
    </div>
  );
}

/* ProductStockExportAuthModal — password gate before opening export picker. */
function ProductStockExportAuthModal({ open, onClose, email, onSuccess }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) {
      setPassword('');
      setErr('');
      setBusy(false);
    }
  }, [open]);

  const submit = async (e) => {
    e?.preventDefault();
    setErr('');
    setBusy(true);
    const res = await verifyCurrentUserPassword(password, email);
    setBusy(false);
    if (!res.ok) {
      setErr(res.message);
      return;
    }
    setPassword('');
    onSuccess();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="ยืนยันรหัสผ่านก่อน Export"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>ยกเลิก</button>
          <button type="button" className="btn-primary" onClick={submit} disabled={busy || !password}>
            {busy ? <><span className="spinner"/> กำลังตรวจสอบ...</> : 'ยืนยัน'}
          </button>
        </>
      }
    >
      <p className="text-sm text-muted mb-4">
        กรุณายืนยันรหัสผ่านของคุณก่อนดาวน์โหลดไฟล์สต็อก
      </p>
      <div className="space-y-3">
        <div>
          <label className="text-xs uppercase tracking-wider text-muted font-medium">อีเมล</label>
          <input type="email" className="input mt-1 bg-surface-soft" value={email} readOnly />
        </div>
        <div>
          <label className="text-xs uppercase tracking-wider text-muted font-medium">รหัสผ่าน</label>
          <input
            type="password"
            autoComplete="current-password"
            className="input mt-1"
            value={password}
            onChange={(e)=>setPassword(e.target.value)}
            onKeyDown={(e)=>{ if (e.key === 'Enter') submit(e); }}
          />
        </div>
        {err && <div className="text-sm text-danger">{err}</div>}
      </div>
    </Modal>
  );
}

/* ProductStockExportModal — pick brand scope and download structured stock CSV. */
function ProductStockExportModal({ open, onClose, scope, onScopeChange, products, shopName, exporter, toast }) {
  const exportCount = filterByExportScope(products, scope).length;
  const chipCls = (active) =>
    'w-full text-left py-2.5 px-3 rounded-lg text-sm font-medium border transition-all ' +
    (active
      ? 'bg-ink text-canvas border-ink shadow-sm'
      : 'bg-surface-strong text-ink border-hairline hover:bg-surface-strong/80');

  const handleExport = async () => {
    if (exportCount === 0) return;
    const exportedAt = new Date();
    const count = downloadProductStockCsv({
      products,
      scope,
      shopName,
      exportedAt,
      exporter,
    });
    if (!count) {
      toast.push('ไม่มีสินค้าในขอบเขตที่เลือก', 'info');
      return;
    }
    try {
      await logStockExport({
        exporterEmail: exporter?.email,
        exporterName: exporter?.name,
        scope,
        scopeLabel: exportScopeLabel(scope),
        rowCount: count,
        shopName,
        filename: stockExportFilename(scope, exportedAt),
      });
    } catch {
      toast.push('ดาวน์โหลดสำเร็จ แต่บันทึกประวัติไม่ได้', 'info');
    }
    toast.push(`ดาวน์โหลด CSV แล้ว (${count.toLocaleString('th-TH')} รายการ)`, 'success');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Export สต็อก CSV"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>ยกเลิก</button>
          <button type="button" className="btn-primary" onClick={handleExport} disabled={exportCount === 0}>
            <Icon name="download" size={16}/> ดาวน์โหลด CSV
          </button>
        </>
      }
    >
      <p className="text-sm text-muted mb-4">
        Export รายการสต็อกทั้งหมดในขอบเขตที่เลือก — จัดกลุ่มตามแบรนด์ พร้อมสรุปยอดแต่ละส่วน
      </p>
      <div className="text-xs uppercase tracking-wider text-muted mb-2">เลือกแบรนด์</div>
      <div className="space-y-2">
        {EXPORT_BRAND_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={chipCls(scope === opt.id)}
            onClick={()=>onScopeChange(opt.id)}
          >
            <span className="flex items-center justify-between gap-2">
              <span>{opt.label}</span>
              <span className="tabular-nums opacity-70 text-xs">
                {filterByExportScope(products, opt.id).length.toLocaleString('th-TH')} รายการ
              </span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-4 p-3 rounded-lg bg-surface-soft border hairline text-sm text-muted">
        จะ export <span className="font-medium text-ink tabular-nums">{exportCount.toLocaleString('th-TH')}</span> รายการ
        {shopName ? <> · ร้าน <span className="text-ink">{shopName}</span></> : null}
      </div>
    </Modal>
  );
}

/* ProductCostHistory — shows the full receive history (date + supplier + cost)
   for a single product. Used inside ProductEditor (edit mode) so the user can
   see why "ทุน" in reports may differ from the catalog's cost_price.
   - Pulls receive_order_items joined to receive_orders (active only).
   - Sticky-header scrollable table + free-text filter on supplier/invoice.
   - Read-only; no DB writes. */
function ProductCostHistory({ productId }) {
  const [rows, setRows] = useState(null);   // null = loading
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!productId) return;
    let cancel = false;
    (async () => {
      setRows(null);
      // Chunked: a hot SKU with years of receive history can exceed 1000 rows.
      const { data } = await fetchAll((fromIdx, toIdx) =>
        sb.from('receive_order_items')
          .select('quantity, unit_price, receive_orders!inner(id, receive_date, supplier_name, supplier_invoice_no, voided_at)')
          .eq('product_id', productId)
          .is('receive_orders.voided_at', null)
          .range(fromIdx, toIdx)
      );
      if (cancel) return;
      const list = (data || [])
        .map(r => ({
          id: r.receive_orders?.id,
          date: r.receive_orders?.receive_date,
          supplier: r.receive_orders?.supplier_name || '',
          invoice: r.receive_orders?.supplier_invoice_no || '',
          qty: Number(r.quantity) || 0,
          unit_price: Number(r.unit_price) || 0,
        }))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setRows(list);
    })();
    return () => { cancel = true; };
  }, [productId]);

  const filtered = useMemo(() => {
    if (!rows) return null;
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(r =>
      (r.supplier || '').toLowerCase().includes(q) ||
      (r.invoice  || '').toLowerCase().includes(q)
    );
  }, [rows, query]);

  // Weighted-average cost across ALL active receive batches (not filtered) —
  // gives the user a single "average buy cost" reference. Filtered list still
  // shows the matching subset; the avg always reflects the whole picture.
  const avg = useMemo(() => {
    if (!rows || !rows.length) return null;
    let totalQty = 0, totalCost = 0;
    rows.forEach(r => { totalQty += r.qty; totalCost += r.qty * r.unit_price; });
    return totalQty > 0 ? totalCost / totalQty : null;
  }, [rows]);

  return (
    <div className="pe-cost-history">
      <div className="pe-cost-history__head">
        <div className="flex items-center gap-2">
          <Icon name="trend-up" size={14} className="text-muted"/>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">{PRODUCT_COST_HISTORY_UI.title}</span>
          {rows && <span className="badge-pill !text-[10px] ml-auto">{rows.length} {PRODUCT_COST_HISTORY_UI.billCount}</span>}
        </div>
        <div className="pe-cost-history__info">
          <Icon name="info" size={12} className="text-muted-soft flex-shrink-0 mt-0.5"/>
          <div>{PRODUCT_COST_HISTORY_UI.info}</div>
        </div>
      </div>

      {rows && rows.length > 0 && (
        <div className="pe-cost-history__search">
          <div className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-muted-soft"><Icon name="search" size={13}/></span>
            <input
              className="input !h-9 !text-xs !pl-7 w-full"
              placeholder={PRODUCT_COST_HISTORY_UI.searchPlaceholder}
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Table — desktop */}
      <div className="pe-cost-history__scroll hidden lg:block">
        {rows === null && (
          <div className="p-4 text-xs text-muted flex items-center gap-2"><span className="spinner"/>{PRODUCT_COST_HISTORY_UI.loading}</div>
        )}
        {rows && rows.length === 0 && (
          <div className="p-4 text-xs text-muted-soft">{PRODUCT_COST_HISTORY_UI.empty}</div>
        )}
        {rows && rows.length > 0 && (
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface-soft border-b hairline-soft text-muted text-[10px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-3 py-2 font-medium">{PRODUCT_COST_HISTORY_UI.colDate}</th>
                <th className="text-left px-3 py-2 font-medium">{PRODUCT_COST_HISTORY_UI.colSupplier}</th>
                <th className="text-left px-3 py-2 font-medium">{PRODUCT_COST_HISTORY_UI.colInvoice}</th>
                <th className="text-right px-3 py-2 font-medium">{PRODUCT_COST_HISTORY_UI.colQty}</th>
                <th className="text-right px-3 py-2 font-medium">{PRODUCT_COST_HISTORY_UI.colUnit}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={5} className="p-4 text-center text-muted-soft">{PRODUCT_COST_HISTORY_UI.noMatch}</td></tr>
              )}
              {filtered.map((r, i) => (
                <tr key={`${r.id}-${i}`} className="border-b hairline-soft last:border-0 hover:bg-surface-strong/60">
                  <td className="px-3 py-2 whitespace-nowrap">{fmtThaiDateShort(r.date)}</td>
                  <td className="px-3 py-2 truncate max-w-[120px]" title={r.supplier}>{r.supplier || '—'}</td>
                  <td className="px-3 py-2 font-mono text-[10px] truncate max-w-[120px] text-muted" title={r.invoice}>{r.invoice || '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.qty}</td>
                  <td className="px-3 py-2 text-right tabular-nums font-medium">{fmtTHB(r.unit_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Cards — mobile */}
      <div className="pe-cost-history__scroll lg:hidden">
        {rows === null && (
          <div className="p-4 text-xs text-muted flex items-center gap-2"><span className="spinner"/>{PRODUCT_COST_HISTORY_UI.loading}</div>
        )}
        {rows && rows.length === 0 && (
          <div className="p-4 text-xs text-muted-soft">{PRODUCT_COST_HISTORY_UI.empty}</div>
        )}
        {rows && rows.length > 0 && filtered.length === 0 && (
          <div className="p-4 text-xs text-muted-soft text-center">{PRODUCT_COST_HISTORY_UI.noMatch}</div>
        )}
        {rows && filtered.length > 0 && (
          <div className="divide-y hairline-soft">
            {filtered.map((r, i) => (
              <div key={`${r.id}-${i}-m`} className="px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs tabular-nums">{fmtThaiDateShort(r.date)}</span>
                  <span className="text-sm font-medium tabular-nums">{fmtTHB(r.unit_price)}</span>
                </div>
                <div className="text-xs text-muted truncate mt-0.5" title={r.supplier}>{r.supplier || '—'}</div>
                <div className="text-[10px] text-muted-soft font-mono mt-0.5 flex items-center justify-between">
                  <span className="truncate" title={r.invoice}>{r.invoice || '—'}</span>
                  <span className="tabular-nums shrink-0 ml-2">×{r.qty}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {avg != null && (
        <div className="pe-cost-history__footer">
          <span>{PRODUCT_COST_HISTORY_UI.avgLabel}</span>
          <span className="font-semibold text-ink tabular-nums">{fmtTHB(avg)}</span>
        </div>
      )}
    </div>
  );
}

function ProductEditor({ editing, onClose, onSave, onDeleted, brands, categories, addBrand, addCategory, createHint }) {
  const { render: editorRender } = useMountedToggle(!!editing, 280);
  const [draft, setDraft] = useState(null);
  const [barcodeEdit, setBarcodeEdit] = useState(false);
  const [manualApproved, setManualApproved] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [autoPct, setAutoPct] = useState(null);    // last preset % applied
  const [customPctStr, setCustomPctStr] = useState(''); // raw string in custom input
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [stockAdjustOpen, setStockAdjustOpen] = useState(false);
  const [stockHistoryReload, setStockHistoryReload] = useState(0);
  const [historyTab, setHistoryTab] = useState('cost');
  const [userEmail, setUserEmail] = useState('');
  const { can } = usePerms();
  const canDelete = can('products.delete');
  const canAdjustStock = can('products.stock_adjust');
  const canTikTokMapping = can('products.tiktok_mapping');
  const barcodeRef = useRef(null);
  const askPrompt = usePrompt();
  const askConfirm = useConfirm();
  const tryToast = useToast();
  useEffect(()=>{
    // Keep the last draft while the modal exit animation plays — clearing
    // it here would unmount <Modal> instantly and skip sheet-out / overlay-out.
    if (!editing) return;
    setDraft({...editing});
    setBarcodeEdit(false);
    setManualApproved(false);
    setAutoPct(null);
    setCustomPctStr('');
    setStockAdjustOpen(false);
    setHistoryTab('cost');
  }, [editing]);
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email || '');
    });
  }, []);
  if (!editorRender || !draft) return null;
  const set = (k,v)=> setDraft(d=>({...d,[k]:v}));

  // Cost-calculator helpers (used in CREATE mode only)
  const COST_PRESETS = [50, 55, 58, 60, 65];
  const applyCostPct = (pct) => {
    const r = Number(draft.retail_price) || 0;
    if (r <= 0) { tryToast.push('กรอกราคาขาย (ป้าย) ก่อน', 'error'); return; }
    set('cost_price', Math.round(r * (100 - pct) / 100 * 100) / 100);
    setAutoPct(pct);
  };
  const onBrandChange = async (val) => {
    if (val === "__new__") {
      const name = await askPrompt({ title: "เพิ่มแบรนด์ใหม่", label: "ชื่อแบรนด์", defaultValue: "" });
      if (name && name.trim()) { const id = await addBrand(name.trim()); if (id) set('brand_id', id); }
    } else set('brand_id', val? Number(val): null);
  };
  const onCatChange = async (val) => {
    if (val === "__new__") {
      const name = await askPrompt({ title: "เพิ่มหมวดใหม่", label: "ชื่อหมวด", defaultValue: "" });
      if (name && name.trim()) { const id = await addCategory(name.trim()); if (id) set('category_id', id); }
    } else set('category_id', val? Number(val): null);
  };
  const confirmManualBarcode = async () => {
    const ok = await askConfirm({
      title: "แก้ไข Barcode ด้วยการพิมพ์",
      message: "หากต้องการเปลี่ยน ควรใช้เครื่องสแกนเพื่อความแม่นยำ — ดำเนินการต่อ?",
      okLabel: "พิมพ์เอง",
    });
    if (ok) {
      setManualApproved(true);
      setTimeout(()=>barcodeRef.current?.focus(), 0);
    }
  };
  // Client-side validation. Server still enforces the same rules (NOT NULL,
  // CHECK constraints, RLS) — this is just to surface the failure locally
  // before we round-trip to Supabase.
  const validate = () => {
    if (!draft.name || !draft.name.trim()) return 'กรุณากรอกชื่อรุ่น';
    if (!draft.barcode || !draft.barcode.trim()) return 'กรุณาสแกนหรือพิมพ์บาร์โค้ด';
    if (draft.list_price != null && Number(draft.list_price) < 0) return 'ราคาป้ายต้องไม่ติดลบ';
    if (draft.cost_price != null && Number(draft.cost_price) < 0) return 'ราคาทุนต้องไม่ติดลบ';
    // CREATE mode: require positive retail + cost so the catalog never has
    // a half-set product (cost=0 would silently inflate margins later).
    if (!draft.id) {
      if (!(Number(draft.retail_price) > 0)) return 'กรุณากรอกราคาขาย (ป้าย) ให้มากกว่า 0';
      if (!(Number(draft.cost_price)   > 0)) return 'กรุณากรอกราคาทุน — กดปุ่ม "ลบ 58%" หรือพิมพ์เอง';
    }
    return null;
  };
  const handleSave = async () => {
    if (saving) return;
    const reason = validate();
    if (reason) { tryToast.push(reason, 'error'); return; }

    // ── Duplicate guard (barcode + name) ─────────────────────────────
    // Catalog must never have two rows sharing barcode or name; otherwise
    // POS scan / search becomes ambiguous and stock-movement attribution
    // breaks. We check client-side first so the user gets a clear Thai
    // message; the DB unique constraint (if any) remains the safety net.
    setSaving(true);
    try {
      const name = (draft.name || '').trim();
      const barcode = (draft.barcode || '').trim();

      // 1) Barcode duplicate — exact match
      let bq = sb.from('products').select('id, name').eq('barcode', barcode).limit(1);
      if (draft.id) bq = bq.neq('id', draft.id);
      const { data: bDup, error: bErr } = await bq;
      if (bErr) throw bErr;
      if (bDup && bDup.length) {
        tryToast.push(`บาร์โค้ดนี้ถูกใช้กับรุ่น "${bDup[0].name}" อยู่แล้ว`, 'error');
        return;
      }

      // 2) Name duplicate — case-insensitive exact match (no wildcards)
      let nq = sb.from('products').select('id, barcode').ilike('name', name).limit(1);
      if (draft.id) nq = nq.neq('id', draft.id);
      const { data: nDup, error: nErr } = await nq;
      if (nErr) throw nErr;
      if (nDup && nDup.length) {
        tryToast.push(`ชื่อรุ่น "${name}" ซ้ำกับสินค้าที่มีอยู่ (barcode: ${nDup[0].barcode || '—'})`, 'error');
        return;
      }

      // 3) New product only: warn about near-identical model names
      //    (e.g. AQ-240E-7A2 vs AQ-240B-7A2DF) — usually the same watch keyed twice.
      if (!draft.id) {
        const prefix = name.replace(/\s+/g, '').slice(0, 4).replace(/[%_\\]/g, '');
        if (prefix.length >= 3) {
          const { data: near, error: sErr } = await sb.from('products')
            .select('id, name, current_stock').ilike('name', `${prefix}%`).limit(500);
          if (sErr) throw sErr;
          const similar = findSimilarToName(name, near || []).slice(0, 6);
          if (similar.length) {
            const list = similar.map(s => `• ${s.product.name} (สต็อก ${s.product.current_stock})`).join('\n');
            const ok = await askConfirm({
              title: 'มีรุ่นที่ชื่อคล้ายกันอยู่แล้ว',
              message: `${list}\n\nถ้าเป็นรุ่นเดียวกัน ให้ใช้สินค้าที่มีอยู่แทน — เพิ่มใหม่จะทำให้สต็อกแยกเป็น 2 ตัว\nรุ่นต่างสี (เช่น -2A กับ -3A) เพิ่มได้ตามปกติ`,
              okLabel: 'เป็นคนละรุ่น เพิ่มใหม่',
              cancelLabel: 'ยกเลิก',
            });
            if (!ok) return;
          }
        }
      }

      await onSave(draft);
    } catch (e) {
      tryToast.push('ตรวจสอบข้อมูลซ้ำไม่สำเร็จ: ' + (e?.message || e), 'error');
    } finally {
      setSaving(false);
    }
  };

  // ลบสินค้า (super admin) — ตรวจอ้างอิงก่อนเพื่อโชว์ข้อความที่ถูกต้อง
  const handleDelete = async () => {
    if (!draft?.id) return;
    // pre-check references for an accurate warning (RPC enforces the real rule)
    const [soldR, recvR] = await Promise.all([
      sb.from('sale_order_items').select('id', { count: 'exact', head: true }).eq('product_id', draft.id),
      sb.from('receive_order_items').select('id', { count: 'exact', head: true }).eq('product_id', draft.id),
    ]);
    if ((soldR.count || 0) > 0) {
      tryToast.push('ลบไม่ได้: สินค้านี้มีประวัติการขายแล้ว (เพื่อความถูกต้องของรายงานภาษี)', 'error');
      return;
    }
    const reason = await askPrompt({
      title: `ลบสินค้า: ${draft.name}`,
      label: "เหตุผลการลบ (ไม่บังคับ)",
      defaultValue: "", multiline: true, okLabel: "ถัดไป", danger: true,
    });
    if (reason === null) return;
    const recvCount = recvR.count || 0;
    const ok = await askConfirm({
      title: "ยืนยันการลบสินค้า",
      message: recvCount > 0
        ? `สินค้านี้มีในใบรับเข้า ${recvCount} รายการ — ระบบจะลบบรรทัดเหล่านั้น ปรับยอด/สต็อกของบิลให้อัตโนมัติ แล้วลบสินค้า (ลบถาวร)`
        : "ลบสินค้านี้ถาวร — ไม่มีประวัติเชื่อมโยง",
      okLabel: "ลบสินค้า", danger: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      const { data, error } = await sb.rpc('delete_product', { p_id: draft.id, p_reason: reason || null });
      if (error) throw error;
      const n = data?.receive_lines_removed || 0;
      tryToast.push(n > 0 ? `ลบสินค้าแล้ว · ลบรับเข้า ${n} บรรทัด, ปรับ ${data.bills_recomputed} ใบ, ยกเลิก ${data.bills_voided} ใบ` : 'ลบสินค้าแล้ว', 'success');
      onDeleted?.();
    } catch (e) {
      tryToast.push('ลบไม่สำเร็จ: ' + mapError(e), 'error');
    } finally { setDeleting(false); }
  };
  // Live margin % for the pricing section header badge.
  const marginPct = draft.retail_price > 0
    ? ((draft.retail_price - (draft.cost_price || 0)) / draft.retail_price * 100)
    : null;
  const marginBadgeClass = marginPct == null ? '' :
    marginPct >= 30 ? 'badge-pill !bg-success/15 !text-success' :
    marginPct >= 10 ? 'badge-pill !bg-warning/15 !text-[#8a6500]' :
    'badge-pill !bg-error/10 !text-error';

  const openBarcodeScanner = () => {
    if (draft.id && !barcodeEdit) {
      setBarcodeEdit(true);
      setManualApproved(true);
    }
    setScannerOpen(true);
  };
  const lockBarcodeField = () => {
    setBarcodeEdit(false);
    setManualApproved(false);
  };

  const UI = PRODUCT_EDITOR_UI;

  return (
    <>
    <Modal open={!!editing} onClose={onClose} extraWide title={draft.id ? UI.modalTitleEdit : UI.modalTitleCreate}
      footer={<>
        {draft.id && canDelete && (
          <button className="btn-secondary !text-error hover:!bg-error/10 lg:mr-auto" onClick={handleDelete} disabled={deleting || saving}>
            {deleting ? <span className="spinner"/> : <Icon name="trash" size={16}/>} {UI.delete}
          </button>
        )}
        <button className="btn-secondary" onClick={onClose}>{UI.cancel}</button>
        <button className="btn-primary" onClick={handleSave} disabled={saving || deleting}>
          {saving ? UI.saving : <><Icon name="check" size={16}/>{UI.save}</>}
        </button>
      </>}>

      <div className="product-editor">
        <div className="product-editor__form">
          <div className="product-editor__grid-top">
            <div className="product-editor__card">
              <div className="product-editor__section-head">
                <Icon name="box" size={12} className="text-muted"/>
                <span className="product-editor__section-label">{UI.sectionProduct}</span>
              </div>
              <div className="product-editor__hero">
                <div className="product-editor__hero-thumb">
                  <ProductThumb product={draft} fill className="w-full h-full" />
                </div>
                <div className="product-editor__hero-field">
                  <label className="product-editor__field-label">{UI.fieldName}</label>
                  <input className="input mt-1 w-full" value={draft.name||""} onChange={e=>set('name', e.target.value)} />
                </div>
                <div className="product-editor__hero-field">
                  <div className="product-editor__barcode-head">
                    <label className="product-editor__field-label mb-0" htmlFor="product-editor-barcode">
                      {UI.fieldBarcode}
                    </label>
                    <div className="product-editor__barcode-actions">
                      {draft.id && (
                        <div className="product-editor__barcode-slot">
                          {!barcodeEdit ? (
                            <button
                              type="button"
                              className="product-editor__barcode-action"
                              onClick={()=>{ setBarcodeEdit(true); setTimeout(()=>barcodeRef.current?.focus(), 50); }}
                            >
                              <Icon name="barcode" size={12}/>
                              {UI.editBarcode}
                            </button>
                          ) : (
                            <>
                              <span className="product-editor__barcode-status product-editor__barcode-status--inline" role="status">
                                <span className="product-editor__barcode-status-dot" aria-hidden="true"/>
                                <span>{UI.readyScan}</span>
                              </span>
                              <button
                                type="button"
                                className="product-editor__barcode-lock"
                                onClick={lockBarcodeField}
                              >
                                {UI.lockBarcode}
                              </button>
                            </>
                          )}
                        </div>
                      )}
                      {!draft.id && (
                        <span className="product-editor__barcode-hint">
                          <Icon name="barcode" size={12}/>
                          {UI.scanOrType}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="product-editor__barcode-input-wrap">
                    <input
                      id="product-editor-barcode"
                      ref={barcodeRef}
                      className={
                        'input product-editor__barcode-input font-mono w-full'
                        + (draft.id && !barcodeEdit ? ' opacity-60 cursor-not-allowed' : '')
                        + (draft.id && barcodeEdit ? ' product-editor__input--scan-ready has-camera' : ' has-camera')
                      }
                      placeholder={UI.barcodePlaceholder}
                      inputMode="text"
                      autoFocus={!draft.id}
                      readOnly={!!(draft.id && !barcodeEdit)}
                      value={draft.barcode||""}
                      onChange={e=>set('barcode', e.target.value)}
                      onMouseDown={e=>{ if (draft.id && barcodeEdit && !manualApproved) { e.preventDefault(); confirmManualBarcode(); } }}
                      onTouchStart={e=>{ if (draft.id && barcodeEdit && !manualApproved) { e.preventDefault(); confirmManualBarcode(); } }}
                    />
                    <button
                      type="button"
                      className="scan-inline-btn scan-inline-btn--in-field product-editor__barcode-camera"
                      onClick={openBarcodeScanner}
                      aria-label={UI.scanCamera}
                      title={UI.scanCamera}
                    >
                      <Icon name="camera" size={17}/>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="product-editor__card product-editor__card--meta">
              <div className="product-editor__section-head">
                <Icon name="tag" size={12} className="text-muted"/>
                <span className="product-editor__section-label">{UI.sectionCategory}</span>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
                <div>
                  <label className="product-editor__field-label">{UI.fieldBrand}</label>
                  <select className="input mt-1 w-full" value={draft.brand_id||""} onChange={e=>onBrandChange(e.target.value)}>
                    <option value="">{UI.noBrand}</option>
                    {brands.map(b=> <option key={b.id} value={b.id}>{b.name}</option>)}
                    <option value="__new__">{UI.addBrand}</option>
                  </select>
                </div>
                <div>
                  <label className="product-editor__field-label">{UI.fieldCategory}</label>
                  <select className="input mt-1 w-full" value={draft.category_id||""} onChange={e=>onCatChange(e.target.value)}>
                    <option value="">{UI.noBrand}</option>
                    {categories.map(c=> <option key={c.id} value={c.id}>{c.name}</option>)}
                    <option value="__new__">{UI.addCategory}</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="product-editor__card">
            <div className="flex items-center justify-between mb-3">
              <div className="product-editor__section-head mb-0">
                <Icon name="credit-card" size={12} className="text-muted"/>
                <span className="product-editor__section-label">{UI.sectionPricing}</span>
              </div>
              {marginPct != null && (
                <span className={marginBadgeClass}>{UI.margin} {marginPct.toFixed(0)}%</span>
              )}
            </div>
            {!draft.id ? (
              <div className="space-y-3">
                <div>
                  <label className="product-editor__field-label">{UI.fieldRetail}</label>
                  <input type="number" inputMode="decimal" className="input mt-1 !text-lg !font-display !tabular-nums w-full"
                    value={draft.retail_price||0} onChange={e=>set('retail_price', Number(e.target.value))} />
                </div>
                <div className="product-editor__cost-calc">
                  <div className="text-xs font-semibold text-muted uppercase tracking-wider flex items-center gap-1.5 mb-2">
                    <Icon name="credit-card" size={12}/>
                    {UI.costCalcTitle}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {COST_PRESETS.map(pct => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => applyCostPct(pct)}
                        className={"product-editor__preset " + (autoPct === pct ? 'product-editor__preset--active' : 'product-editor__preset--idle')}
                      >
                        {UI.discountPct} {pct}%
                      </button>
                    ))}
                    <div className="flex items-center gap-1.5 ml-auto">
                      <span className="text-xs text-muted whitespace-nowrap">{UI.costCustom}</span>
                      <div className="relative">
                        <input
                          type="number" inputMode="decimal"
                          className="input !h-9 !w-[72px] !text-sm text-center !pr-7 !pl-2"
                          placeholder="—"
                          value={customPctStr}
                          min="1" max="99"
                          onChange={e => {
                            setCustomPctStr(e.target.value);
                            const n = Number(e.target.value);
                            if (n > 0 && n < 100) applyCostPct(n);
                          }}
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted pointer-events-none">%</span>
                      </div>
                    </div>
                  </div>
                  {autoPct != null && Number(draft.retail_price) > 0 && (
                    <div className="text-xs text-muted bg-surface-strong/70 rounded-lg px-3 py-1.5 border hairline-soft tabular-nums mt-2">
                      {fmtTHB(Number(draft.retail_price))} × (100−{autoPct})% = <span className="font-semibold text-ink">{fmtTHB(Math.round(Number(draft.retail_price) * (100 - autoPct) / 100 * 100) / 100)}</span>
                    </div>
                  )}
                </div>
                <div>
                  <label className="product-editor__field-label">{UI.fieldCostCreate}</label>
                  <input
                    type="number" inputMode="decimal"
                    className="input mt-1 !text-lg !font-display tabular-nums w-full"
                    placeholder="0"
                    value={draft.cost_price || ""}
                    onChange={e=>{ set('cost_price', Number(e.target.value)); }}
                  />
                </div>
                <div className="product-editor__hint rounded-lg bg-surface-soft border hairline-soft p-3">
                  <Icon name="info" size={14} className="text-muted-soft flex-shrink-0 mt-0.5"/>
                  <div>{createHint || <>สต็อกจะถูกบันทึกเมื่อ <span className="font-medium text-ink">รับเข้าครั้งแรก</span> — หลังบันทึกแล้ว ไปหน้า <span className="font-medium text-ink">"รับเข้า"</span> เพื่อเพิ่มสต็อก</>}</div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="product-editor__pricing-grid">
                  <div>
                    <label className="product-editor__field-label">{UI.fieldRetail}</label>
                    <input type="number" inputMode="decimal" className="input mt-1 !text-lg !font-display !tabular-nums w-full"
                      value={draft.retail_price||0} onChange={e=>set('retail_price', Number(e.target.value))} />
                  </div>
                  <div>
                    <label className="product-editor__field-label">{UI.fieldCost}</label>
                    <input type="number" inputMode="decimal" className="input mt-1 !text-lg !font-display tabular-nums w-full"
                      value={draft.cost_price||0} onChange={e=>set('cost_price', Number(e.target.value))} />
                  </div>
                  <div className="product-editor__stock-cell">
                    <label className="product-editor__field-label">{UI.fieldStock}</label>
                    {canAdjustStock ? (
                      <div className="product-editor__stock-actions">
                        <div className="product-editor__stock-value">
                          <span className="product-editor__stock-num">{draft.current_stock||0}</span>
                        </div>
                        <button
                          type="button"
                          className="btn-secondary !px-3 !text-sm whitespace-nowrap"
                          onClick={()=>setStockAdjustOpen(true)}
                        >
                          <Icon name="edit" size={16}/> {UI.adjustStock}
                        </button>
                      </div>
                    ) : (
                      <div className="product-editor__stock-value opacity-80">
                        <span className="product-editor__stock-num">{draft.current_stock||0}</span>
                        <span className="text-xs text-muted-soft">{UI.readOnly}</span>
                      </div>
                    )}
                  </div>
                </div>
                {draft.id && (
                  <div className="product-editor__hint product-editor__hint--callout">
                    <Icon name="info" size={13} className="shrink-0 mt-0.5"/>
                    <span>{UI.costOverrideHint}</span>
                  </div>
                )}
                <div className="product-editor__hint">
                  <Icon name="info" size={13} className="shrink-0"/>
                  <span>{canAdjustStock ? UI.stockHintAdmin : UI.stockHintUser}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {draft.id && canTikTokMapping && (
          <ProductTikTokMappingPanel product={draft} toast={tryToast} askConfirm={askConfirm}/>
        )}

        {draft.id && (
          <div className="product-editor__reference">
            <div className="product-editor__ref-label">{UI.sectionReference}</div>
            <div className="product-editor__tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={historyTab === 'cost'}
                className={'product-editor__tab product-editor__tab--cost' + (historyTab === 'cost' ? ' product-editor__tab--active' : '')}
                onClick={() => setHistoryTab('cost')}
              >
                <Icon name="trend-up" size={14}/>
                {UI.tabCost}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={historyTab === 'stock'}
                className={'product-editor__tab product-editor__tab--stock' + (historyTab === 'stock' ? ' product-editor__tab--active' : '')}
                onClick={() => setHistoryTab('stock')}
              >
                <Icon name="box" size={14}/>
                {UI.tabStock}
              </button>
            </div>
            <div className={'product-editor__ref-panel product-editor__ref-panel--' + historyTab}>
              {historyTab === 'cost' ? (
                <ProductCostHistory productId={draft.id}/>
              ) : (
                <StockHistoryPanel productId={draft.id} reloadToken={stockHistoryReload} embedded/>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
    <StockAdjustModal
      open={stockAdjustOpen}
      onClose={()=>setStockAdjustOpen(false)}
      product={draft}
      userEmail={userEmail}
      toast={tryToast}
      onSuccess={(data) => {
        if (data?.stock_after != null) {
          setDraft(d => d ? { ...d, current_stock: data.stock_after } : d);
        }
        setStockHistoryReload(n => n + 1);
      }}
    />
    {/* Camera scanner — single-shot. Editing existing products requires the
        explicit "แก้ไข Barcode" gate first to avoid accidental overwrites. */}
    <BarcodeScannerModal
      open={scannerOpen}
      onClose={()=>setScannerOpen(false)}
      mode="single"
      title="สแกนบาร์โค้ดสินค้า"
      onScan={(code)=>{
        if (draft.id && !barcodeEdit) {
          setBarcodeEdit(true);
          setManualApproved(true);
        }
        set('barcode', code);
        return true;
      }}
    />
    </>
  );
}

/* =========================================================
   SALES HISTORY VIEW
========================================================= */
function SalesView({ onGoPOS }) {
  const toast = useToast();
  const askPrompt = usePrompt();
  const { can } = usePerms();
  const canSeeProfit = can('products.view_cost');
  const canVoidSale = can('sales.void');
  const canEditSale = can('sales.edit');
  const canTaxInvoice = can('sales.tax_invoice');
  const canNetReceived = can('sales.net_received');
  const [range, setRange] = useState({ from: todayISO(), to: todayISO() });
  const from = range.from, to = range.to;
  const [reprintId, setReprintId] = useState(null);
  // When set to 'a4', the reprint modal opens straight on the full A4 tax invoice.
  const [reprintVariant, setReprintVariant] = useState(undefined);
  // Retroactive full-tax-invoice issuing (admin) — buyer-details form state.
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueBuyer, setIssueBuyer] = useState({ name: "", taxId: "", address: "", branch: "สำนักงานใหญ่" });
  const [issuing, setIssuing] = useState(false);
  const [selectedChannels, setSelectedChannels] = useState([]);
  const [salesExportOpen, setSalesExportOpen] = useState(false);
  const [salesExportColumns, setSalesExportColumns] = useState(() =>
    loadSalesHistoryExportColumns() || defaultSalesHistoryExportColumns(),
  );
  useEffect(() => {
    saveSalesHistoryExportColumns(salesExportColumns);
  }, [salesExportColumns]);
  const [excludeVoided, setExcludeVoided] = useState(true);
  // Free-text search across bill IDs + product names within the
  // currently-loaded date range. Empty string = no filtering. We don't
  // round-trip to Supabase per keystroke — the date+channel query has
  // already pulled all candidate rows; we filter in-memory.
  const [searchQuery, setSearchQuery] = useState("");
  const [voidedSearchHit, setVoidedSearchHit] = useState(null);
  const [voidStockStatus, setVoidStockStatus] = useState({});
  const [profitSort, setProfitSort] = useState("none");
  const [orders, setOrders] = useState([]);
  // Per-order summary: { [orderId]: { productLabel, profit, itemCount, costApprox } }
  // Computed in load() by joining sale_order_items + receive_order_items + products.
  const [orderSummary, setOrderSummary] = useState({});
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const loadedFilterRef = useRef(null);
  const loadGenRef = useRef(0);
  const voidLockRef = useRef(false);
  // Phase 3.4: default-expanded so first-time users discover filters; auto-collapses
  // after a range pick (see handleRangeChange below).
  const [filterOpen, setFilterOpen] = useState(true);
  // Phase 3.4: pick-then-collapse handler.
  const handleRangeChange = (next) => {
    setRange(next);
    if (next?.from && next?.to) setFilterOpen(false);
  };
  const [voiding, setVoiding] = useState(false);
  const [editNet, setEditNet] = useState(false); // toggles inline net_received editor
  const [editOrderNo, setEditOrderNo] = useState(false);
  const [orderNoDraft, setOrderNoDraft] = useState("");
  const [savingOrderNo, setSavingOrderNo] = useState(false);
  const [netDraft, setNetDraft] = useState("");
  const [savingNet, setSavingNet] = useState(false);
  // Bill-edit mode (admin-only): lets us correct cashier mistakes on
  // qty / channel / payment_method without voiding+recreating. Server
  // RPC `edit_sale_order` is the authority — it recomputes totals,
  // adjusts stock, and writes an audit row to `sale_order_edits`.
  const [editMode, setEditMode] = useState(false);
  const [editDraft, setEditDraft] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editHistory, setEditHistory] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);

  const normalizedChannels = useMemo(
    () => [...new Set(selectedChannels.filter(Boolean))].sort(),
    [selectedChannels],
  );
  const filterKey = `${from}_${to}_${normalizedChannels.join(',')}_${excludeVoided}`;

  const applySalesBundle = useCallback((bundle) => {
    setOrders(bundle.orders);
    setOrderSummary(bundle.orderSummary);
    setVoidStockStatus(bundle.voidStockStatus);
  }, []);

  const load = useCallback(async ({ force = false } = {}) => {
    const isFirstForFilter = loadedFilterRef.current !== filterKey;
    const gen = ++loadGenRef.current;

    if (!force) {
      const cached = getCachedSalesHistoryBundle(filterKey);
      if (cached) {
        applySalesBundle(cached);
        loadedFilterRef.current = filterKey;
        return;
      }
    }

    if (isFirstForFilter) setLoading(true);
    else setRefreshing(true);

    try {
      const { bundle, error } = await getSalesHistoryBundle(sb, {
        from, to, channels: normalizedChannels, excludeVoided, force,
      });
      if (gen !== loadGenRef.current) return;
      if (error) {
        toast.push('โหลดไม่ได้', 'error');
        return;
      }
      if (bundle) applySalesBundle(bundle);
      loadedFilterRef.current = filterKey;
    } catch (e) {
      console.error('sales load failed', e);
      toast.push('โหลดไม่ได้', 'error');
    } finally {
      if (gen === loadGenRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [from, to, normalizedChannels, excludeVoided, filterKey, toast, applySalesBundle]);

  // When active-only list hides a voided bill the user searched by ID, offer shortcut.
  useEffect(() => {
    const q = searchQuery.trim().replace(/^#/, '');
    if (!/^\d+$/.test(q) || !excludeVoided) {
      setVoidedSearchHit(null);
      return;
    }
    if (orders.some(o => String(o.id) === q)) {
      setVoidedSearchHit(null);
      return;
    }
    let cancel = false;
    (async () => {
      const { data } = await sb.from('sale_orders')
        .select('id, status, void_reason, channel, sale_date')
        .eq('id', parseInt(q, 10))
        .eq('status', 'voided')
        .maybeSingle();
      if (cancel) return;
      if (!data) {
        setVoidedSearchHit(null);
        return;
      }
      let stockStatus = null;
      try {
        const map = await fetchVoidStockStatusMap(sb, [data.id]);
        stockStatus = map[data.id] ?? null;
      } catch { /* ignore */ }
      setVoidedSearchHit({ ...data, stockStatus });
    })();
    return () => { cancel = true; };
  }, [searchQuery, excludeVoided, orders]);

  // Apply the in-memory search filter.
  // through. Query matches against:
  //   - bill ID prefix (with or without leading "#")
  //   - any product name in the bill (case-insensitive substring)
  // We need orderSummary populated for the product-name match, so a
  // freshly-loaded list briefly only filters by bill ID until the
  // summary fetch resolves a moment later (acceptable trade-off).
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, '');
    if (!q) return orders;
    return orders.filter(o => {
      if (String(o.id).toLowerCase().includes(q)) return true;
      if (matchesPlatformOrderNo(o, q)) return true;
      const names = orderSummary[o.id]?.allProductNames;
      if (names && names.some(n => n.includes(q))) return true;
      return false;
    });
  }, [orders, orderSummary, searchQuery]);

  const toggleProfitSort = () => {
    setProfitSort(s => s === "none" ? "asc" : s === "asc" ? "desc" : "none");
  };

  const sortedOrders = useMemo(() => {
    if (profitSort === "none") return filteredOrders;
    return [...filteredOrders].sort((a, b) => {
      const ap = orderSummary[a.id]?.profit;
      const bp = orderSummary[b.id]?.profit;
      const aMissing = ap == null;
      const bMissing = bp == null;
      if (aMissing && bMissing) return new Date(b.sale_date).getTime() - new Date(a.sale_date).getTime();
      if (aMissing) return 1;
      if (bMissing) return -1;
      const diff = profitSort === "asc" ? ap - bp : bp - ap;
      if (diff !== 0) return diff;
      return new Date(b.sale_date).getTime() - new Date(a.sale_date).getTime();
    });
  }, [filteredOrders, orderSummary, profitSort]);

  // Group orders by sale-date (YYYY-MM-DD) preserving DESC order
  const groupedByDay = useMemo(() => {
    if (profitSort !== "none") {
      return [{
        day: profitSort === "asc" ? "profit-asc" : "profit-desc",
        list: sortedOrders,
        count: sortedOrders.length,
        total: sortedOrders.filter(o=>o.status==='active').reduce((s,o)=>s+Number(o.grand_total||0),0),
      }];
    }
    const map = new Map();
    for (const o of sortedOrders) {
      const key = bangkokDateKey(o.sale_date);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(o);
    }
    return Array.from(map.entries()).map(([day, list]) => ({
      day, list,
      count: list.length,
      total: list.filter(o=>o.status==='active').reduce((s,o)=>s+Number(o.grand_total||0),0),
    }));
  }, [sortedOrders, profitSort]);

  useEffect(()=>{ load(); }, [load]);
  // Realtime: patch lightweight order fields in cache; debounce full reload for
  // INSERT/DELETE and sale_order_items changes (profit must recompute).
  useEffect(() => {
    const { schedule: scheduleReload, dispose } = createDebouncedInvalidate({
      debounceMs: 300,
      minIntervalMs: 5000,
      onInvalidate: () => load({ force: true }),
    });

    const patchOrderFieldsIfOnlyChange = (payload) => {
      const n = payload?.new;
      const o = payload?.old;
      if (!n?.id || payload.eventType !== 'UPDATE') return false;
      const ignore = new Set([
        'net_received', 'net_received_pending', 'platform_order_no', 'status', 'updated_at',
        'has_edits', 'has_substitution', 'grand_total', 'subtotal',
        'total_after_discount', 'vat_amount', 'tax_invoice_no',
        'buyer_name', 'buyer_tax_id', 'buyer_address', 'buyer_branch',
        'void_reason', 'voided_at',
      ]);
      const keys = new Set([...Object.keys(n), ...Object.keys(o || {})]);
      for (const k of keys) {
        if (ignore.has(k)) continue;
        if (String(n[k] ?? '') !== String(o?.[k] ?? '')) return false;
      }
      const partial = {};
      for (const k of ignore) {
        if (k === 'updated_at') continue;
        if (n[k] !== o?.[k]) partial[k] = n[k];
      }
      if (!Object.keys(partial).length) return false;
      if (!patchOrderInCache(n.id, partial, { filterKey })) return false;
      setOrders(list => list.map(row => (row.id === n.id ? { ...row, ...partial } : row)));
      if (partial.net_received != null || partial.net_received_pending != null || partial.status != null) {
        const cached = getCachedSalesHistoryBundle(filterKey);
        if (cached?.orderSummary[n.id]) {
          setOrderSummary(prev => ({ ...prev, [n.id]: cached.orderSummary[n.id] }));
        }
      }
      if (detail?.order?.id === n.id) {
        setDetail(d => d ? { ...d, order: { ...d.order, ...partial } } : d);
      }
      return true;
    };

    const unsubs = [
      subscribeTable(sb, 'sale_orders', (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'DELETE') {
          scheduleReload();
          return;
        }
        if (!patchOrderFieldsIfOnlyChange(payload)) scheduleReload();
      }),
      subscribeTable(sb, 'sale_order_items', () => scheduleReload()),
    ];
    return () => {
      dispose();
      unsubs.forEach(u => u());
    };
  }, [load, filterKey, detail]);

  const showSkeleton = loading && loadedFilterRef.current !== filterKey;
  const showTable = loadedFilterRef.current === filterKey && !showSkeleton;

  const openDetail = async (order) => {
    const [iRes, hRes] = await Promise.all([
      sb.from('sale_order_items').select(SALE_ORDER_ITEM_DETAIL_SELECT).eq('sale_order_id', order.id),
      sb.from('sale_order_edits').select('*').eq('sale_order_id', order.id).order('edited_at', { ascending: false }),
    ]);
    if (iRes.error) {
      toast.push('โหลดรายการสินค้าไม่สำเร็จ — ' + iRes.error.message, 'error');
      return;
    }
    setDetail({ order, items: iRes.data || [] });
    setEditHistory(hRes.data || []);
    setEditMode(false);
    setEditDraft(null);
    setHistoryOpen(false);
    setEditNet(false);
    setEditOrderNo(false);
    setNetDraft(order.net_received != null ? String(order.net_received) : "");
    if (order.status === 'voided' && !voidStockStatus[order.id]) {
      try {
        const map = await fetchVoidStockStatusMap(sb, [order.id]);
        if (map[order.id]) {
          setVoidStockStatus(prev => ({ ...prev, ...map }));
        }
      } catch { /* ignore */ }
    }
  };

  // ── Bill edit (admin-only) ───────────────────────────────────────
  // We mirror the server's `edit_sale_order` RPC scope: cashier-entry
  // mistakes on qty + channel + payment_method only. Anything bigger
  // still goes via void+recreate so the totals math stays simple.
  const startEditBill = () => {
    if (!detail) return;
    const qtyMap = {};
    detail.items.forEach(it => { qtyMap[it.id] = it.quantity; });
    setEditDraft({
      channel: detail.order.channel || 'store',
      payment_method: detail.order.payment_method || 'transfer',
      qtyMap,
      reason: '',
    });
    setEditMode(true);
  };
  const cancelEditBill = () => { setEditMode(false); setEditDraft(null); };
  const saveEditBill = async () => {
    if (!detail || !editDraft) return;
    // Build the diff payload — only include lines whose qty actually
    // changed. Lets the RPC short-circuit cheaply when only header
    // fields changed (no stock movement, no item UPDATE).
    const itemsPayload = [];
    for (const it of detail.items) {
      const newQty = Number(editDraft.qtyMap[it.id]);
      if (!Number.isFinite(newQty) || newQty < 1) {
        toast.push("จำนวนต้องเป็นตัวเลขและมากกว่า 0", "error");
        return;
      }
      if (newQty !== it.quantity) {
        itemsPayload.push({ id: it.id, quantity: newQty });
      }
    }
    const channelChanged = editDraft.channel !== detail.order.channel;
    const paymentChanged = editDraft.payment_method !== detail.order.payment_method;
    if (itemsPayload.length === 0 && !channelChanged && !paymentChanged) {
      toast.push("ไม่มีอะไรเปลี่ยน", "info");
      return;
    }
    setSavingEdit(true);
    try {
      const { data, error } = await sb.rpc('edit_sale_order', {
        p_sale_order_id:  detail.order.id,
        p_channel:        channelChanged ? editDraft.channel : null,
        p_payment_method: paymentChanged ? editDraft.payment_method : null,
        p_items:          itemsPayload,
        p_reason:         editDraft.reason?.trim() || null,
      });
      if (error) throw error;
      // Refresh items + audit log so the modal mirrors the new state.
      const [iRes, hRes] = await Promise.all([
        sb.from('sale_order_items').select(SALE_ORDER_ITEM_DETAIL_SELECT).eq('sale_order_id', detail.order.id),
        sb.from('sale_order_edits').select('*').eq('sale_order_id', detail.order.id).order('edited_at', { ascending: false }),
      ]);
      const editedProductIds = itemsPayload
        .map(it => detail.items.find(row => row.id === it.id)?.product_id)
        .filter(Boolean);
      if (editedProductIds.length) {
        runSaleMirrorWithFeedback({
          toast,
          saleOrderId: detail.order.id,
          productIds: editedProductIds,
          syncOperation: 'sale_edit',
        }).catch((e) => logMirrorBackgroundError('sale-edit', e));
      }
      setDetail(d => d ? { ...d, order: data || d.order, items: iRes.data || d.items } : d);
      setEditHistory(hRes.data || []);
      setEditMode(false);
      setEditDraft(null);
      // Auto-show the history panel so the admin can see their edit landed.
      setHistoryOpen(true);
      toast.push("บันทึกการแก้ไขแล้ว", "success");
      invalidateSalesHistoryCache(filterKey);
      load({ force: true });
    } catch (e) {
      toast.push("บันทึกไม่ได้: " + mapError(e), "error");
    } finally { setSavingEdit(false); }
  };

  // Live client-side preview of new totals while the admin edits qty.
  // Uses the same applyDiscounts / vatBreakdown helpers as the cashier
  // POS so what-you-see-is-what-the-server-will-store. For 'net'-type
  // bills (cashier typed customer-net directly) we preserve the net,
  // matching the RPC's recomputation rule.
  const editPreview = useMemo(() => {
    if (!editMode || !detail || !editDraft) return null;
    let subtotal = 0;
    for (const it of detail.items) {
      const q = Number(editDraft.qtyMap[it.id]) || 0;
      subtotal += applyDiscounts(it.unit_price, q, it.discount1_value, it.discount1_type, it.discount2_value, it.discount2_type);
    }
    subtotal = roundMoney(subtotal);
    const dt = detail.order.discount_type;
    const dv = Number(detail.order.discount_value) || 0;
    let totalAfter;
    if (dt === 'net') {
      totalAfter = Number(detail.order.total_after_discount) || subtotal;
    } else if (dt === 'percent') {
      totalAfter = Math.max(0, subtotal * (1 - dv/100));
    } else if (dt === 'baht') {
      totalAfter = Math.max(0, subtotal - dv);
    } else {
      totalAfter = subtotal;
    }
    const grand = roundMoney(totalAfter);
    const { vat, exVat } = vatBreakdown(grand, detail.order.vat_rate || 7);
    return { subtotal, grand, vat, exVat };
  }, [editMode, detail, editDraft]);

  const saveNetReceived = async () => {
    if (!detail) return;
    const raw = String(netDraft).trim();
    const value = raw === "" ? null : Math.max(0, Number(raw));
    if (raw !== "" && !Number.isFinite(value)) {
      toast.push("กรอกตัวเลขเท่านั้น", "error");
      return;
    }
    setSavingNet(true);
    try {
      // Entering (or clearing) the amount also resolves any "ใส่ทีหลัง" pending
      // flag so the bill leaves the notification queue and its faint-red tint.
      const { error } = await sb.from('sale_orders')
        .update({ net_received: value, net_received_pending: false }).eq('id', detail.order.id);
      if (error) throw error;
      toast.push(value == null ? "ลบค่าเงินที่ได้รับแล้ว" : `บันทึกเงินที่ได้รับ ${fmtTHB(value)}`, 'success');
      const partial = { net_received: value, net_received_pending: false };
      patchOrderInCache(detail.order.id, partial, { filterKey });
      setDetail(d => d ? { ...d, order: { ...d.order, ...partial } } : d);
      setOrders(list => list.map(o => o.id === detail.order.id ? { ...o, ...partial } : o));
      const cached = getCachedSalesHistoryBundle(filterKey);
      if (cached?.orderSummary[detail.order.id]) {
        setOrderSummary(prev => ({ ...prev, [detail.order.id]: cached.orderSummary[detail.order.id] }));
      }
      setEditNet(false);
      window.dispatchEvent(new Event('pending-net-changed'));
    } catch (e) {
      toast.push("บันทึกไม่ได้: " + mapError(e), 'error');
    } finally { setSavingNet(false); }
  };

  const savePlatformOrderNo = async () => {
    if (!detail) return;
    const value = normalizePlatformOrderNo(orderNoDraft);
    setSavingOrderNo(true);
    try {
      if (value) {
        const dup = await findDuplicatePlatformOrder(sb, detail.order.channel, value, detail.order.id);
        if (dup) {
          toast.push(`เลขคำสั่งซื้อนี้อยู่ในบิล #${dup.id} แล้ว`, 'error');
          return;
        }
      }
      const { error } = await sb.from('sale_orders')
        .update({ platform_order_no: value }).eq('id', detail.order.id);
      if (error) throw error;
      const partial = { platform_order_no: value };
      patchOrderInCache(detail.order.id, partial, { filterKey });
      setDetail(d => d ? { ...d, order: { ...d.order, ...partial } } : d);
      setOrders(list => list.map(o => o.id === detail.order.id ? { ...o, ...partial } : o));
      toast.push(value ? `บันทึกเลขคำสั่งซื้อ ${value}` : 'ลบเลขคำสั่งซื้อแล้ว', 'success');
      setEditOrderNo(false);
    } catch (e) {
      toast.push("บันทึกไม่ได้: " + mapError(e), 'error');
    } finally { setSavingOrderNo(false); }
  };

  const voidSale = async () => {
    if (voidLockRef.current) return; // hard guard against double-click
    if (!detail) return;
    const reason = await askPrompt({
      title: `ยกเลิกบิล #${detail.order.id}`,
      label: "เหตุผล (ไม่บังคับ)",
      defaultValue: "",
      multiline: true,
      okLabel: "ยกเลิกบิล",
      danger: true,
    });
    if (reason === null) return; // user cancelled the prompt
    voidLockRef.current = true;
    setVoiding(true);
    const voidOrderId = detail.order.id;
    const voidProductIds = (detail.items || []).map(it => it.product_id).filter(Boolean);
    try {
      const { error } = await sb.rpc('void_sale_order', { p_sale_order_id: voidOrderId, p_reason: reason || null });
      if (error) throw error;
      toast.push(`ยกเลิกบิล #${voidOrderId} แล้ว · สต็อกถูกบวกคืน`, 'success');
      runSaleVoidMirrorWithFeedback({
        toast,
        saleOrderId: voidOrderId,
        productIds: voidProductIds,
      }).catch((e) => logMirrorBackgroundError('sale-void', e));
      setDetail(null);
      if (excludeVoided) {
        removeOrderFromCache(voidOrderId, { filterKey });
        setOrders(list => list.filter(o => o.id !== voidOrderId));
        setOrderSummary(prev => {
          const next = { ...prev };
          delete next[voidOrderId];
          return next;
        });
      } else {
        invalidateSalesHistoryCache(filterKey);
        load({ force: true });
      }
    } catch (e) {
      toast.push("ยกเลิกบิลไม่ได้: " + mapError(e), 'error');
    } finally { setVoiding(false); voidLockRef.current = false; }
  };

  // Open the retroactive issue form, prefilling any buyer details the bill
  // already has (so re-issuing/correcting keeps the existing values).
  const openIssueInvoice = () => {
    if (!detail) return;
    const o = detail.order;
    setIssueBuyer({
      name: o.buyer_name || "",
      taxId: o.buyer_tax_id || "",
      address: o.buyer_address || "",
      branch: o.buyer_branch || "สำนักงานใหญ่",
    });
    setIssueOpen(true);
  };

  // Issue (or update) a full tax invoice for an existing bill, then jump
  // straight into the A4 print view. Server assigns the running number if
  // the bill doesn't have one yet (issue_tax_invoice_for_order RPC).
  const submitIssueInvoice = async () => {
    if (!detail || issuing) return;
    if (!fullBuyerValid(issueBuyer)) { toast.push("ใบกำกับภาษีเต็มรูปต้องมี ชื่อ + เลขผู้เสียภาษี (10-13 หลัก) + ที่อยู่ผู้ซื้อ", 'error'); return; }
    setIssuing(true);
    try {
      const { data, error } = await sb.rpc('issue_tax_invoice_for_order', {
        p_order_id: detail.order.id,
        p_buyer: {
          buyer_name: issueBuyer.name.trim(),
          buyer_tax_id: issueBuyer.taxId.trim() || null,
          buyer_address: issueBuyer.address.trim() || null,
          buyer_branch: issueBuyer.branch.trim() || null,
        },
      });
      if (error) throw error;
      // Reflect the updated row in the open detail panel + the list.
      setDetail(d => d ? { ...d, order: { ...d.order, ...data } } : d);
      patchOrderInCache(data.id, data, { filterKey });
      setOrders(list => list.map(o => o.id === data.id ? { ...o, ...data } : o));
      toast.push(`ออกใบกำกับภาษีเลขที่ ${data.tax_invoice_no}`, 'success');
      setIssueOpen(false);
      setReprintVariant('a4');
      setReprintId(data.id);  // open print modal straight on the A4 form
    } catch (e) {
      toast.push("ออกใบกำกับไม่ได้: " + mapError(e), 'error');
    } finally { setIssuing(false); }
  };

  const total = useMemo(()=> filteredOrders.reduce((s,o)=> s + Number(o.grand_total||0), 0), [filteredOrders]);
  // Shop revenue — net_received for e-commerce when entered, else grand_total.
  // Matches Dashboard / P&L / staff commission; active bills only.
  const totalShopRevenue = useMemo(() => filteredOrders
    .filter(o => o.status === 'active')
    .reduce((s, o) => {
      const v = (ECOMMERCE_CHANNELS.has(o.channel) && o.net_received != null)
        ? Number(o.net_received) : Number(o.grand_total) || 0;
      return s + v;
    }, 0), [filteredOrders]);
  // Sum of per-order computed profit (revenue − cost, voided bills = 0).
  // Depends on `orderSummary` being populated by load(); shows ฿0 briefly
  // on first paint, which is fine — same single source of truth as the
  // per-row profit column.
  const totalProfit = useMemo(()=> filteredOrders.reduce((s,o)=> s + (orderSummary[o.id]?.profit || 0), 0), [filteredOrders, orderSummary]);
  const totalProfitAfterVat = totalProfit / 1.07;

  const toggleSalesChannel = (value) => {
    setSelectedChannels((current) => current.includes(value)
      ? current.filter((channelValue) => channelValue !== value)
      : [...current, value]);
  };

  const openSalesHistoryExport = () => {
    if (loadedFilterRef.current !== filterKey || !filteredOrders.length) return;
    setSalesExportOpen(true);
  };

  const toggleSalesExportColumn = (key) => {
    setSalesExportColumns((current) => current.includes(key)
      ? current.filter((columnKey) => columnKey !== key)
      : [...current, key]);
  };

  const confirmSalesHistoryExport = () => {
    if (!salesExportColumns.length || loadedFilterRef.current !== filterKey || !filteredOrders.length) return;
    const columns = SALES_HISTORY_EXPORT_COLUMNS
      .filter((column) => salesExportColumns.includes(column.key))
      .map((column) => column.key);
    const rows = buildSalesHistoryExportRows(sortedOrders, orderSummary, {
      channelLabels: CHANNEL_LABELS,
      paymentLabels: PAYMENT_LABELS,
    });
    const downloaded = downloadSalesHistoryXlsx(
      salesHistoryExportFilename({ from, to, channels: normalizedChannels }),
      rows,
      columns,
    );
    if (downloaded) {
      setSalesExportOpen(false);
      toast.push(`ส่งออกยอดขาย ${rows.length.toLocaleString('th-TH')} บิล · ${columns.length} คอลัมน์แล้ว`, 'success');
    }
  };

  const salesExportButton = (
    <button
      type="button"
      className="btn-patch-log-action btn-excel-export w-full sm:w-auto"
      onClick={openSalesHistoryExport}
      disabled={loading || loadedFilterRef.current !== filterKey || !filteredOrders.length}
      title="ส่งออกยอดขายตามช่วงวันที่ Platform และคำค้นหาที่เลือกเป็นไฟล์ Excel เดียว"
    >
      <Icon name="download" size={15}/>
      Export Excel
      {filteredOrders.length > 0 && (
        <span className="opacity-75">· {filteredOrders.length.toLocaleString('th-TH')} บิล</span>
      )}
    </button>
  );

  const FilterControls = (
    <div className="space-y-3">
      {/* Platform stays full-width so the date/export toolbar above remains
          compact on tablet and desktop. Mobile keeps the same filter drawer. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="min-w-0 sm:col-span-2">
          <label className="text-xs uppercase tracking-wider text-muted">Platform</label>
          <div className="flex flex-wrap gap-2 mt-1.5">
            <button
              type="button"
              className={'px-3 py-1.5 rounded-full text-xs font-medium border transition ' +
                (!normalizedChannels.length
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface-strong/40 text-muted border-hairline hover:text-ink')}
              aria-pressed={!normalizedChannels.length}
              onClick={() => setSelectedChannels([])}
            >
              ทุก Platform
            </button>
            {CHANNELS.map((c) => {
              const active = normalizedChannels.includes(c.v);
              return (
                <button
                  key={c.v}
                  type="button"
                  className={'px-3 py-1.5 rounded-full text-xs font-medium border transition ' +
                    (active
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-strong/40 text-muted border-hairline hover:text-ink')}
                  aria-pressed={active}
                  onClick={() => toggleSalesChannel(c.v)}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
          <div className="text-[11px] text-muted-soft mt-1.5">
            {normalizedChannels.length
              ? `เลือก ${normalizedChannels.length} Platform · ระบบจะรวมไว้ในไฟล์เดียว`
              : 'ไม่เลือก Platform = รวมทุกช่องทาง'}
          </div>
        </div>
      </div>
      {/* Free-text search — bill ID or product name. Searches only
          within the currently-loaded date range, so picking a wider
          date range expands the searchable pool. */}
      <div>
        <label className="text-xs uppercase tracking-wider text-muted">ค้นหา</label>
        <div className="relative mt-1">
          {/* Wrap the icon in a `z-10` span so it stacks above the
              `<input>` — sibling absolutes without an explicit z-index
              fall behind the input's painted background, which was
              hiding this magnifying glass entirely. Mirrors the pattern
              used by every other search input in this file. */}
          <span className="absolute left-3 top-1/2 -translate-y-1/2 z-10 pointer-events-none text-muted-soft"><Icon name="search" size={16}/></span>
          <input
            type="text"
            className="input w-full !pl-9 !pr-9"
            placeholder="เลขบิล หรือ ชื่อรุ่นสินค้า…"
            value={searchQuery}
            onChange={e=>setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={()=>setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted hover:text-ink hover:bg-black/5 transition"
              aria-label="ล้างคำค้นหา"
            >
              <Icon name="x" size={14}/>
            </button>
          )}
        </div>
        {searchQuery && (
          <div className="text-[11px] text-muted-soft mt-1">
            ค้นหาในช่วงวันที่ที่เลือก · พบ {filteredOrders.length} บิล
          </div>
        )}
        {voidedSearchHit && (
          <div className="mt-2 p-3 rounded-xl border border-error/20 bg-error/5 text-sm">
            <div className="font-medium text-error">
              บิล #{voidedSearchHit.id} ถูกยกเลิกแล้ว
              {voidedSearchHit.void_reason ? ` — ${voidedSearchHit.void_reason}` : ''}
            </div>
            {voidedSearchHit.stockStatus && (
              <div className="mt-1.5">
                <VoidStockStatusBadge status={voidedSearchHit.stockStatus} showHint/>
              </div>
            )}
            <button
              type="button"
              className="btn-secondary !py-1.5 !px-3 !text-xs mt-2"
              onClick={() => setExcludeVoided(false)}
            >
              ดูบิลที่ยกเลิก
            </button>
          </div>
        )}
      </div>
      <label className="flex items-center gap-2 cursor-pointer select-none">
        <span className={"relative flex items-center justify-center w-5 h-5 rounded border transition-colors " + (excludeVoided?"bg-primary border-primary":"bg-surface-strong border-hairline")}>
          <input type="checkbox" className="sr-only" checked={excludeVoided} onChange={e=>setExcludeVoided(e.target.checked)} />
          {excludeVoided && <Icon name="check" size={13} className="text-white" strokeWidth={2.5}/>}
        </span>
        <span className="text-sm">ไม่รวมบิลที่ยกเลิก (voided)</span>
      </label>
    </div>
  );

  return (
    <div className="px-4 py-4 lg:px-10 lg:py-8 relative">
      {/* PendingNetBell — `floating` portals it to <body> so the page's
          .view-fade transform can't capture its fixed position (which made
          it jump from mid-screen to the corner on entry). */}
      <div className="hidden lg:block">
        <PendingNetBell toast={toast.push} size={50} placement="floating" floatClassName="top-[30px] right-[40px]"/>
      </div>
      {/* Summary cards — revenue (cream) + profit (Tiffany blue) split
          50/50 on sm+. Mobile: date + filter toggle sit below cards. */}
      <div className={"grid grid-cols-1 gap-3 lg:gap-4 mb-4 " + (canSeeProfit ? "sm:grid-cols-2" : "")}>
        {/* Revenue (cream) */}
        <div className="card-cream p-4 lg:p-5">
          <div className="text-xs uppercase tracking-wider text-muted">รวมทั้งหมด</div>
          <div className="font-display text-3xl lg:text-4xl mt-1 tabular-nums">{fmtTHB(total)}</div>
          <div className="text-xs text-muted mt-1">{filteredOrders.length} บิล</div>
          <span className="sales-shop-revenue-pill mt-2">
            ร้านได้รับจริง {fmtTHB(totalShopRevenue)}
          </span>
        </div>
        {/* Profit — simple liquid-glass card tinted tiffany blue (same
            recipe family as card-cream, just shifted into the teal hue).
            White text for contrast; no glossy gradient/sheen so it reads
            as a calm sibling to the cream revenue card, not a billboard. */}
        {canSeeProfit && (
        <div className="card-teal p-4 lg:p-5 rounded-2xl">
          <div className="text-xs uppercase tracking-wider text-white/70">รวมกำไร</div>
          <div className={"font-display text-3xl lg:text-4xl mt-1 tabular-nums " + (totalProfit >= 0 ? "text-white" : "text-[#ffd0d0]")}>
            {totalProfit >= 0 ? '' : '−'}{fmtTHB(Math.abs(totalProfit))}
          </div>
          <div className="text-xs text-white/60 mt-1">
            {total > 0 ? `${(totalProfit / total * 100).toFixed(1)}% ของยอดขาย` : 'ยังไม่มียอดขาย'}
          </div>
          <div className="text-xs text-white/75 mt-1 tabular-nums">
            หลังหัก VAT {totalProfitAfterVat >= 0 ? '+' : '−'}{fmtTHB(Math.abs(totalProfitAfterVat))}
          </div>
        </div>
        )}
      </div>

      {/* Tablet/desktop: keep date range and export action on one compact row. */}
      <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_auto] gap-3 items-end mb-3">
        <div className="min-w-0">
          <label className="text-xs uppercase tracking-wider text-muted">ช่วงวันที่</label>
          <DatePicker
            mode="range"
            value={range}
            onChange={handleRangeChange}
            placeholder="เลือกช่วงวันที่"
            className="mt-1 w-full"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="lg:hidden icon-btn-44 btn-secondary !p-0 !w-12 !h-12"
            onClick={()=>setFilterOpen(o=>!o)}
            aria-label="ตัวกรอง"
            aria-expanded={filterOpen}
          >
            <Icon name="filter" size={20}/>
          </button>
          {salesExportButton}
        </div>
      </div>

      {/* Mobile: preserve the stacked export/date/filter arrangement. */}
      <div className="md:hidden flex justify-end mb-3">
        {salesExportButton}
      </div>

      {/* Mobile — date range always visible; filter icon toggles the rest */}
      <div className="md:hidden mb-3 sales-date-toolbar">
        <label className="text-xs uppercase tracking-wider text-muted">ช่วงวันที่</label>
        <div className="grid grid-cols-2 gap-2 items-stretch mt-1">
          <DatePicker
            mode="range"
            value={range}
            onChange={handleRangeChange}
            placeholder="เลือกช่วงวันที่"
            className="min-w-0 w-full"
          />
          <button
            type="button"
            className="icon-btn-44 btn-secondary !p-0 !w-full !h-12"
            onClick={()=>setFilterOpen(o=>!o)}
            aria-label="ตัวกรอง"
            aria-expanded={filterOpen}
          >
            <Icon name="filter" size={20}/>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className={"mb-5 " + (filterOpen?"block":"hidden lg:block")}>{FilterControls}</div>

      {/* Desktop — grouped by day */}
      <div className="hidden lg:block space-y-4">
        {refreshing && !loading && (
          <div className="flex items-center gap-2 text-xs text-muted px-1">
            <span className="spinner"/> กำลังอัปเดต…
          </div>
        )}
        {showSkeleton && <div className="card-canvas overflow-hidden"><SkeletonRows n={6} label="กำลังโหลดบิล" /></div>}
        {showTable && !loading && filteredOrders.length===0 && (
          <div className="card-canvas p-8 text-center">
            <div className="text-muted text-sm">{searchQuery ? `ไม่พบบิลที่ตรงกับ “${searchQuery}” ในช่วงวันที่เลือก` : 'ไม่พบบิลในช่วงเวลานี้'}</div>
            {onGoPOS && (
              <button className="btn-primary mt-4 !py-2.5 !px-5" onClick={onGoPOS}>
                <Icon name="cart" size={16}/> เริ่มขายใหม่
              </button>
            )}
          </div>
        )}
        {showTable && groupedByDay.map(g => (
          <div key={g.day} className="card-canvas overflow-hidden">
            {/* Day header */}
            <div className="flex items-center justify-between px-4 py-3 border-b hairline bg-surface-cream-strong/50">
              <div className="flex items-center gap-3">
                <Icon name="calendar" size={16} className="text-primary"/>
                <span className="font-display text-lg">
                  {g.day === 'profit-asc' ? 'เรียงกำไรน้อย → มาก' : g.day === 'profit-desc' ? 'เรียงกำไรมาก → น้อย' : fmtThaiDateShort(g.day)}
                </span>
                <span className="badge-pill">{g.count} บิล</span>
              </div>
              <div className="text-right">
                <div className="text-xs uppercase tracking-wider text-muted">รวมวันนี้</div>
                <div className="font-display text-xl tabular-nums">{fmtMoney(g.total)}</div>
              </div>
            </div>
            {/* Column header */}
            <div className="grid grid-cols-12 px-4 py-2 text-xs uppercase tracking-wider text-muted-soft border-b hairline">
              <div className="col-span-1 text-center">เลขที่บิล</div>
              <div className="col-span-1 text-center">เวลา</div>
              <div className="col-span-2 text-center">SKU</div>
              <div className="col-span-1 text-center">สถานะ</div>
              <div className="col-span-2 text-center">ช่องทาง</div>
              <div className="col-span-1 text-center">ชำระ</div>
              <div className="col-span-2 text-center">ยอดสุทธิ</div>
              {!canSeeProfit ? <div className="col-span-2"/> : (
              <button
                type="button"
                className={"col-span-2 text-center justify-self-center inline-flex items-center justify-center gap-1 hover:text-primary transition " + (profitSort !== "none" ? "text-primary" : "")}
                onClick={toggleProfitSort}
                title="กดเพื่อเรียงกำไร: น้อยไปมาก → มากไปน้อย → เวลาปกติ"
              >
                กำไร
                {profitSort === "asc" && <Icon name="arrow-up" size={12}/>}
                {profitSort === "desc" && <Icon name="arrow-down" size={12}/>}
              </button>
              )}
            </div>
            {/* Rows */}
            {g.list.map(o => {
              const sm = orderSummary[o.id];
              return (
              <div key={o.id} className={"grid grid-cols-12 px-4 py-3 items-center gap-x-2 border-b hairline last:border-0 hover:bg-surface-strong/40 cursor-pointer transition-colors " + (o.status==='voided'?'opacity-60':'') + (o.net_received_pending && o.status!=='voided' ? ' bg-error/5' : '')} onClick={()=>openDetail(o)}>
                <div className="col-span-1 font-mono text-sm truncate flex justify-center items-center min-h-[34px]">
                  <span className="truncate">#{o.id}</span>
                </div>
                <div className="col-span-1 text-sm tabular-nums flex justify-center items-center min-h-[34px]">{fmtTimeBangkok(o.sale_date)}</div>
                <div className="col-span-2 text-sm min-w-0 flex flex-col justify-center items-center text-center min-h-[34px]">
                  <div className="truncate font-semibold w-full max-w-full" title={sm?.productLabel || ''}>{sm?.productLabel ?? <span className="text-muted-soft">—</span>}</div>
                  {sm?.costApprox && <span className="badge-pill !bg-warning/15 !text-[#8a6500] !text-xs mt-0.5">ทุนประมาณ</span>}
                </div>
                <div className="col-span-1 flex justify-center items-center min-h-[34px]">
                  <OrderStatusBadge order={o} hasSubstitution={sm?.hasSubstitution}/>
                </div>
                <div className="col-span-2 flex justify-center items-center min-h-[34px]">
                  <ChannelBadge order={o} />
                </div>
                <div className="col-span-1 flex justify-center items-center min-h-[34px]">
                  <PaymentMethodIcon method={o.payment_method} />
                </div>
                <div className={"col-span-2 flex flex-col justify-center items-center text-center tabular-nums min-h-[34px] " + (o.status==='voided'?'line-through':'')}>
                  <div className="font-medium">{fmtMoney(o.grand_total)}</div>
                  {ECOMMERCE_CHANNELS.has(o.channel) && o.net_received != null && (
                    <div className="text-xs text-muted-soft">ได้รับ {fmtMoney(o.net_received)}</div>
                  )}
                  {o.platform_order_no && (
                    <div className="text-[11px] text-muted-soft truncate max-w-full" title="เลขคำสั่งซื้อแพลตฟอร์ม">{o.platform_order_no}</div>
                  )}
                  {o.net_received_pending && o.status!=='voided' && (
                    <div className="text-xs text-error font-medium">รอใส่ราคา</div>
                  )}
                </div>
                <div className={"col-span-2 flex flex-col justify-center items-center text-center tabular-nums font-medium min-h-[34px] " + (o.status==='voided' ? 'text-muted-soft line-through' : sm && sm.profit >= 0 ? 'text-ink' : 'text-error')}>
                  {!canSeeProfit ? null : sm == null ? <span className="text-muted-soft">—</span> : (
                    <>
                      <div>{(sm.profit >= 0 ? '+' : '') + fmtMoney(sm.profit)}</div>
                      <div className="text-[11px] font-normal text-muted-soft">หลัง VAT {(sm.profit/1.07 >= 0 ? '+' : '') + fmtMoney(sm.profit/1.07)}</div>
                    </>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Mobile — grouped by day */}
      <div className="lg:hidden space-y-4">
        {refreshing && !loading && (
          <div className="flex items-center gap-2 text-xs text-muted px-1">
            <span className="spinner"/> กำลังอัปเดต…
          </div>
        )}
        {showSkeleton && <div className="p-4 text-muted text-sm flex items-center gap-2"><span className="spinner"/>กำลังโหลด...</div>}
        {showTable && !loading && filteredOrders.length===0 && (
          <div className="p-6 text-center">
            <div className="text-muted text-sm">{searchQuery ? `ไม่พบบิลที่ตรงกับ “${searchQuery}” ในช่วงวันที่เลือก` : 'ไม่พบบิลในช่วงเวลานี้'}</div>
            {onGoPOS && (
              <button className="btn-primary mt-3 !py-2 !px-4" onClick={onGoPOS}>
                <Icon name="cart" size={16}/> เริ่มขายใหม่
              </button>
            )}
          </div>
        )}
        {showTable && groupedByDay.map(g => (
          <div key={g.day}>
            {/* Sticky day header */}
            <div className="sticky top-14 z-20 -mx-4 px-4 py-2.5 mb-2 mobile-topbar flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Icon name="calendar" size={14} className="text-primary"/>
                <span className="font-display text-base">{fmtThaiDateShort(g.day)}</span>
                <span className="text-xs text-muted">· {g.count} บิล</span>
              </div>
              <span className="font-display text-base tabular-nums">{fmtMoney(g.total)}</span>
            </div>
            <div className="space-y-2">
              {g.list.map(o => {
                const sm = orderSummary[o.id];
                return (
                <div key={o.id} className={"card-canvas pressable p-3.5 flex items-center gap-3 " + (o.status==='voided'?'opacity-60':'') + (o.net_received_pending && o.status!=='voided' ? ' !bg-error/5' : '')} onClick={()=>openDetail(o)}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-muted">#{o.id}</span>
                      <OrderStatusBadge order={o} hasSubstitution={sm?.hasSubstitution}/>
                      <ChannelBadge order={o} iconOnly size={16} />
                    </div>
                    {sm && sm.itemCount > 0 && (
                      <div className="text-sm text-ink font-semibold mt-1 truncate" title={sm.productLabel}>{sm.productLabel}</div>
                    )}
                    <div className="text-xs text-muted mt-1 tabular-nums flex items-center gap-1.5 flex-wrap">
                      <span>{fmtTimeBangkok(o.sale_date)} น.</span>
                      <span className="text-muted-soft">·</span>
                      <PaymentMethodIcon method={o.payment_method} size={26} />
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className={"font-display text-lg leading-none tabular-nums " + (o.status==='voided'?'line-through':'')}>{fmtMoney(o.grand_total)}</div>
                    {ECOMMERCE_CHANNELS.has(o.channel) && o.net_received != null && (
                      <div className="text-xs text-muted-soft mt-0.5 tabular-nums">ได้รับ {fmtMoney(o.net_received)}</div>
                    )}
                    {o.platform_order_no && (
                      <div className="text-[11px] text-muted-soft mt-0.5">{o.platform_order_no}</div>
                    )}
                    {canSeeProfit && sm && o.status !== 'voided' && (
                      <div
                        className={"text-xs tabular-nums mt-1 inline-flex items-center gap-0.5 " + (sm.profit >= 0 ? 'text-success' : 'text-error')}
                        title={`กำไรหลัง VAT ${sm.profit/1.07 >= 0 ? '+' : ''}${fmtMoney(sm.profit/1.07)}`}
                      >
                        <Icon name={sm.profit >= 0 ? 'trend-up' : 'arrow-down'} size={12} />
                        {sm.profit >= 0 ? '+' : ''}{fmtMoney(sm.profit)}
                      </div>
                    )}
                  </div>
                  <Icon name="chevron-r" size={16} className="text-muted-soft"/>
                </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <Modal open={!!detail} onClose={editMode ? undefined : ()=>setDetail(null)} wide
        title={detail ? (
          <span>
            บิล #{detail.order.id}{detail.order.status==='voided'?' · ยกเลิกแล้ว':''}{editMode?' · กำลังแก้ไข':''}
            <span className="block text-xs font-normal text-muted-soft tracking-wider mt-0.5 truncate"
              title={detail.order.created_by_email || ''}>
              บันทึกโดย {detail.order.created_by_email || '— ไม่พบข้อมูลผู้บันทึก (บิลเก่า)'}
            </span>
          </span>
        ) : ""}
        footer={<>
          {editMode ? (<>
            <div className="flex flex-col-reverse sm:flex-row gap-2 w-full lg:w-auto lg:flex-row">
              <button className="btn-secondary" onClick={cancelEditBill} disabled={savingEdit}>ยกเลิก</button>
              <button className="btn-primary" onClick={saveEditBill} disabled={savingEdit}>
                {savingEdit ? <span className="spinner"/> : <Icon name="check" size={16}/>} บันทึกการแก้ไข
              </button>
            </div>
          </>) : (<>
            <div className="hidden lg:flex flex-wrap gap-2 justify-end w-full">
              {detail?.order.status==='active' && canVoidSale && (
                <button className="btn-secondary btn-danger-modal whitespace-nowrap flex-shrink-0" onClick={voidSale} disabled={voiding}>
                  <Icon name="trash" size={16}/>{voiding?'กำลังยกเลิก...':'ยกเลิกบิล'}
                </button>
              )}
              {detail?.order.status==='active' && canEditSale && (
                <button className="btn-print-blue whitespace-nowrap flex-shrink-0" onClick={startEditBill}
                  title="แก้ไขจำนวน / ช่องทาง / วิธีชำระ — ทุกการแก้ไขถูกบันทึกใน audit log">
                  <Icon name="edit" size={16}/> แก้ไขบิล
                </button>
              )}
              {detail && (
                <button className="btn-print-receipt whitespace-nowrap flex-shrink-0" onClick={()=>{ setReprintVariant(undefined); setReprintId(detail.order.id); }}>
                  <Icon name="receipt" size={16}/> พิมพ์ใบเสร็จ
                </button>
              )}
              {detail && canTaxInvoice && detail.order.status!=='voided' && (
                <button className="btn-print-gold whitespace-nowrap flex-shrink-0" onClick={openIssueInvoice}
                  title="ออก/อัปเดตข้อมูลผู้ซื้อ แล้วพิมพ์ใบกำกับภาษีแบบเต็มรูป (A4)">
                  <Icon name="receipt" size={16}/> ใบกำกับเต็มรูป
                </button>
              )}
              <button className="btn-secondary whitespace-nowrap flex-shrink-0" onClick={()=>setDetail(null)}>ปิด</button>
            </div>
            <MobileActionSheet
              onClose={()=>setDetail(null)}
              actions={[
                ...(detail ? [{ id: 'print', icon: 'receipt', label: 'พิมพ์ใบเสร็จ', onClick: () => { setReprintVariant(undefined); setReprintId(detail.order.id); } }] : []),
                ...(detail?.order.status === 'active' && canEditSale ? [
                  { id: 'edit', icon: 'edit', label: 'แก้ไขบิล', onClick: startEditBill },
                ] : []),
                ...(detail?.order.status === 'active' && canVoidSale ? [
                  { id: 'void', icon: 'trash', label: voiding ? 'กำลังยกเลิก...' : 'ยกเลิกบิล', onClick: voidSale, variant: 'danger', disabled: voiding },
                ] : []),
                ...(detail && canTaxInvoice && detail.order.status !== 'voided' ? [
                  { id: 'a4', icon: 'file', label: 'ใบกำกับเต็มรูป', onClick: openIssueInvoice },
                ] : []),
              ]}
            />
          </>)}
        </>}>
        {detail && (
          <div className="sale-bill-glass space-y-3">

            {/* voided banner */}
            {detail.order.status==='voided' && (
              <div className="sale-bill-alert text-error text-sm flex items-start gap-2">
                <Icon name="alert" size={16} className="mt-0.5 flex-shrink-0"/>
                <div>
                  <div className="font-medium">บิลนี้ถูกยกเลิกแล้ว</div>
                  <div className="text-xs mt-1">{fmtDateTime(detail.order.voided_at)}{detail.order.void_reason?` · ${detail.order.void_reason}`:''}</div>
                  {voidStockStatus[detail.order.id] && (
                    <VoidStockStatusBadge status={voidStockStatus[detail.order.id]} showHint className="mt-2"/>
                  )}
                </div>
              </div>
            )}

            {/* ── ข้อมูลบิล ── */}
            <div className="sale-bill-card">
              <div className="mb-3">
                <div className="sale-bill-card__chip">
                  <Icon name="receipt" size={12} className="text-muted"/>
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted">ข้อมูลบิล</span>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted mb-0.5">วันที่</div>
                  <div>{fmtDateTime(detail.order.sale_date)}</div>
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted mb-0.5">ช่องทาง</div>
                  {editMode && editDraft ? (
                    <select className="input mt-1 !py-1.5 !text-sm"
                      value={editDraft.channel}
                      onChange={e=>setEditDraft(d=>({...d, channel: e.target.value}))}>
                      {CHANNELS.map(c=> <option key={c.v} value={c.v}>{c.label}</option>)}
                    </select>
                  ) : (
                    <div>{CHANNELS.find(c=>c.v===detail.order.channel)?.label||'—'}</div>
                  )}
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted mb-0.5">ชำระ</div>
                  {editMode && editDraft ? (
                    <select className="input mt-1 !py-1.5 !text-sm"
                      value={editDraft.payment_method}
                      onChange={e=>setEditDraft(d=>({...d, payment_method: e.target.value}))}>
                      {PAYMENTS.map(p=> <option key={p.v} value={p.v}>{p.label}</option>)}
                    </select>
                  ) : (
                    <div>{PAYMENTS.find(p=>p.v===detail.order.payment_method)?.label||'—'}</div>
                  )}
                </div>
              </div>
              {detail.order.notes && (
                <div className="mt-3 pt-3 border-t hairline text-sm">
                  <div className="text-xs uppercase tracking-wider text-muted mb-1">หมายเหตุ</div>
                  <div className="whitespace-pre-wrap">{detail.order.notes}</div>
                </div>
              )}
            </div>

            {/* ── ใบกำกับภาษี ── */}
            {(detail.order.tax_invoice_no || detail.order.buyer_name) && (
              <div className="sale-bill-card sale-bill-card--soft">
                <div className="mb-3">
                  <div className="sale-bill-card__chip">
                    <Icon name="edit" size={12} className="text-muted"/>
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted">ใบกำกับภาษี</span>
                  </div>
                </div>
                <div className="space-y-1 text-sm">
                  {detail.order.tax_invoice_no && <div className="font-mono text-xs">เลขที่ {detail.order.tax_invoice_no}</div>}
                  {detail.order.buyer_name && <div>{detail.order.buyer_name}</div>}
                  {detail.order.buyer_tax_id && <div className="font-mono text-xs text-muted">TAX ID {detail.order.buyer_tax_id}</div>}
                  {detail.order.buyer_address && (
                    <div className="text-xs text-muted break-words [overflow-wrap:anywhere] whitespace-pre-wrap max-w-full">
                      {detail.order.buyer_address}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── รายการสินค้า ── */}
            <div className="sale-bill-card">
              <div className="mb-3 flex items-center gap-2 flex-wrap">
                <div className="sale-bill-card__chip">
                  <Icon name="box" size={12} className="text-muted"/>
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted">รายการสินค้า</span>
                </div>
                {editMode && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-warning/15 text-[#8a6500] font-medium"
                    title="แก้ได้เฉพาะจำนวน — ราคา/ส่วนลด/รายการสินค้า ห้ามแก้">
                    แก้ได้แค่จำนวน
                  </span>
                )}
              </div>
              <div className="divide-y hairline">
                {detail.items.map(it => {
                  const newQty = editMode && editDraft ? Number(editDraft.qtyMap[it.id]) || 0 : it.quantity;
                  const qtyChanged = editMode && newQty !== it.quantity;
                  const lineRev = applyDiscounts(it.unit_price, newQty, it.discount1_value, it.discount1_type, it.discount2_value, it.discount2_type);
                  return (
                  <div key={it.id} className="py-2.5 flex justify-between gap-3 items-center">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-sm font-mono truncate" title={saleLineSku(it)}>
                        {saleLineSku(it)}
                      </div>
                      {saleLineIsSubstitution(it) && (
                        <span style={substitutionBadgeStyle()} className="mt-0.5" title={saleLineSubstitutionCaption(it)}>
                          ส่งคนละรุ่น
                        </span>
                      )}
                      {saleLineCartCaption(it) && (
                        <div className="text-xs text-muted mt-0.5 line-clamp-2 break-words" title={saleLineCartCaption(it)}>
                          {saleLineCartCaption(it)}
                        </div>
                      )}
                      {saleLineIsSubstitution(it) && saleLineSubstitutionCaption(it) && (
                        <div className="text-xs text-[#6a1b9a]/85 mt-0.5 line-clamp-2 break-words" title={saleLineSubstitutionCaption(it)}>
                          {saleLineSubstitutionCaption(it)}
                        </div>
                      )}
                      <div className="text-xs text-muted mt-0.5">
                        {editMode ? (
                          <>เดิม {it.quantity} × {fmtTHB(it.unit_price)}</>
                        ) : (
                          <>{it.quantity} × {fmtTHB(it.unit_price)}</>
                        )}
                        {it.discount1_value?` − ${it.discount1_value}${it.discount1_type==='percent'?'%':'฿'}`:''}
                        {it.discount2_value?` − ${it.discount2_value}${it.discount2_type==='percent'?'%':'฿'}`:''}
                      </div>
                    </div>
                    {editMode && editDraft ? (
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button type="button"
                          className="w-8 h-8 rounded-md border hairline bg-surface-strong hover:bg-surface-strong/70 transition flex items-center justify-center"
                          onClick={()=>setEditDraft(d=>({...d, qtyMap: {...d.qtyMap, [it.id]: Math.max(1, (Number(d.qtyMap[it.id])||0) - 1)}}))}
                          aria-label="ลดจำนวน">
                          <Icon name="minus" size={14}/>
                        </button>
                        <input type="number" inputMode="numeric" min="1"
                          className={"input !w-16 !h-8 !py-0 !text-sm text-center tabular-nums " + (qtyChanged ? '!border-primary !bg-primary/5' : '')}
                          value={editDraft.qtyMap[it.id] ?? ''}
                          onChange={e=>{
                            const v = e.target.value.replace(/[^0-9]/g,'');
                            setEditDraft(d=>({...d, qtyMap: {...d.qtyMap, [it.id]: v === '' ? '' : Number(v)}}));
                          }}
                        />
                        <button type="button"
                          className="w-8 h-8 rounded-md border hairline bg-surface-strong hover:bg-surface-strong/70 transition flex items-center justify-center"
                          onClick={()=>setEditDraft(d=>({...d, qtyMap: {...d.qtyMap, [it.id]: (Number(d.qtyMap[it.id])||0) + 1}}))}
                          aria-label="เพิ่มจำนวน">
                          <Icon name="plus" size={14}/>
                        </button>
                        <div className={"font-medium tabular-nums text-sm w-24 text-right " + (qtyChanged ? 'text-primary' : '')}>
                          {fmtTHB(lineRev)}
                        </div>
                      </div>
                    ) : (
                      <div className="font-medium flex-shrink-0 tabular-nums text-sm">{fmtTHB(applyDiscounts(it.unit_price, it.quantity, it.discount1_value, it.discount1_type, it.discount2_value, it.discount2_type))}</div>
                    )}
                  </div>
                  );
                })}
              </div>
              {editMode && editDraft && (
                <div className="mt-3 pt-3 border-t hairline">
                  <label className="text-xs uppercase tracking-wider text-muted">เหตุผลการแก้ไข <span className="text-muted-soft normal-case tracking-normal">(ไม่บังคับ แต่แนะนำ)</span></label>
                  <textarea className="input mt-1 !text-sm" rows={2}
                    placeholder="เช่น พนักงานกดจำนวนผิด ลูกค้าสั่งจริงแค่ 1 ชิ้น"
                    value={editDraft.reason}
                    onChange={e=>setEditDraft(d=>({...d, reason: e.target.value}))}
                  />
                </div>
              )}
            </div>

            {/* ── ยอดเงิน ── */}
            <div className="sale-bill-card sale-bill-card--soft">
              <div className="mb-3">
                <div className="sale-bill-card__chip">
                  <Icon name="credit-card" size={12} className="text-muted"/>
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted">ยอดเงิน</span>
                </div>
              </div>
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-muted">
                  <span>รวมก่อนลด</span>
                  <span className="tabular-nums">
                    {editMode && editPreview ? (
                      editPreview.subtotal !== Number(detail.order.subtotal) ? (
                        <><span className="text-muted-soft line-through mr-1">{fmtTHB(detail.order.subtotal)}</span><span className="text-primary">{fmtTHB(editPreview.subtotal)}</span></>
                      ) : fmtTHB(detail.order.subtotal)
                    ) : fmtTHB(detail.order.subtotal)}
                  </span>
                </div>
                {Number(detail.order.vat_amount)>0 && (<>
                  <div className="flex justify-between text-muted-soft text-xs"><span>ก่อนหัก VAT {detail.order.vat_rate}%</span><span className="tabular-nums">{fmtTHB((editMode && editPreview ? editPreview.exVat : (Number(detail.order.grand_total)-Number(detail.order.vat_amount))))}</span></div>
                  <div className="flex justify-between text-muted-soft text-xs"><span>VAT {detail.order.vat_rate}%</span><span className="tabular-nums">{fmtTHB(editMode && editPreview ? editPreview.vat : detail.order.vat_amount)}</span></div>
                </>)}
                <div className="flex justify-between font-display text-2xl pt-2 border-t hairline">
                  <span>ยอดสุทธิ</span>
                  <span className="tabular-nums">
                    {editMode && editPreview && editPreview.grand !== Number(detail.order.grand_total) ? (
                      <><span className="text-muted-soft line-through text-base mr-2">{fmtTHB(detail.order.grand_total)}</span><span className="text-primary">{fmtTHB(editPreview.grand)}</span></>
                    ) : fmtTHB(detail.order.grand_total)}
                  </span>
                </div>
              </div>
              {ECOMMERCE_CHANNELS.has(detail.order.channel) && (
                <div className="mt-3 pt-3 border-t hairline">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm">
                      <div className="text-muted text-xs uppercase tracking-wider">เลขคำสั่งซื้อ {CHANNEL_LABELS[detail.order.channel] || detail.order.channel}</div>
                      <div className="text-xs text-muted-soft">ใช้กระทบยอดเงินโอนจากแพลตฟอร์ม</div>
                    </div>
                    {!editOrderNo ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm tabular-nums truncate">
                          {detail.order.platform_order_no || <span className="text-muted-soft">— ยังไม่ได้กรอก —</span>}
                        </span>
                        {canNetReceived && detail.order.status==='active' && (
                          <button className="btn-secondary !py-1.5 !px-2.5 !text-xs flex-shrink-0" onClick={()=>{ setOrderNoDraft(detail.order.platform_order_no || ""); setEditOrderNo(true); }}>
                            <Icon name="edit" size={12}/> แก้ไข
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input autoFocus className="input !h-9 !w-44 !rounded-lg !py-1 !text-sm"
                          value={orderNoDraft} onChange={e=>setOrderNoDraft(e.target.value)} />
                        <button className="btn-primary !py-1.5 !px-3 !text-xs" onClick={savePlatformOrderNo} disabled={savingOrderNo}>
                          {savingOrderNo ? '...' : 'บันทึก'}
                        </button>
                        <button className="btn-secondary !py-1.5 !px-2.5 !text-xs" onClick={()=>setEditOrderNo(false)} disabled={savingOrderNo}>ยกเลิก</button>
                      </div>
                    )}
                  </div>
                </div>
              )}
              {ECOMMERCE_CHANNELS.has(editMode && editDraft ? editDraft.channel : detail.order.channel) && (
                <div className="mt-3 pt-3 border-t hairline">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm">
                      <div className="text-muted text-xs uppercase tracking-wider">เงินที่ร้านได้รับ</div>
                      <div className="text-xs text-muted-soft">ใช้คำนวณกำไร · ไม่แสดงในใบเสร็จ</div>
                    </div>
                    {!editNet ? (
                      <div className="flex items-center gap-2">
                        <span className="font-display text-xl tabular-nums">
                          {detail.order.net_received != null
                            ? fmtTHB(detail.order.net_received)
                            : detail.order.net_received_pending
                              ? <span className="text-error text-sm font-sans">— รอใส่ราคา —</span>
                              : <span className="text-muted-soft text-sm font-sans">— ยังไม่ได้กรอก —</span>}
                        </span>
                        {canNetReceived && detail.order.status==='active' && (
                          <button className="btn-secondary !py-1.5 !px-2.5 !text-xs" onClick={()=>{ setNetDraft(detail.order.net_received != null ? String(detail.order.net_received) : ""); setEditNet(true); }}>
                            <Icon name="edit" size={12}/> แก้ไข
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input type="number" inputMode="decimal" autoFocus
                          className="input !h-9 !w-32 !rounded-lg !py-1 !text-sm text-right tabular-nums"
                          placeholder="0" value={netDraft} onChange={e=>setNetDraft(e.target.value)}
                        />
                        <button className="btn-primary !py-1.5 !px-3 !text-xs" onClick={saveNetReceived} disabled={savingNet}>
                          {savingNet ? '...' : 'บันทึก'}
                        </button>
                        <button className="btn-secondary !py-1.5 !px-2.5 !text-xs" onClick={()=>setEditNet(false)} disabled={savingNet}>ยกเลิก</button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* ── ประวัติการแก้ไข (admin) ── */}
            {!editMode && editHistory.length > 0 && (
              <div className="sale-bill-card">
                <button
                  type="button"
                  className="w-full flex items-center justify-between gap-2 text-left"
                  onClick={()=>setHistoryOpen(o=>!o)}
                  aria-expanded={historyOpen}
                >
                  <div className="sale-bill-card__chip">
                    <Icon name="edit" size={12} className="text-muted"/>
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted">ประวัติการแก้ไข ({editHistory.length})</span>
                  </div>
                  <Icon name={historyOpen ? 'chevron-u' : 'chevron-d'} size={16} className="text-muted-soft"/>
                </button>
                {historyOpen && (
                  <ul className="mt-3 space-y-3">
                    {editHistory.map(h => {
                      const changes = Array.isArray(h.changes) ? h.changes : [];
                      const renderVal = (field, v) => {
                        if (v == null) return '—';
                        if (field === 'channel') return CHANNEL_LABELS[v] || v;
                        if (field === 'payment_method') return PAYMENT_LABELS[v] || v;
                        return String(v);
                      };
                      return (
                        <li key={h.id} className="text-sm border-l-2 border-primary/40 pl-3">
                          <div className="flex items-baseline justify-between gap-2 flex-wrap">
                            <span className="text-xs text-muted">{fmtDateTime(h.edited_at)}</span>
                            <span className="text-xs text-muted-soft truncate" title={h.edited_by_email || ''}>
                              {h.edited_by_email || '—'}
                            </span>
                          </div>
                          <ul className="mt-1 space-y-0.5 text-xs">
                            {changes.map((c, idx) => (
                              <li key={idx} className="tabular-nums">
                                {c.field === 'quantity' ? (
                                  <>
                                    <span className="text-muted">จำนวน</span>{' '}
                                    <span className="text-ink font-medium">{c.product_name || `#${c.item_id}`}</span>:{' '}
                                    <span className="text-muted-soft line-through">{c.old}</span>{' → '}
                                    <span className="text-primary font-medium">{c.new}</span>
                                  </>
                                ) : (
                                  <>
                                    <span className="text-muted">{c.field === 'channel' ? 'ช่องทาง' : c.field === 'payment_method' ? 'ชำระ' : c.field}</span>:{' '}
                                    <span className="text-muted-soft line-through">{renderVal(c.field, c.old)}</span>{' → '}
                                    <span className="text-primary font-medium">{renderVal(c.field, c.new)}</span>
                                  </>
                                )}
                              </li>
                            ))}
                          </ul>
                          {h.reason && (
                            <div className="mt-1 text-xs text-muted-soft italic">เหตุผล: {h.reason}</div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

          </div>
        )}
      </Modal>

      <Modal
        open={salesExportOpen}
        onClose={() => setSalesExportOpen(false)}
        wide
        title="เลือกคอลัมน์สำหรับ Export ยอดขาย"
        footer={<>
          <div className="flex-1 text-xs text-muted-soft hidden sm:block">
            เลือกแล้ว {salesExportColumns.length} / {SALES_HISTORY_EXPORT_COLUMNS.length} คอลัมน์
          </div>
          <button type="button" className="btn-secondary" onClick={() => setSalesExportOpen(false)}>
            ยกเลิก
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={!salesExportColumns.length}
            onClick={confirmSalesHistoryExport}
          >
            <Icon name="download" size={15}/>
            Export Excel
          </button>
        </>}
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-3 text-sm leading-relaxed">
            เลือกเฉพาะคอลัมน์ที่ต้องการส่งให้บัญชีได้ ไฟล์จะรวมเฉพาะบิลตามช่วงวันที่ Platform
            คำค้นหา และตัวกรองที่เลือกไว้ในหน้านี้ ระบบจะจำคอลัมน์ที่เลือกไว้สำหรับครั้งถัดไป
            และเพิ่มบรรทัด “รวม” ท้ายไฟล์สำหรับจำนวนกับยอดตัวเลขที่เลือก
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-sm font-medium">คอลัมน์ในไฟล์ Excel</div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-ghost !py-1.5 !px-2.5 !text-xs"
                onClick={() => setSalesExportColumns(SALES_HISTORY_EXPORT_COLUMNS.map((column) => column.key))}
              >
                เลือกทั้งหมด
              </button>
              <button
                type="button"
                className="btn-ghost !py-1.5 !px-2.5 !text-xs"
                onClick={() => setSalesExportColumns([])}
              >
                ไม่เลือกเลย
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[55vh] overflow-y-auto pr-1">
            {SALES_HISTORY_EXPORT_COLUMNS.map((column, index) => (
              <React.Fragment key={column.key}>
                {(index === 0 || SALES_HISTORY_EXPORT_COLUMNS[index - 1].group !== column.group) && (
                  <div className="sm:col-span-2 text-xs font-semibold uppercase tracking-wider text-muted pt-2 first:pt-0">
                    {column.group}
                  </div>
                )}
                <label className="flex items-center gap-3 rounded-xl border hairline px-3 py-2.5 cursor-pointer hover:bg-surface-strong/40 transition">
                  <input
                    type="checkbox"
                    className="w-4 h-4 accent-[rgb(var(--c-primary))]"
                    checked={salesExportColumns.includes(column.key)}
                    onChange={() => toggleSalesExportColumn(column.key)}
                  />
                  <span className="text-sm">{column.label}</span>
                </label>
              </React.Fragment>
            ))}
          </div>

          {!salesExportColumns.length && (
            <div className="text-sm text-error">กรุณาเลือกอย่างน้อย 1 คอลัมน์ก่อน Export</div>
          )}

          <div className="text-[11px] text-muted-soft leading-relaxed border-t hairline pt-3">
            หมายเหตุ: ข้อมูลในไฟล์เป็นข้อมูลจากระบบ POS สำหรับให้บัญชีตรวจสอบและจัดทำเอกสารต่อ
            ควรให้ผู้ทำบัญชีตรวจสอบรูปแบบและเอกสารประกอบที่กรมสรรพากรกำหนดก่อนนำไปยื่นจริง
          </div>
        </div>
      </Modal>

      <ReceiptModal open={!!reprintId} onClose={()=>{ setReprintId(null); setReprintVariant(undefined); }} orderId={reprintId} initialVariant={reprintVariant}/>

      {/* Retroactive full-tax-invoice issuing — admin enters buyer details
          for an existing bill; the server assigns the running invoice
          number (if missing) and we jump to the A4 print view. */}
      <Modal open={issueOpen} onClose={()=>setIssueOpen(false)}
        title="ออกใบกำกับภาษีแบบเต็มรูป"
        footer={<>
          <button className="btn-secondary" onClick={()=>setIssueOpen(false)}>ยกเลิก</button>
          <button className="btn-primary" disabled={issuing || !fullBuyerValid(issueBuyer)} onClick={submitIssueInvoice}>
            {issuing ? <span className="spinner"/> : <Icon name="check" size={16}/>}
            ออก + พิมพ์ A4
          </button>
        </>}>
        <div className="space-y-3">
          <div className="text-[11px] text-muted-soft bg-surface-soft rounded-lg px-3 py-2 border hairline">
            {detail?.order?.tax_invoice_no
              ? `บิลนี้มีเลขใบกำกับ ${detail.order.tax_invoice_no} แล้ว — แก้ข้อมูลผู้ซื้อแล้วพิมพ์ซ้ำได้`
              : 'ระบบจะออกเลขที่ใบกำกับภาษีให้อัตโนมัติเมื่อกดออก (รันต่อเนื่องรายปี)'}
          </div>
          <div>
            <label className="text-xs uppercase tracking-wider text-muted">ชื่อผู้ซื้อ / บริษัท <span className="text-error">*</span></label>
            <input className="input mt-1" autoFocus placeholder="เช่น บริษัท ABC จำกัด" value={issueBuyer.name} onChange={e=>setIssueBuyer(b=>({...b,name:e.target.value}))}/>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs uppercase tracking-wider text-muted">เลขผู้เสียภาษี <span className="text-error">*</span></label>
              <input className="input mt-1 font-mono" inputMode="numeric" maxLength={13} placeholder="10-13 หลัก" value={issueBuyer.taxId} onChange={e=>setIssueBuyer(b=>({...b,taxId:e.target.value.replace(/\D/g,'').slice(0,13)}))}/>
            </div>
            <div>
              <label className="text-xs uppercase tracking-wider text-muted">สำนักงานใหญ่ / สาขา</label>
              <input className="input mt-1" placeholder="สำนักงานใหญ่" value={issueBuyer.branch} onChange={e=>setIssueBuyer(b=>({...b,branch:e.target.value}))}/>
            </div>
          </div>
          <div>
            <label className="text-xs uppercase tracking-wider text-muted">ที่อยู่ <span className="text-error">*</span></label>
            <textarea className="input mt-1" rows="3" placeholder="ที่อยู่ผู้ซื้อ (พิมพ์ในใบกำกับภาษี)" value={issueBuyer.address} onChange={e=>setIssueBuyer(b=>({...b,address:e.target.value}))}/>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* =========================================================
   ADD PRODUCT MODAL (self-contained, used from ReceiveView)
========================================================= */
function AddProductModal({ open, onClose, onAdded }) {
  const toast = useToast();
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (!open) return;
    Promise.all([
      sb.from('brands').select('*').order('name'),
      sb.from('categories').select('*').order('name'),
    ]).then(([b, c]) => {
      setBrands(b.data || []);
      setCategories(c.data || []);
      setEditing({ name: '', barcode: '', cost_price: 0, retail_price: 0, current_stock: 0 });
    });
  }, [open]);

  const handleClose = () => { setEditing(null); onClose(); };

  const save = async (p) => {
    try {
      const payload = {
        name: p.name, barcode: p.barcode || null,
        cost_price: p.cost_price || 0, retail_price: p.retail_price || 0,
        current_stock: 0, // stock always flows through stock_movements
        brand_id: p.brand_id || null,
        category_id: p.category_id || null,
      };
      // .select().single() so we get the inserted row (with id) back to push
      // straight into the receive list.
      const { data, error } = await sb.from('products').insert(payload).select().single();
      if (error) throw error;
      toast.push("เพิ่มสินค้าใหม่สำเร็จ — เพิ่มเข้ารายการรับเข้าแล้ว กรอกจำนวนได้เลย", "success");
      handleClose();
      if (onAdded) onAdded(data);
    } catch (e) {
      toast.push("บันทึกไม่ได้: " + e.message, "error");
    }
  };

  const addBrand = async (name) => {
    const t = (name||"").trim(); if (!t) return null;
    const { data, error } = await sb.from('brands').insert({ name: t }).select().single();
    if (error) { toast.push("เพิ่มแบรนด์ไม่ได้: " + mapError(error), 'error'); return null; }
    setBrands(b => [...b, data].sort((a,b)=>a.name.localeCompare(b.name)));
    return data.id;
  };
  const addCategory = async (name) => {
    const t = (name||"").trim(); if (!t) return null;
    const { data, error } = await sb.from('categories').insert({ name: t }).select().single();
    if (error) { toast.push("เพิ่มหมวดไม่ได้: " + mapError(error), 'error'); return null; }
    setCategories(c => [...c, data].sort((a,b)=>a.name.localeCompare(b.name)));
    return data.id;
  };

  return (
    <ProductEditor
      editing={editing}
      onClose={handleClose}
      onSave={save}
      brands={brands}
      categories={categories}
      addBrand={addBrand}
      addCategory={addCategory}
      createHint={<>บันทึกแล้วสินค้าจะถูกเพิ่มเข้า <span className="font-medium text-ink">รายการรับเข้า</span> ทันที — กรอกจำนวนเพื่อรับสต็อก</>}
    />
  );
}

/* =========================================================
   STOCK VIEW (Receive + Return tabs)
========================================================= */
// Shown in place of a create form when the user may only look at history.
function ViewOnlyNotice({ what }) {
  return (
    <div className="card-canvas p-5 text-sm text-muted flex items-start gap-3">
      <Icon name="lock" size={18} className="shrink-0 mt-0.5"/>
      <div>
        <div className="font-medium text-ink">ดูได้อย่างเดียว</div>
        <div className="mt-0.5">ไม่มีสิทธิ์{what} — กด "ดูประวัติ" เพื่อดูบิลย้อนหลัง หรือขอให้ Super Admin เปิดสิทธิ์</div>
      </div>
    </div>
  );
}

function ReceiveView() {
  const toast = useToast();
  const askConfirm = useConfirm();
  const { can } = usePerms();
  const canCreate = can('receive.create');
  const [tab, setTab] = useState('receive');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [addProductOpen, setAddProductOpen] = useState(false);
  const [brvPhase, setBrvPhase] = useState('empty');
  // Ref to the active StockMovementForm so AddProductModal can push the
  // newly-created product straight into "รายการรับเข้า".
  const formRef = useRef(null);
  // Tabs in display order. The third tab (`bulk_receive`) renders a
  // completely different view — the AI-driven multi-bill wizard — so
  // we branch rendering below instead of feeding it through
  // StockMovementForm. AI scanning lives ONLY on this tab now; the
  // regular receive tab is purely manual.
  const tabs = [
    { k: 'receive',      label: 'รับเข้า',        shortLabel: 'รับเข้า', icon: 'package-in',  hint: 'รับสินค้าจากบริษัท · เพิ่มสต็อก' },
    { k: 'bulk_receive', label: 'รับเข้า ×10',    shortLabel: '×10',     icon: 'scan',        hint: 'สแกนบิล CMG หลายใบในครั้งเดียวด้วย AI', ai: true },
    { k: 'claim',        label: 'ส่งเคลม / คืน',  shortLabel: 'เคลม',    icon: 'package-out', hint: 'ส่งสินค้าคืนบริษัท · หักสต็อก', divideBefore: true },
  ];
  const TabGroup = <KindTabs tabs={tabs} current={tab} onChange={setTab} Icon={Icon} />;
  // Header actions. On desktop we render icon + text. On mobile we
  // collapse to icon-only 44pt squares so the row fits beside the kind
  // tabs without wrapping to a second line on iPhone-width screens.
  // History button uses the active tab's kind — except for bulk_receive
  // which shares the 'receive' history (one receive_orders table).
  const historyKind = tab === 'bulk_receive' ? 'receive' : tab;
  const ActionButtons = (
    <div className="flex items-center gap-2 lg:grid lg:grid-cols-2">
      {/* Mobile: 48×48 to vertically align with the KindTabs pill bar
          (which is ~48px tall due to its inner padding). Icon bumped
          to 22px so it fills the larger tap area and reads clearly
          without a text label. Desktop reverts to icon + text. */}
      {can('products.edit|receive.create') && (
      <button
        className="btn-add-product !py-2 !text-sm icon-btn-44 !w-12 !h-12 lg:!w-auto lg:!h-10 whitespace-nowrap flex-shrink-0"
        onClick={()=>setAddProductOpen(true)}
        aria-label="เพิ่มรุ่นสินค้า"
      >
        <Icon name="plus" size={22} className="lg:!w-[18px] lg:!h-[18px]"/>
        <span className="hidden lg:inline lg:ml-1">เพิ่มรุ่นสินค้า</span>
      </button>
      )}
      <button
        className="btn-secondary !py-2 !text-sm icon-btn-44 !w-12 !h-12 lg:!w-auto lg:!h-10 whitespace-nowrap flex-shrink-0"
        onClick={()=>setHistoryOpen(true)}
        aria-label="ดูประวัติ"
      >
        <Icon name="receipt" size={22} className="lg:!w-[18px] lg:!h-[18px]"/>
        <span className="hidden lg:inline lg:ml-1">ดูประวัติ</span>
      </button>
    </div>
  );
  const inReviewFocus = tab === 'bulk_receive' && brvPhase === 'review';
  return (
    <div className={inReviewFocus ? 'receive-focus-review' : ''}>
      {/* Desktop header */}
      <header className="hidden lg:flex px-10 pt-8 pb-6 items-end justify-between border-b hairline gap-4">
        <div>
          <h1 className="font-display text-5xl leading-tight text-ink">รับสินค้าจากบริษัท</h1>
        </div>
        <div className="flex items-center gap-8 pb-1">
          {TabGroup}
          {ActionButtons}
        </div>
      </header>

      <div className={'px-4 py-4 lg:px-10 lg:py-8' + (inReviewFocus ? ' receive-focus-review__body' : '')}>
        {!inReviewFocus && (
          <MobilePageBand actions={ActionButtons} className="mb-3 -mx-4">
            {TabGroup}
          </MobilePageBand>
        )}
        {!inReviewFocus && (
          <p className="text-xs text-muted mb-4 lg:hidden truncate" title={tabs.find(t=>t.k===tab).hint}>
            {tabs.find(t=>t.k===tab).hint}
          </p>
        )}
        {!canCreate ? (
          <ViewOnlyNotice what={tab === 'claim' ? 'ส่งเคลมคืนบริษัท' : 'รับสินค้าเข้า'}/>
        ) : tab === 'bulk_receive' ? (
          <BulkReceiveView key="bulk_receive" toast={toast} confirm={askConfirm} onPhaseChange={setBrvPhase} />
        ) : (
          <StockMovementForm key={tab} kind={tab} ref={formRef} />
        )}
        <MovementHistoryModal open={historyOpen} onClose={()=>setHistoryOpen(false)} kind={historyKind}/>
        <AddProductModal
          open={addProductOpen}
          onClose={()=>setAddProductOpen(false)}
          onAdded={(product)=>{
            // Only push into the receive list when on the "receive" tab —
            // the claim/bulk tabs use different lists/forms.
            if (tab === 'receive') formRef.current?.addItemFromCreated(product);
          }}
        />
      </div>
    </div>
  );
}
function ReturnView()  {
  const [historyOpen, setHistoryOpen] = useState(false);
  const canCreate = useCan('return.create');
  // Same pattern as ReceiveView's ActionButtons: icon-only on mobile,
  // icon + text on desktop. Keeps the iPhone header from wrapping.
  const HistoryBtn = (
    // Mobile: 48×48 so it lines up with the form's search input
    // (`!py-3 !text-base` ≈ 48px tall) and the camera-scan button next
    // to it. Icon bumped to 22px to fill the larger button visually.
    <button
      className="btn-secondary !py-2 !text-sm icon-btn-44 !w-12 !h-12 lg:!w-auto lg:!h-auto whitespace-nowrap flex-shrink-0"
      onClick={()=>setHistoryOpen(true)}
      aria-label="ดูประวัติรับคืน"
    >
      <Icon name="receipt" size={22} className="lg:!w-[18px] lg:!h-[18px]"/>
      <span className="hidden lg:inline lg:ml-1">ดูประวัติรับคืน</span>
    </button>
  );
  return (
    <div>
      {/* Desktop header */}
      <header className="hidden lg:flex px-10 pt-8 pb-6 items-end justify-between border-b hairline gap-4">
        <div>
          <h1 className="font-display text-5xl leading-tight text-ink">รับคืนจากลูกค้า</h1>
        </div>
        <div className="pb-1">{HistoryBtn}</div>
      </header>

      <div className="px-4 py-4 lg:px-10 lg:py-8">
        <MobilePageBand actions={HistoryBtn} className="mb-3 -mx-4 lg:hidden">
          <span className="text-sm font-medium text-ink truncate">รับคืนจากลูกค้า</span>
        </MobilePageBand>
        {/* On mobile, dock the history button inline with the form's
            search row via the `headerAction` prop instead of giving it
            its own row. Desktop keeps the button in the page header. */}
        {canCreate ? <StockMovementForm kind="return"/> : <ViewOnlyNotice what="รับคืนจากลูกค้า"/>}
        <MovementHistoryModal open={historyOpen} onClose={()=>setHistoryOpen(false)} kind="return"/>
      </div>
    </div>
  );
}

/**
 * BillPickerPopup — when the user adds a product on the customer-Return form
 * without first picking a bill, this modal lists every active sale order
 * that contains that product, newest first. Bills that already have a
 * non-voided return order are shown disabled (`มีรายการคืนแล้ว`) so the
 * user cannot double-return; voiding the existing return re-enables the
 * bill (since the blocked set is computed at open time).
 *
 * Returns the picked sale + its full sale_order_items array so the caller
 * can both lock the bill AND auto-fill price/qty caps for the requested
 * product without a second round-trip.
 */
function BillPickerPopup({ open, product, onPick, onClose }) {
  const [rows, setRows] = useState(null);     // null = loading, [] = empty
  const [blocked, setBlocked] = useState(() => new Set());
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!open || !product?.id) return;
    let cancel = false;
    setRows(null);
    (async () => {
      // 1) Bills that sold this product (active only).
      //    PostgREST !inner join lets us filter on the parent's status field.
      //
      //    ⚠️ Ordering: `.order('sale_date', { foreignTable: 'sale_orders' })`
      //    only sorts the EMBEDDED children — it does NOT order the outer
      //    `sale_order_items` rows. Default outer order is by PK ascending,
      //    so on heavy-selling SKUs we were silently fetching the OLDEST
      //    200 items and never reaching recent bills (user saw newest as
      //    2565 even with fresh 2569 sales). Sorting on `sale_order_id`
      //    desc fixes this because the PK is monotonic with sale time.
      const { data: activeHits } = await sb.from('sale_order_items')
        .select('quantity, unit_price, sale_orders!inner(id, sale_date, channel, grand_total, status, void_reason)')
        .eq('product_id', product.id)
        .eq('sale_orders.status', 'active')
        .order('sale_order_id', { ascending: false })
        .limit(200);

      const { data: voidHits } = await sb.from('sale_order_items')
        .select('quantity, unit_price, sale_orders!inner(id, sale_date, channel, grand_total, status, void_reason)')
        .eq('product_id', product.id)
        .eq('sale_orders.status', 'voided')
        .eq('sale_orders.channel', 'tiktok')
        .ilike('sale_orders.void_reason', '%TikTok%cancel%')
        .order('sale_order_id', { ascending: false })
        .limit(50);

      const hits = [...(activeHits || []), ...(voidHits || [])];

      // Group by sale_order_id — one row per bill even if it sold the same
      // product on multiple lines (rare, but happens with split discounts).
      const map = new Map();
      for (const r of hits || []) {
        const so = r.sale_orders;
        if (!so) continue;
        const key = so.id;
        const cur = map.get(key) || {
          id: so.id, sale_date: so.sale_date, channel: so.channel,
          grand_total: so.grand_total, status: so.status, void_reason: so.void_reason,
          totalQty: 0, lastUnitPrice: r.unit_price,
          isTikTokCancelledVoid: so.status === 'voided'
            && so.channel === 'tiktok'
            && String(so.void_reason || '').toLowerCase().includes('cancel'),
        };
        cur.totalQty += Number(r.quantity) || 0;
        // First row wins for unit_price display since hits are date-desc;
        // good enough for the picker preview.
        map.set(key, cur);
      }
      // Always sort newest-first in JS — relying on PostgREST's
      // foreignTable order is fragile (it sorts the joined rows but the
      // outer iteration order isn't guaranteed across drivers/versions).
      const grouped = Array.from(map.values()).sort((a, b) => {
        const ad = a.sale_date || '';
        const bd = b.sale_date || '';
        if (ad !== bd) return bd.localeCompare(ad);
        return b.id - a.id; // tie-break by id desc
      });

      // 2) Bills already returned (active returns only).
      const { data: returned } = await sb.from('return_orders')
        .select('original_sale_order_id')
        .is('voided_at', null)
        .not('original_sale_order_id', 'is', null);
      const blockedSet = new Set((returned || []).map(r => r.original_sale_order_id));

      if (!cancel) {
        setRows(grouped);
        setBlocked(blockedSet);
      }
    })();
    return () => { cancel = true; };
  }, [open, product?.id]);

  const handlePick = async (row) => {
    if (blocked.has(row.id) || picking) return;
    setPicking(true);
    try {
      // Fetch the bill's full line items so the caller can validate
      // membership of future cart additions AND snap prices/qty caps.
      const { data: items } = await sb.from('sale_order_items')
        .select('*').eq('sale_order_id', row.id);
      onPick({ ...row, items: items || [] });
    } finally {
      setPicking(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose}
      title={product ? `เลือกบิลที่ขาย "${product.name}"` : 'เลือกบิล'}
      footer={<button className="btn-secondary" onClick={onClose}>ยกเลิก</button>}>
      {rows === null && (
        <div className="p-6 text-sm text-muted flex items-center gap-2">
          <span className="spinner"/>กำลังโหลดรายการบิล...
        </div>
      )}
      {rows && rows.length === 0 && (
        <div className="p-8 text-center text-muted text-sm card-canvas">
          <Icon name="receipt" size={28} className="mx-auto mb-2 text-muted-soft"/>
          ยังไม่เคยขายสินค้านี้ในบิลใดเลย
          <div className="text-xs text-muted-soft mt-2">
            หากบิลเก่าไม่ปรากฏ อาจเป็นเพราะบิลถูกยกเลิก
          </div>
        </div>
      )}
      {rows && rows.length > 0 && (
        <div className="card-canvas overflow-hidden max-h-[60vh] overflow-y-auto">
          {rows.map(r => {
            const isBlocked = blocked.has(r.id);
            return (
              <button
                key={r.id} type="button"
                disabled={isBlocked || picking}
                onClick={() => handlePick(r)}
                className={"w-full text-left px-4 py-3 border-b hairline last:border-0 transition-colors " +
                  (isBlocked ? "opacity-50 cursor-not-allowed bg-error/5" : "hover:bg-surface-strong/50 cursor-pointer")}
              >
                {/* Desktop row */}
                <div className="hidden lg:flex items-center gap-3">
                  <div className="flex-shrink-0 w-24">
                    <span className="font-mono text-xs font-semibold">#{r.id}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm">{fmtThaiDateShort(r.sale_date)}</div>
                    <div className="text-xs text-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <ChannelBadge channel={r.channel} iconOnly size={14} />
                      <span>{r.totalQty.toLocaleString('th-TH')} ชิ้น · {fmtTHB(r.lastUnitPrice)}/ชิ้น</span>
                      {r.isTikTokCancelledVoid && (
                        <span className="badge-pill !bg-error/10 !text-error !text-[10px]">ยกเลิก TikTok</span>
                      )}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-sm font-medium tabular-nums">{fmtTHB(r.grand_total)}</div>
                    {isBlocked && (
                      <span className="badge-pill !bg-error/10 !text-error mt-0.5 text-[10px]">มีรายการคืนแล้ว</span>
                    )}
                  </div>
                  {!isBlocked && <Icon name="chevron-r" size={16} className="text-muted-soft flex-shrink-0"/>}
                </div>
                {/* Mobile stacked card */}
                <div className="lg:hidden flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold">#{r.id}</span>
                      <span className="text-sm font-medium tabular-nums">{fmtTHB(r.grand_total)}</span>
                    </div>
                    <div className="text-xs text-muted mt-1">{fmtThaiDateShort(r.sale_date)}</div>
                    <div className="text-xs text-muted-soft mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <ChannelBadge channel={r.channel} iconOnly size={14} />
                      <span>{r.totalQty.toLocaleString('th-TH')} ชิ้น · {fmtTHB(r.lastUnitPrice)}/ชิ้น</span>
                      {r.isTikTokCancelledVoid && (
                        <span className="badge-pill !bg-error/10 !text-error !text-[10px]">ยกเลิก TikTok</span>
                      )}
                      {isBlocked && (
                        <span className="badge-pill !bg-error/10 !text-error !text-[10px]">มีรายการคืนแล้ว</span>
                      )}
                    </div>
                  </div>
                  {!isBlocked && <Icon name="chevron-r" size={16} className="text-muted-soft flex-shrink-0"/>}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

const StockMovementForm = React.forwardRef(function StockMovementForm({ kind, headerAction, searchRowAction }, ref) {
  const toast = useToast();
  const askConfirm = useConfirm();
  const productSearchRef = useRef(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  // Duplicate-bill guard — fetched once on form mount. Used only for
  // `kind === 'receive'` but the hook runs unconditionally to honour
  // React's rules of hooks. The query is cheap (≤7-day window) and the
  // result powers the small "พึ่งรับ X วันก่อน" badges in MovementItemsPanel.
  // Destructure the new { map, refresh } shape; we don't need refresh
  // here (StockMovementForm isn't a batch flow), but pulling the map
  // out keeps the prop name unchanged downstream in MovementItemsPanel.
  const { map: recentReceivesMap } = useRecentReceivesMap();
  const [date, setDate] = useState(todayISO());
  const [channel, setChannel] = useState("store");
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  // Receive-specific
  const [supplierName, setSupplierName] = useState("");
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState("");
  // Thai 13-digit tax ID of the supplier — required for ภ.พ.30 รายงานภาษีซื้อ
  // export. Optional in DB; only persisted for kind='receive'.
  const [supplierTaxId, setSupplierTaxId] = useState("");
  // Receive only — selected supplier from the registry (suppliers table).
  // When set, supplier_id is sent to the RPC and name/tax id mirror the record.
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [supplierPickerOpen, setSupplierPickerOpen] = useState(false);
  const [hasVat, setHasVat] = useState(false);
  // Provenance flag — 'manual' (typed by hand) or 'ai_cmg' (bulk-scanned by
  // AI). Flipped to 'ai_cmg' the moment `addItemsFromAi` runs; sent in the
  // header payload so reports / history can distinguish the two sources.
  // Reset back to 'manual' on submit / clear.
  const [createdVia, setCreatedVia] = useState('manual');
  // Cost-percent auto-fill (receive + claim) — defaults reset every form mount
  const [costPctEnabled, setCostPctEnabled] = useState(false);
  const [costPct, setCostPct] = useState(58);
  const [costPctMode, setCostPctMode] = useState('once'); // 'once' | 'persist'
  const [costPctChooserOpen, setCostPctChooserOpen] = useState(false);
  // Return-specific. `selectedSale` carries `.items` (sale_order_items) once
  // a bill is locked — used to validate that any further cart additions
  // actually belong to that bill (1 ใบรับคืน = 1 บิลขาย).
  const [origSaleId, setOrigSaleId] = useState("");
  const [returnReason, setReturnReason] = useState("");
  // Refund-only flag:
  //   true  = customer physically returned the product → stock is replenished (DEFAULT)
  //   false = platform refunded but the physical product never came back
  //           (lost in transit / customer kept it) → RPC skips stock adjust
  // Defaults to true because the vast majority of in-store returns involve
  // the customer physically handing back the item. Staff only tick the
  // "refund only" checkbox in exceptional cases.
  const [goodsReturned, setGoodsReturned] = useState(true);
  const [tiktokCancelMeta, setTiktokCancelMeta] = useState(null);
  const [saleSearch, setSaleSearch] = useState("");
  const [recentSales, setRecentSales] = useState([]);
  const [saleSearching, setSaleSearching] = useState(false);
  // Server-side hits for bill IDs that fall OUTSIDE the recent-50
  // preload. Without this, searching for an older bill (e.g. #121751
  // when 50 newer bills exist) silently returns "ไม่พบบิล" because
  // `recentSales` doesn't contain it. Populated on every query change
  // when the input parses as a positive integer; cleared otherwise.
  const [saleLookupHits, setSaleLookupHits] = useState([]);
  const [selectedSale, setSelectedSale] = useState(null);
  // Bill-picker popup state — opened when user adds a product on the return
  // form without having a bill locked yet. `pendingProduct` is the product
  // the user just tapped; on bill-pick we both lock the bill and add it.
  const [billPickerOpen, setBillPickerOpen] = useState(false);
  const [pendingProduct, setPendingProduct] = useState(null);
  // Shared
  const [notes, setNotes] = useState("");
  // Validation + confirm
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const submitLockRef = useRef(false); // hard guard against double-submit
  const [syncTikTokAfterReceive, setSyncTikTokAfterReceive] = useState(true);
  const [tiktokConnected, setTiktokConnected] = useState(false);
  const [tiktokMinPct, setTiktokMinPct] = useState(60);
  const [showTiktokMatchError, setShowTiktokMatchError] = useState(false);
  const [pendingTiktokProduct, setPendingTiktokProduct] = useState(null);
  const [tiktokPromptOpen, setTiktokPromptOpen] = useState(false);
  const [tiktokMatchOpen, setTiktokMatchOpen] = useState(false);
  const [tiktokMatchLineIndex, setTiktokMatchLineIndex] = useState(null);

  useEffect(() => {
    if (kind !== 'receive' && kind !== 'return') return;
    let cancelled = false;
    (async () => {
      try {
        const st = await getTikTokConnectionStatus();
        if (!cancelled) setTiktokConnected(!!st?.connected && !st?.token_expired);
      } catch {
        if (!cancelled) setTiktokConnected(false);
      }
    })();
    return () => { cancelled = true; };
  }, [kind]);

  const tiktokMirrorOn = kind === 'receive' && syncTikTokAfterReceive && tiktokConnected;
  const tiktokCatalogLines = React.useMemo(() => {
    const seen = new Set();
    const lines = [];
    const pushLine = (l) => {
      if (!l.product_id || seen.has(l.product_id)) return;
      seen.add(l.product_id);
      lines.push(l);
    };
    items.forEach(l => pushLine({
      product_id: l.product_id,
      product_name: l.product_name,
      barcode: l.barcode,
      quantity: l.quantity,
    }));
    if (kind === 'receive' && tiktokMirrorOn) {
      results.forEach(p => pushLine({
        product_id: p.id,
        product_name: p.name,
        barcode: p.barcode || null,
        quantity: 1,
      }));
    }
    if (
      pendingTiktokProduct &&
      tiktokMatchLineIndex == null &&
      (tiktokPromptOpen || tiktokMatchOpen)
    ) {
      pushLine({
        product_id: pendingTiktokProduct.id,
        product_name: pendingTiktokProduct.name,
        barcode: pendingTiktokProduct.barcode || null,
        quantity: 1,
      });
    }
    return lines;
  }, [items, results, kind, tiktokMirrorOn, pendingTiktokProduct, tiktokPromptOpen, tiktokMatchOpen, tiktokMatchLineIndex]);
  const {
    catalog: tiktokCatalog,
    catalogLoading: tiktokCatalogLoading,
    loadError: tiktokCatalogError,
    mappingsByProductId,
    stocksByProductId,
    searchCatalog: searchTiktokCatalog,
    reloadCatalog: reloadTiktokCatalog,
    refreshMappings: refreshTiktokMappings,
  } = useTikTokMirrorCatalog({ enabled: tiktokMirrorOn, lines: tiktokCatalogLines });

  const effectiveMappingsByProductId = React.useMemo(() => {
    const out = { ...mappingsByProductId };
    for (const l of items) {
      if (l.tiktok_skip || !l.product_id) continue;
      if (l.tiktok_mapping) out[l.product_id] = l.tiktok_mapping;
      else if (l.tiktok_sku) {
        out[l.product_id] = mappingRowFromTiktokSku(l.tiktok_sku, l.product_id);
      }
    }
    return out;
  }, [mappingsByProductId, items]);

  useEffect(() => {
    if (!tiktokMirrorOn) return;
    setItems(prev => {
      let changed = false;
      const next = prev.map(l => {
        if (l.tiktok_manual || l.tiktok_skip || l.tiktok_sku || l.tiktok_mapping) return l;
        const m = mappingsByProductId[l.product_id];
        if (m) { changed = true; return { ...l, tiktok_mapping: m }; }
        return l;
      });
      return changed ? next : prev;
    });
  }, [tiktokMirrorOn, mappingsByProductId]);

  // Recent sales for the search-by-bill-id list shown when no bill is locked.
  // Only relevant on the return form. Pulled once per mount per kind change —
  // the list is short (50) and we filter client-side as the user types.
  useEffect(()=>{
    if (kind !== 'return') return;
    let cancel = false;
    setSaleSearching(true);
    (async()=>{
      const { data } = await excludePendingTikTok(
        sb.from('sale_orders').select('id, sale_date, channel, grand_total')
          .eq('status','active').order('sale_date',{ascending:false}).limit(50),
      );
      if (!cancel) { setRecentSales(data||[]); setSaleSearching(false); }
    })();
    return ()=>{ cancel=true; };
  }, [kind]);

  // Server-side bill lookup — runs whenever the user types a numeric
  // query that isn't already covered by the recent-50 preload. Uses
  // `eq('id', n)` so it hits the primary-key index (single-row, ~1ms)
  // and works for ANY bill in the database, not just recent ones.
  // Debounced 200ms so fast typing doesn't fire one request per keystroke.
  useEffect(() => {
    if (kind !== 'return') return;
    const q = saleSearch.trim();
    // Only run for plausible IDs: digits only, ≥3 chars (avoid
    // querying for every single keystroke). Empty / non-numeric input
    // clears any stale hits so the dropdown collapses cleanly.
    if (!/^\d{3,}$/.test(q)) { setSaleLookupHits([]); return; }
    const n = parseInt(q, 10);
    if (!Number.isFinite(n) || n <= 0) { setSaleLookupHits([]); return; }
    let cancel = false;
    setSaleSearching(true);
    const t = setTimeout(async () => {
      const cols = 'id, sale_date, channel, grand_total, status, void_reason';
      const { data: activeHit } = await sb.from('sale_orders')
        .select(cols)
        .eq('status', 'active')
        .eq('id', n)
        .maybeSingle();

      let hit = activeHit;
      if (!hit) {
        const { data: voidHit } = await sb.from('sale_orders')
          .select(cols)
          .eq('id', n)
          .eq('status', 'voided')
          .eq('channel', 'tiktok')
          .ilike('void_reason', '%TikTok%cancel%')
          .maybeSingle();
        hit = voidHit;
      }

      if (!cancel) {
        setSaleLookupHits(hit ? [normalizeReturnLookupSale(hit)] : []);
        setSaleSearching(false);
      }
    }, 200);
    return () => { cancel = true; clearTimeout(t); };
  }, [kind, saleSearch]);

  const saleResults = React.useMemo(()=>{
    const q = saleSearch.trim();
    if (!q) return recentSales.slice(0,15);
    // Client-side filter of recent-50 first (instant feedback for
    // recently-sold bills), then merge with server hits for older
    // bills not in the preload. Dedup by id since the same bill can
    // appear in both lists when the user types its exact number.
    const clientHits = recentSales.filter(s => String(s.id).includes(q));
    const seen = new Set(clientHits.map(s => s.id));
    const merged = [...clientHits, ...saleLookupHits.filter(s => !seen.has(s.id))];
    return merged.slice(0, 15);
  }, [recentSales, saleSearch, saleLookupHits]);

  // Convert a sale_order_items row to a return cart line. Used both when
  // pre-filling from a search-bill pick and when adding a single product
  // after bill-picker pop-up confirmation. The unit_price comes from what
  // was actually charged on the original bill (NOT the catalog's current
  // retail_price) so the return value lines up with the original sale —
  // critical for P&L math.
  const lineFromSaleItem = (l, overrideQty) => ({
    _uid: (crypto.randomUUID?.() || `r${Math.random().toString(36).slice(2)}${Date.now()}`),
    product_id: l.product_id,
    product_name: l.product_name,
    retail_price: l.unit_price,
    cost_price: 0,
    quantity: overrideQty != null ? overrideQty : l.quantity,
    unit: 'เรือน',
    unit_price: l.unit_price,
    manualPrice: true,
    discount1_value: 0, discount1_type: null,
    discount2_value: 0, discount2_type: null,
  });

  // Path A — user searched the bill by ID and picked it. Auto-fill the cart
  // with ALL items from that bill (the old behavior), since they explicitly
  // chose the bill first.
  const selectSaleFromSearch = async (sale) => {
    const { data: existingReturns } = await sb.from('return_orders')
      .select('id')
      .eq('original_sale_order_id', sale.id)
      .is('voided_at', null)
      .limit(5);
    if (existingReturns?.length) {
      const ids = existingReturns.map(r => `#${r.id}`).join(', ');
      const proceed = await askConfirm({
        title: 'บิลนี้มีใบรับคืนอยู่แล้ว',
        message: `บิลขาย #${sale.id} มีใบรับคืน ${ids} ที่ยังไม่ยกเลิก — คืนซ้ำจะบวกสต็อกเกินจริง ต้องการดำเนินการต่อหรือไม่?`,
        okLabel: 'ดำเนินการต่อ',
        danger: true,
      });
      if (!proceed) return;
    }
    const { data } = await sb.from('sale_order_items').select('*').eq('sale_order_id', sale.id);
    const fullSale = { ...normalizeReturnLookupSale(sale), items: data || [] };
    setSelectedSale(fullSale);
    setOrigSaleId(String(sale.id));
    if (sale.sale_date) setDate(isoFromTimestamptz(sale.sale_date));
    if (sale.channel) setChannel(sale.channel);
    if (isTikTokCancelledVoid(fullSale)) {
      try {
        const meta = await fetchTikTokCancelReturnMeta(sb, sale.id);
        setTiktokCancelMeta(meta);
        setGoodsReturned(recommendedGoodsReturned(meta));
        if (meta?.void_reason) setReturnReason(meta.void_reason);
      } catch {
        setTiktokCancelMeta(null);
      }
    } else {
      setTiktokCancelMeta(null);
      setGoodsReturned(true);
    }
    if (data && data.length) {
      setItems(data.map(l => lineFromSaleItem(l)));
    }
  };

  // Path B — user added a product first; BillPickerPopup returned the picked
  // bill (with `.items` already fetched). Lock the bill and add ONLY the
  // requested product, with price/qty snapped from the bill (qty=1 by
  // default; user can adjust up to the original sold quantity).
  const selectSaleFromPopup = async (sale) => {
    const fullSale = normalizeReturnLookupSale(sale);
    setSelectedSale(fullSale);
    setOrigSaleId(String(sale.id));
    if (sale.sale_date) setDate(isoFromTimestamptz(sale.sale_date));
    if (sale.channel) setChannel(sale.channel);
    if (isTikTokCancelledVoid(fullSale)) {
      try {
        const meta = await fetchTikTokCancelReturnMeta(sb, sale.id);
        setTiktokCancelMeta(meta);
        setGoodsReturned(recommendedGoodsReturned(meta));
        if (meta?.void_reason) setReturnReason(meta.void_reason);
      } catch {
        setTiktokCancelMeta(null);
      }
    } else {
      setTiktokCancelMeta(null);
      setGoodsReturned(true);
    }
    if (pendingProduct) {
      const saleLine = (sale.items || []).find(l => l.product_id === pendingProduct.id);
      if (saleLine) {
        setItems(it => [...it, lineFromSaleItem(saleLine, 1)]);
      }
    }
    setBillPickerOpen(false);
    setPendingProduct(null);
  };

  // Clearing the locked bill drops every cart line — the cart only makes
  // sense in the context of one bill. Confirmation lives in the trash icon's
  // title attribute; we keep the action itself snappy.
  const clearSelectedSale = () => {
    setSelectedSale(null);
    setOrigSaleId("");
    setSaleSearch("");
    setSaleLookupHits([]);
    setTiktokCancelMeta(null);
    setGoodsReturned(true);
    setItems([]);
  };

  // Prefill return form when navigated from TikTok cancelled order card.
  useEffect(() => {
    if (kind !== 'return') return;
    const runPrefill = async (rawId) => {
      const n = Number(rawId);
      if (!Number.isFinite(n) || n <= 0) return;
      sessionStorage.removeItem(TIKTOK_CANCEL_RETURN_PREFILL_KEY);
      const { data: sale } = await sb.from('sale_orders')
        .select('id, sale_date, channel, grand_total, status, void_reason')
        .eq('id', n)
        .maybeSingle();
      if (sale) selectSaleFromSearch(sale);
    };
    const stored = sessionStorage.getItem(TIKTOK_CANCEL_RETURN_PREFILL_KEY);
    if (stored) runPrefill(stored);
    const onEvent = (e) => runPrefill(e.detail?.saleOrderId);
    window.addEventListener(TIKTOK_CANCEL_RETURN_EVENT, onEvent);
    return () => window.removeEventListener(TIKTOK_CANCEL_RETURN_EVENT, onEvent);
  }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps -- selectSaleFromSearch is stable enough for one-shot prefill

  // Auto-release the bill lock once the cart is emptied (e.g. user removed
  // items one-by-one). Without this the form would stay "locked" to a bill
  // with no items, which is a confusing dead-end.
  useEffect(() => {
    if (kind !== 'return') return;
    if (items.length === 0 && selectedSale) {
      setSelectedSale(null);
      setOrigSaleId("");
    }
  }, [items.length, selectedSale, kind]);

  useEffect(()=>{
    if (!search.trim()) { setResults([]); return; }
    let cancel=false;
    const t = setTimeout(async ()=>{
      const q = search.trim();
      const { data: barcodeHit } = await sb.from('products').select('*').eq('barcode', q).limit(1);
      if (barcodeHit?.length) {
        if (!cancel) { addItem(barcodeHit[0]); setSearch(''); }
        return;
      }
      const { data } = await applyNameSearch(sb.from('products').select('*'), q).limit(nameSearchFetchLimit(15));
      const rows = rankByName(data, q, 15);
      if (!cancel) setResults(rows);
    }, 200);
    return ()=>{ cancel=true; clearTimeout(t); };
  }, [search]);

  const computeAutoPrice = (p, pctEnabled, pct) => {
    if (kind === 'return') return Number(p.retail_price) || 0;
    if (pctEnabled && (kind === 'receive' || kind === 'claim')) {
      return Math.round(((Number(p.retail_price) || 0) * (100 - (Number(pct) || 0))) / 100);
    }
    // Default for receive/claim: show retail price (ราคาป้าย) as starting point
    return Number(p.retail_price) || 0;
  };

  const buildReceiveLine = (p, tiktokPatch = {}) => ({
    _uid: (crypto.randomUUID?.() || `r${Math.random().toString(36).slice(2)}${Date.now()}`),
    product_id: p.id, product_name: p.name,
    barcode: p.barcode || null,
    retail_price: Number(p.retail_price) || 0,
    cost_price: Number(p.cost_price) || 0,
    quantity: 1, unit: 'เรือน',
    unit_price: computeAutoPrice(p, costPctEnabled, costPct),
    manualPrice: false,
    discount1_value: 0, discount1_type: null,
    discount2_value: 0, discount2_type: null,
    tiktok_skip: false,
    tiktok_sku: null,
    tiktok_mapping: null,
    ...tiktokPatch,
  });

  const pushReceiveItem = (p, tiktokPatch = {}) => {
    setItems(it => [...it, buildReceiveLine(p, tiktokPatch)]);
  };

  const closeTiktokFlow = () => {
    setTiktokPromptOpen(false);
    setTiktokMatchOpen(false);
    setPendingTiktokProduct(null);
    setTiktokMatchLineIndex(null);
  };

  const onTiktokPromptMatch = () => {
    setTiktokPromptOpen(false);
    setTiktokMatchOpen(true);
  };

  const onTiktokPromptSkip = () => {
    const p = pendingTiktokProduct;
    if (p) pushReceiveItem(p, { tiktok_skip: true, tiktok_manual: true });
    closeTiktokFlow();
  };

  const onTiktokMatchConfirm = (patch) => {
    if (tiktokMatchLineIndex != null) {
      const line = items[tiktokMatchLineIndex];
      upd(tiktokMatchLineIndex, { ...patch, tiktok_manual: true });
      if (line?.product_id) {
        persistTiktokMatchMapping(line.product_id, patch, {
          onPersisted: (id) => refreshTiktokMappings([id]),
        }).catch((e) => console.warn('[TikTok match] persist mapping failed:', e));
      }
      closeTiktokFlow();
      return;
    }
    const p = pendingTiktokProduct;
    if (p) {
      pushReceiveItem(p, patch);
      persistTiktokMatchMapping(p.id, patch, {
        onPersisted: (id) => refreshTiktokMappings([id]),
      }).catch((e) => console.warn('[TikTok match] persist mapping failed:', e));
    }
    closeTiktokFlow();
  };

  const openTiktokRematch = (i) => {
    const l = items[i];
    if (!l) return;
    setPendingTiktokProduct({
      id: l.product_id,
      name: l.product_name,
      barcode: l.barcode,
    });
    setTiktokMatchLineIndex(i);
    setTiktokMatchOpen(true);
  };

  const tiktokMatchQty = tiktokMatchLineIndex != null
    ? (items[tiktokMatchLineIndex]?.quantity ?? 1)
    : 1;
  const tiktokMatchInitialLine = tiktokMatchLineIndex != null ? items[tiktokMatchLineIndex] : null;
  const tiktokMatchPreviewStock = pendingTiktokProduct?.id != null && stocksByProductId[pendingTiktokProduct.id] != null
    ? (Number(stocksByProductId[pendingTiktokProduct.id].current_stock) || 0) + tiktokMatchQty
    : null;

  const openTiktokPromptForProduct = (p) => {
    setPendingTiktokProduct(p);
    setTiktokMatchLineIndex(null);
    setTiktokPromptOpen(true);
  };

  const tryReceiveWithExistingMapping = async (p) => {
    let m = effectiveMappingsByProductId[p.id];
    if (!m) {
      try {
        const rows = await fetchTikTokMappings([p.id]);
        m = rows.find(r => r.product_id === p.id);
        if (m) refreshTiktokMappings([p.id]).catch(() => {});
      } catch {
        // fall through to manual match prompt
      }
    }
    if (m) {
      pushReceiveItem(p, { tiktok_mapping: m });
      return true;
    }
    return false;
  };

  // If mapping loads after the prompt opens (race with catalog hook), auto-add.
  useEffect(() => {
    if (!tiktokMirrorOn || !tiktokPromptOpen || !pendingTiktokProduct) return;
    const m = effectiveMappingsByProductId[pendingTiktokProduct.id];
    if (!m) return;
    pushReceiveItem(pendingTiktokProduct, { tiktok_mapping: m });
    closeTiktokFlow();
  }, [tiktokMirrorOn, tiktokPromptOpen, pendingTiktokProduct, effectiveMappingsByProductId]);

  // addItem — entry point for every "add this product to the cart" action
  // (search-result tap, barcode hit, camera scan). The return form layers
  // on bill-gating logic; receive/claim just push the line straight in.
  const addItem = async (p) => {
    if (kind === 'return') {
      // No bill locked yet → open the picker for THIS product. The item
      // gets added only after the user confirms a bill (selectSaleFromPopup).
      // If the picker is already open (e.g. user mashes a barcode scanner),
      // we silently ignore the new add to avoid clobbering pendingProduct.
      if (!selectedSale) {
        if (billPickerOpen) return;
        setPendingProduct(p);
        setBillPickerOpen(true);
        return;
      }
      // Bill locked → product must exist in that bill, otherwise reject.
      // Dedupe too: if it's already in the cart, treat as a no-op so the
      // user doesn't accidentally double-up by tapping a search result twice.
      const saleLine = (selectedSale.items || []).find(l => l.product_id === p.id);
      if (!saleLine) {
        toast.push(`สินค้านี้ไม่อยู่ในบิล #${selectedSale.id}`, 'error');
        return;
      }
      if (items.some(it => it.product_id === p.id)) {
        toast.push("สินค้านี้อยู่ในรายการคืนอยู่แล้ว", 'error');
        return;
      }
      setItems(it => [...it, lineFromSaleItem(saleLine, 1)]);
      return;
    }
    if (kind === 'receive' && tiktokMirrorOn) {
      if (await tryReceiveWithExistingMapping(p)) return;
      openTiktokPromptForProduct(p);
      return;
    }
    pushReceiveItem(p);
    // Keep search & results visible so the user can pick another color/variant of the same model
    // without retyping. They can clear via the × button or pick a different search.
  };

  // Imperative API — used by ReceiveView when the user creates a brand-new
  // product via AddProductModal. We push the new product straight into the
  // receive list with qty=0 (forces the user to type the actual qty) and use
  // the cost they just entered as the receive line's unit_price (manualPrice
  // = true so the costPct auto-recompute effect doesn't override it).
  React.useImperativeHandle(ref, () => ({
    addItemFromCreated(p) {
      if (!p || !p.id) return;
      setItems(it => {
        // Dedupe — extremely unlikely on a freshly-created product, but harmless.
        if (it.some(l => l.product_id === p.id)) return it;
        return [...it, {
          _uid: (crypto.randomUUID?.() || `r${Math.random().toString(36).slice(2)}${Date.now()}`),
          product_id: p.id, product_name: p.name,
          barcode: p.barcode || null,
          retail_price: Number(p.retail_price) || 0,
          cost_price: Number(p.cost_price) || 0,
          quantity: 0, unit: 'เรือน',
          unit_price: Number(p.cost_price) || 0,
          manualPrice: true,
          discount1_value: 0, discount1_type: null,
          discount2_value: 0, discount2_type: null,
          tiktok_skip: false,
          tiktok_sku: null,
          tiktok_mapping: null,
        }];
      });
    },
    /**
     * Push a batch of items parsed by the CMG AI bill scanner.
     * Auto-fills supplier=CMG, invoice_no, and hasVat=true (CMG always
     * issues VAT invoices). Each line uses the unit_cost from the bill
     * as unit_price + manualPrice=true so the costPct auto-recompute
     * doesn't clobber it.
     */
    addItemsFromAi({ supplier_invoice_no, items: aiItems }) {
      if (!Array.isArray(aiItems) || aiItems.length === 0) return;
      setSupplierName('CMG');
      if (supplier_invoice_no) setSupplierInvoiceNo(supplier_invoice_no);
      setHasVat(true);
      setCreatedVia('ai_cmg');
      setItems((it) => {
        const existingIds = new Set(it.map((l) => l.product_id));
        const fresh = aiItems
          .filter((x) => x.product && !existingIds.has(x.product.id))
          .map((x) => ({
            _uid: (crypto.randomUUID?.() || `r${Math.random().toString(36).slice(2)}${Date.now()}`),
            product_id:   x.product.id,
            product_name: x.product.name,
            barcode:      x.product.barcode || null,
            retail_price: Number(x.product.retail_price) || 0,
            cost_price:   Number(x.product.cost_price)   || 0,
            quantity:     Math.max(1, Number(x.quantity) || 1),
            unit: 'เรือน',
            unit_price:   Number(x.unit_cost) || 0,
            manualPrice:  true,
            discount1_value: 0, discount1_type: null,
            discount2_value: 0, discount2_type: null,
            tiktok_skip: false,
            tiktok_sku: null,
            tiktok_mapping: null,
          }));
        return [...it, ...fresh];
      });
    },
  }), []);
  // Camera scanner — lookup by barcode and add to items on hit.
  // Returns true on confirmed success / false otherwise (mirrors POSView).
  // Stale-frame re-fires are handled by `BarcodeScannerModal.lockedRef`.
  const handleCameraScan = async (code) => {
    try {
      const { data } = await sb.from('products').select('*').eq('barcode', code).limit(1);
      if (data && data.length) {
        addItem(data[0]);
        setScannerOpen(false);
        return true;
      }
      playScanError(); vibrateError();
      toast.push(`ไม่พบสินค้าบาร์โค้ด ${code}`, 'error');
      return false;
    } catch {
      playScanError(); vibrateError();
      toast.push('สแกนไม่สำเร็จ', 'error');
      return false;
    }
  };
  const upd = (i, patch) => setItems(it => it.map((x,j)=>j===i?{...x,...patch}:x));
  const updPrice = (i, val) => setItems(it => it.map((x,j)=>j===i?{...x, unit_price: Number(val)||0, manualPrice: true}:x));
  const rm = (i) => setItems(it => it.filter((_,j)=>j!==i));

  // Recompute non-manual items when cost% toggle / value changes
  useEffect(()=>{
    if (kind === 'return') return;
    setItems(it => it.map(l => {
      if (l.manualPrice) return l;
      const auto = costPctEnabled
        ? Math.round((Number(l.retail_price)||0) * (100 - (Number(costPct)||0)) / 100)
        : (Number(l.retail_price)||0);
      return { ...l, unit_price: auto };
    }));
  }, [costPctEnabled, costPct, kind]);

  // Price model (Phase 5): the per-line `unit_price` in state is always
  // treated as the **Net** price (ex-VAT) for receive/claim forms. VAT is
  // automatically added at submit time so the user can never forget to
  // include it (root-causes the recurring "ลืม +VAT 7%" bug). Return form
  // keeps `unit_price` verbatim because returns reuse the original sale's
  // VAT-inclusive prices.
  //
  // The mental model is:
  //   - UI input          = Net per piece
  //   - DB unit_price     = Gross per piece  (= Net × 1.07 if hasVat)
  //   - DB total_value    = Gross total      (= sum of line gross totals)
  //   - DB vat_amount     = Gross − Net
  const totalNet = useMemo(()=> items.reduce((s,l)=> s + applyDiscounts(l.unit_price, l.quantity, l.discount1_value, l.discount1_type, l.discount2_value, l.discount2_type), 0), [items]);
  const vatApplies = (kind === 'receive' || kind === 'claim') && hasVat;
  const totalGross = useMemo(()=> vatApplies ? roundMoney(totalNet * 1.07) : roundMoney(totalNet), [totalNet, vatApplies]);
  const vatAmount  = useMemo(()=> roundMoney(totalGross - totalNet), [totalGross, totalNet]);
  // Alias preserved for downstream consumers (history, totals badge, etc.) —
  // represents the final amount stored as total_value.
  const total = totalGross;

  // Required-field validation per kind (เลขบิล optional — auto-generate if empty,
  // EXCEPT for returns where a linked original sale is mandatory — see plan).
  const missing = useMemo(()=>{
    const m = { date: !date };
    if (kind === 'receive' || kind === 'claim') {
      m.supplier = !supplierName.trim();
    }
    if (kind === 'claim') {
      m.claimReason = !returnReason; // reuse returnReason state for claim_reason
    }
    if (kind === 'return') {
      // Bill is now required. The picker enforces selection in the UI, but
      // belt-and-braces: also reject at submit time so accidental keyboard
      // submits can't bypass it.
      m.origSale = !selectedSale || !origSaleId;
    }
    return m;
  }, [kind, date, supplierName, returnReason, selectedSale, origSaleId]);

  const autoInvoiceNo = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}_${p(d.getMonth()+1)}_${p(d.getDate())}_${p(d.getHours())}_${p(d.getMinutes())}_${p(d.getSeconds())}`;
  };
  const hasMissing = Object.values(missing).some(Boolean);
  const errCls = (key) => attemptedSubmit && missing[key] ? ' field-error-glow' : '';

  const requestSubmit = () => {
    if (!items.length) { toast.push("ไม่มีรายการ", 'error'); return; }
    if (hasMissing) {
      setAttemptedSubmit(true);
      toast.push("กรุณากรอกข้อมูลให้ครบ", 'error');
      return;
    }
    if (tiktokMirrorOn) {
      const bad = items.find(l => !isTikTokLineReady(l));
      if (bad) {
        setShowTiktokMatchError(true);
        toast.push(`กรุณาจับคู่ TikTok หรือเลือก "ไม่ sync" — ${bad.product_name}`, 'error');
        return;
      }
      setShowTiktokMatchError(false);
    }
    // Returns can't exceed what was originally sold on the locked bill —
    // a 5-piece sale can only generate up to a 5-piece return. We check
    // here (not in `missing`) so the error message can name the offender.
    if (kind === 'return' && selectedSale) {
      const saleQty = new Map((selectedSale.items || []).map(l => [l.product_id, Number(l.quantity) || 0]));
      const offender = items.find(l => (Number(l.quantity) || 0) > (saleQty.get(l.product_id) || 0));
      if (offender) {
        const max = saleQty.get(offender.product_id) || 0;
        toast.push(`"${offender.product_name}" คืนได้ไม่เกิน ${max} ชิ้น (ตามบิล #${selectedSale.id})`, 'error');
        return;
      }
    }
    if (kind === 'receive' || kind === 'claim') {
      const seen = new Set();
      let hasDupProduct = false;
      for (const l of items) {
        if (!l.product_id) continue;
        if (seen.has(l.product_id)) { hasDupProduct = true; break; }
        seen.add(l.product_id);
      }
      if (hasDupProduct) {
        toast.push('มีรุ่นซ้ำในบิล — ตรวจแถวซ้ำ (ระบบจะรวมจำนวนให้อัตโนมัติเมื่อบันทึก)', 'warning');
      }
    }
    setConfirmOpen(true);
  };

  const submit = async () => {
    if (submitLockRef.current) return; // hard guard against double-submit
    if (!items.length) { toast.push("ไม่มีรายการ", 'error'); return; }
    submitLockRef.current = true;
    setSubmitting(true);
    const effectiveGoodsReturned = (
      kind === 'return' && tiktokCancelMeta?.pos_stock_restored && goodsReturned
    ) ? false : goodsReturned;
    try {
      if (kind === 'receive') {
        const inv = supplierInvoiceNo.trim();
        if (inv) {
          const found = await findExistingCmgInvoices([inv]);
          const dup = found.get(inv);
          if (dup) {
            toast.push(`เลขบิล ${inv} ถูกใช้แล้ว (รับเข้า #${dup.id}) — ไม่สามารถบันทึกซ้ำได้`, 'error');
            return;
          }
        }
      }

      const totalR = roundMoney(total);
      // Date field name varies by kind; the RPC reads it from the header by the
      // expected key for that kind.
      const dateField = kind==='receive' ? 'receive_date' : kind==='claim' ? 'claim_date' : 'return_date';
      const headerPayload = { [dateField]: startOfDayBangkok(date), total_value: totalR, notes: notes.trim()||null };

      if (kind==='receive' || kind==='claim') {
        headerPayload.vat_rate = hasVat?VAT_RATE_DEFAULT:0;
        headerPayload.vat_amount = vatAmount; // use the exact React state-level memo
        headerPayload.supplier_name = supplierName.trim()||null;
        headerPayload.supplier_invoice_no = supplierInvoiceNo.trim() || autoInvoiceNo();
        if (kind==='receive') headerPayload.supplier_tax_id = supplierTaxId.trim() || null;
        if (kind==='receive' && selectedSupplier?.id) headerPayload.supplier_id = selectedSupplier.id;
        if (kind==='receive') headerPayload.created_via = createdVia;
        if (kind==='claim') headerPayload.claim_reason = returnReason||null; // reuse the reason state
      } else {
        // return — from customer
        headerPayload.channel = channel;
        headerPayload.return_reason = returnReason||null;
        const sid = parseInt(origSaleId,10);
        headerPayload.original_sale_order_id = Number.isFinite(sid) && sid>0 ? sid : null;
        headerPayload.goods_returned = effectiveGoodsReturned;
      }

      // Convert prices from Net (state) to Gross (DB storage)
      let itemsPayload = items.map(l => {
        const lineVatApplies = (kind === 'receive' || kind === 'claim') && hasVat;
        const grossUnitPrice = lineVatApplies ? roundMoney(Number(l.unit_price) * 1.07) : roundMoney(l.unit_price);
        return {
          product_id: l.product_id, product_name: l.product_name,
          quantity: l.quantity, unit: l.unit, unit_price: grossUnitPrice,
          discount1_value: roundMoney(l.discount1_value||0), discount1_type: l.discount1_type,
          discount2_value: roundMoney(l.discount2_value||0), discount2_type: l.discount2_type,
        };
      });
      if (kind === 'receive' || kind === 'claim') {
        itemsPayload = mergeRpcLineItems(itemsPayload);
      }

      // Atomic: header + items + adjust_stock in one Postgres transaction.
      // See supabase-migrations/002_create_stock_movement_with_items.sql.
      const { data: head, error: e1 } = await sb.rpc('create_stock_movement_with_items', {
        p_kind: kind,
        p_header: headerPayload,
        p_items: itemsPayload,
      });
      if (e1) throw e1;

      const verb = kind==='receive' ? 'การรับ' : kind==='claim' ? 'ส่งเคลม' : 'การคืน';
      toast.push(`บันทึก${verb} #${head.id} สำเร็จ`, 'success');

      if (kind === 'receive' && tiktokMirrorOn && items.length) {
        try {
          const productIds = [...new Set(items.map(l => l.product_id).filter(Boolean))];
          const stocks = await fetchPosStocks(productIds);
          const mirrorPayload = items.map(l => buildSyncLine({
            receiveOrderId: head.id,
            productId: l.product_id,
            posStockAfter: stocks[l.product_id]?.current_stock ?? 0,
            mapping: l.tiktok_mapping,
            tiktokSku: l.tiktok_sku,
            skipped: l.tiktok_skip,
          }));
          const results = await mirrorStockToTikTok(mirrorPayload);
          const { msg, isError } = formatMirrorToast(results);
          toast.push(msg, isError ? 'error' : 'success');
        } catch (e) {
          toast.push('Mirror TikTok ไม่สำเร็จ: ' + mapError(e), 'error');
        }
      }

      if (kind === 'return' && effectiveGoodsReturned && items.length) {
        runReturnMirrorWithFeedback({
          toast,
          returnOrderId: head.id,
          productIds: [...new Set(items.map(l => l.product_id).filter(Boolean))],
        }).catch((e) => logMirrorBackgroundError('return-mirror', e));
      }

      setItems([]); setNotes(""); setSupplierName(""); setSupplierInvoiceNo(""); setSupplierTaxId(""); setSelectedSupplier(null); setOrigSaleId(""); setReturnReason("");
      setShowTiktokMatchError(false);
      setSelectedSale(null); setSaleSearch(""); setSaleLookupHits([]); setGoodsReturned(true);
      setTiktokCancelMeta(null);
      setCreatedVia('manual');
      // Cost % toggle: 'once' resets after save, 'persist' stays on until leaving page
      if (costPctMode !== 'persist') { setCostPctEnabled(false); setCostPct(58); setCostPctMode('once'); }
      setAttemptedSubmit(false); setConfirmOpen(false);
    } catch (e) {
      toast.push("บันทึกไม่ได้: " + mapError(e), 'error');
    } finally { setSubmitting(false); submitLockRef.current = false; }
  };

  const supplierLabel = kind==='receive' ? 'ผู้ขาย / Supplier' : 'บริษัทที่ส่งคืน';
  const invoiceLabel  = kind==='receive' ? 'เลขบิล' : 'เลขเอกสารส่งคืน / Tracking';
  const verbLabel     = kind==='receive' ? 'การรับ' : kind==='claim' ? 'ส่งเคลม' : 'การคืน';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 lg:items-start">
      {/* LEFT: Search only */}
      <div className="lg:col-span-7 space-y-4 lg:space-y-0 lg:flex lg:flex-col lg:gap-4">
        <div className="card-canvas overflow-hidden lg:flex lg:flex-col">
          <div className="p-3 lg:p-4 border-b hairline">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-muted z-10"><Icon name="search" size={20} strokeWidth={2.25}/></span>
                <input
                  ref={productSearchRef}
                  className="input !pl-12 !py-3 !text-base"
                  placeholder={
                    kind==='receive' ? "ค้นหาสินค้าที่จะรับเข้า (ชื่อรุ่น / บาร์โค้ด)" :
                    kind==='claim'   ? "ค้นหาสินค้าที่จะส่งเคลม/คืนบริษัท (ชื่อรุ่น / บาร์โค้ด)" :
                                       "ค้นหาสินค้าที่ลูกค้าคืน (ชื่อรุ่น / บาร์โค้ด)"
                  }
                  value={search}
                  onChange={e=>setSearch(e.target.value)}
                  autoFocus={!isMobileViewport()}
                />
                {search && (
                  <button className="absolute right-3 top-1/2 -translate-y-1/2 btn-ghost !p-2 !min-h-0" onClick={()=>{setSearch("");setResults([]);}} aria-label="ล้างคำค้น">
                    <Icon name="x" size={18}/>
                  </button>
                )}
              </div>
              {/* Mobile-only slot for the parent view's "ดูประวัติ" etc.
                  Lets us dock the action button on the same row as the
                  search input on phones, instead of leaving it stranded
                  on its own row above the card. Desktop already has the
                  button in the page header so we hide this slot there. */}
              {headerAction && <div className="lg:hidden flex-shrink-0">{headerAction}</div>}
              {/* Cross-platform slot — currently used by the receive view
                  to dock the "AI อ่านบิล" mesh-gradient button right of
                  the search input on both mobile and desktop. */}
              {searchRowAction && <div className="flex-shrink-0">{searchRowAction}</div>}
              <button type="button" className="scan-inline-btn" onClick={()=>setScannerOpen(true)} aria-label="สแกนด้วยกล้อง">
                <Icon name="camera" size={20}/>
              </button>
            </div>
            {results.length>0 && (
              <div className="text-xs text-muted-soft mt-2">เลือกได้หลายรายการ — รายการค้นหาจะอยู่จนกว่าจะกด ×</div>
            )}
          </div>
          {!search && <div className="p-6 text-muted text-sm">พิมพ์เพื่อค้นหา แล้วแตะเพื่อเพิ่มรายการ — สามารถเลือกหลายรุ่น/หลายสีติดต่อกันได้โดยไม่ต้องค้นหาใหม่</div>}
          {search && !results.length && (
            <div className="p-6 space-y-2">
              <div className="text-muted text-sm">ไม่พบสินค้า "{search}"</div>
              {kind === 'receive' && (
                <div className="text-xs text-muted-soft leading-relaxed">
                  ยังไม่มีรุ่นนี้ในระบบ? กดปุ่ม <span className="font-medium text-ink">เพิ่มรุ่นสินค้า</span> ด้านบนเพื่อเพิ่มสินค้าใหม่ แล้วระบบจะเพิ่มเข้ารายการรับเข้าให้อัตโนมัติ
                </div>
              )}
            </div>
          )}
          <div className="max-h-[50vh] lg:max-h-[calc(100vh-380px)] overflow-y-auto">
            {results.map(p => (
              <div key={p.id} className="px-4 py-3 border-b hairline last:border-0 hover:bg-surface-strong/40 cursor-pointer flex items-center gap-3 transition-colors" onClick={()=>addItem(p)}>
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-sm flex items-center gap-1.5 min-w-0">
                    <span className="truncate">{p.name}</span>
                    {tiktokMirrorOn && effectiveMappingsByProductId[p.id] && (
                      <TikTokLinkedBadge mapping={effectiveMappingsByProductId[p.id]} productId={p.id} />
                    )}
                  </div>
                  <div className="text-xs text-muted font-mono truncate">{p.barcode||'—'}</div>
                </div>
                <div className="text-right text-xs flex-shrink-0 tabular-nums">
                  <div className="text-muted">ทุน {fmtTHB(p.cost_price)}</div>
                  <div>ขาย {fmtTHB(p.retail_price)}</div>
                </div>
                <button className="btn-primary !py-2 !px-3 !min-h-[40px] flex-shrink-0" aria-label="เพิ่ม"><Icon name="plus" size={16}/></button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* RIGHT: Items list + Bill details + Submit */}
      <div className="lg:col-span-5 lg:sticky lg:top-4">
        <div className="card-cream overflow-hidden">
          <div className="p-4 lg:p-5 border-b hairline flex items-center justify-between gap-3">
            <div>
              <div className="font-display text-2xl">{kind==='receive'?'รายการรับเข้า':kind==='claim'?'รายการส่งเคลม/คืน':'รายการคืน'}</div>
              <div className="text-xs text-muted mt-0.5">{items.length} รายการ</div>
            </div>
          </div>

          {/* Cost % toggle (receive + claim) */}
          {(kind==='receive' || kind==='claim') && (
            <CostPercentToggle
              Icon={Icon} fmtTHB={fmtTHB}
              enabled={costPctEnabled} value={costPct} mode={costPctMode}
              onToggleOff={()=>{ setCostPctEnabled(false); setCostPctMode('once'); }}
              onOpenChooser={()=>setCostPctChooserOpen(true)}
              onChangeValue={(v)=>setCostPct(v)}
              sampleRetailPrice={items[0]?.retail_price}
            />
          )}

          {kind === 'receive' && tiktokConnected && (
            <label className="flex items-center gap-2.5 px-4 py-3 border-b hairline cursor-pointer select-none text-sm text-muted">
              <input
                type="checkbox"
                className="rounded border-hairline"
                checked={syncTikTokAfterReceive}
                onChange={e => setSyncTikTokAfterReceive(e.target.checked)}
              />
              <span>Mirror สต็อกไป TikTok Shop</span>
            </label>
          )}

          <MovementItemsPanel
            Icon={Icon} fmtTHB={fmtTHB} applyDiscounts={applyDiscounts} UNITS={UNITS}
            items={items} kind={kind}
            costPctEnabled={costPctEnabled} costPct={costPct}
            onUpdItem={upd} onUpdPrice={updPrice} onRemoveItem={rm}
            showItemsError={attemptedSubmit && !items.length}
            recentReceivesMap={recentReceivesMap}
            hasVat={hasVat}
            totalNet={totalNet}
            vatAmount={vatAmount}
            totalGross={totalGross}
            tiktokMirrorEnabled={tiktokMirrorOn}
            showTiktokMatchError={showTiktokMatchError}
            onTiktokRematch={openTiktokRematch}
          />

          {/* BILL DETAILS — moved from left panel */}
          <div className="p-4 lg:p-5 border-t hairline bg-surface-strong/30 space-y-3">
            <div className="text-xs uppercase tracking-wider text-muted">รายละเอียดบิล</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className={"rounded-xl" + errCls('date')}>
                <label className="text-xs uppercase tracking-wider text-muted">วันที่</label>
                <DatePicker mode="single" value={date} onChange={setDate} placeholder="เลือกวันที่" className="mt-1"/>
              </div>
              {kind==='return' && (
                <div>
                  <label className="text-xs uppercase tracking-wider text-muted">ช่องทางที่ลูกค้าคืน</label>
                  <select className="input mt-1 !h-10 !py-1.5" value={channel} onChange={e=>setChannel(e.target.value)}>
                    {CHANNELS.map(c=><option key={c.v} value={c.v}>{c.label}</option>)}
                  </select>
                </div>
              )}
            </div>

            {(kind==='receive' || kind==='claim') && (
              <SupplierForm
                Icon={Icon} kind={kind}
                SUPPLIERS={SUPPLIERS} CLAIM_REASONS={CLAIM_REASONS}
                supplierName={supplierName} setSupplierName={setSupplierName}
                supplierInvoiceNo={supplierInvoiceNo} setSupplierInvoiceNo={setSupplierInvoiceNo}
                supplierTaxId={supplierTaxId} setSupplierTaxId={setSupplierTaxId}
                hasVat={hasVat} setHasVat={setHasVat}
                returnReason={returnReason} setReturnReason={setReturnReason}
                errCls={errCls}
                selectedSupplier={selectedSupplier}
                onOpenPicker={()=>setSupplierPickerOpen(true)}
                onClearSupplier={()=>{ setSelectedSupplier(null); setSupplierName(""); setSupplierTaxId(""); }}
              />
            )}

            {kind==='receive' && (
              <SupplierPickerModal
                open={supplierPickerOpen}
                onClose={()=>setSupplierPickerOpen(false)}
                onSelect={(sup)=>{
                  setSelectedSupplier(sup);
                  setSupplierName(sup.business_name || "");
                  setSupplierTaxId(sup.tax_id || "");
                  setSupplierPickerOpen(false);
                }}
              />
            )}

            {kind==='return' && (
              <SalePickerForReturn
                Icon={Icon} fmtTHB={fmtTHB} fmtThaiDateShort={fmtThaiDateShort}
                CHANNEL_LABELS={CHANNEL_LABELS}
                selectedSale={selectedSale}
                saleSearch={saleSearch} setSaleSearch={setSaleSearch}
                saleResults={saleResults} saleSearching={saleSearching}
                onSelectSale={selectSaleFromSearch}
                onClearSale={clearSelectedSale}
                showError={attemptedSubmit && !selectedSale}
                tiktokCancelMeta={tiktokCancelMeta}
              />
            )}

            {kind==='return' && tiktokCancelMeta?.pos_stock_restored && (
              <div className="p-3 rounded-xl border border-warning/30 bg-warning/10 text-xs text-[#8a6500] leading-relaxed">
                บิลนี้ถูก void แล้วและระบบ<strong>คืนสต็อก POS แล้ว</strong> (sale_void) —
                ค่าเริ่มต้นคือเอกสาร/audit โดยไม่บวกสต็อกซ้ำ
              </div>
            )}

            {/* Refund-only toggle (return form only). When checked, the save
                still records the financial reversal but the RPC skips
                stock += qty for every line — used when the platform
                refunded but the physical product never came back. */}
            {kind==='return' && (
              <label className={"flex items-start gap-3 cursor-pointer select-none p-3 rounded-xl border transition-colors " +
                (!goodsReturned ? "border-[#8a6500]/40 bg-warning/10" : "border-hairline hover:border-primary/30")}>
                <span className={"relative flex items-center justify-center w-5 h-5 rounded border flex-shrink-0 mt-0.5 transition-colors " +
                  (!goodsReturned ? "border-[#8a6500]" : "bg-surface-strong border-hairline")}
                  style={!goodsReturned ? { background: 'rgb(var(--c-warning))' } : undefined}>
                  <input type="checkbox" className="sr-only"
                    checked={!goodsReturned}
                    onChange={e => setGoodsReturned(!e.target.checked)} />
                  {!goodsReturned && <Icon name="check" size={13} className="text-white"/>}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={"text-sm font-medium " + (!goodsReturned ? "text-[#8a6500]" : "")}>
                    ไม่ได้รับสินค้าคืน (เงินคืนอย่างเดียว)
                  </div>
                  <div className="text-xs text-muted mt-0.5 leading-relaxed">
                    ใช้เคสสินค้าหาย / ลูกค้าไม่ส่งกลับ แต่ platform คืนเงินแล้ว —
                    ระบบจะบันทึกการคืนเงินโดย<strong>ไม่บวก stock กลับ</strong> และแยกแสดงเป็น "ของหาย" ในรายงานกำไรขาดทุน
                  </div>
                </div>
              </label>
            )}

            <div>
              <label className="text-xs uppercase tracking-wider text-muted">หมายเหตุ</label>
              <textarea className="input mt-1" rows="2" placeholder={
                kind==='receive' ? "เช่น เลขล็อต / ตำหนิ / ข้อตกลงพิเศษ" :
                kind==='claim'   ? "เช่น รายละเอียดความเสียหาย / ข้อตกลงเคลมกับ supplier" :
                                   "เช่น สภาพสินค้าที่คืนมา / เปลี่ยนเป็นรุ่นใหม่"
              } value={notes} onChange={e=>setNotes(e.target.value)} />
            </div>
          </div>

          <div className="p-4 lg:p-5 border-t hairline bg-surface-cream-strong">
            <div className="flex justify-between font-display text-2xl mb-3"><span>รวม</span><span>{fmtTHB(total)}</span></div>
            <button className="btn-primary w-full !py-3" disabled={submitting||!items.length} onClick={requestSubmit}>
              {submitting?'กำลังบันทึก...':<><Icon name="check" size={16}/>บันทึก{verbLabel}</>}
            </button>
          </div>
        </div>
      </div>

      {/* CONFIRM MODAL */}
      <Modal
        open={confirmOpen}
        onClose={()=>!submitting && setConfirmOpen(false)}
        title={`ยืนยัน${verbLabel}`}
        footer={<>
          <button className="btn-ghost" disabled={submitting} onClick={()=>setConfirmOpen(false)}>ยกเลิก</button>
          <button className="btn-primary" disabled={submitting} onClick={submit}>
            {submitting ? 'กำลังบันทึก...' : <><Icon name="check" size={16}/> ยืนยันบันทึก</>}
          </button>
        </>}
      >
        <div className="space-y-3 text-sm">
          <div className="flex justify-between"><span className="text-muted">จำนวนรายการ</span><span className="font-medium">{items.length} รายการ</span></div>
          <div className="flex justify-between"><span className="text-muted">วันที่</span><span className="font-medium">{date ? fmtThaiDateShort(date) : '—'}</span></div>
          {(kind==='receive' || kind==='claim') && (<>
            <div className="flex justify-between"><span className="text-muted">{supplierLabel}</span><span className="font-medium">{supplierName||'—'}</span></div>
            <div className="flex justify-between gap-3">
              <span className="text-muted flex-shrink-0">{invoiceLabel}</span>
              <span className="font-medium font-mono text-right break-all">
                {supplierInvoiceNo.trim()
                  ? supplierInvoiceNo
                  : <span className="text-muted-soft">— จะสร้างอัตโนมัติ —</span>}
              </span>
            </div>
            <div className="flex justify-between"><span className="text-muted">VAT</span><span className="font-medium">{hasVat?'รวม VAT 7%':'ไม่มี VAT'}</span></div>
          </>)}
          {kind==='return' && (
            <div className="flex justify-between"><span className="text-muted">ช่องทาง</span><span className="font-medium">{CHANNELS.find(c=>c.v===channel)?.label||'—'}</span></div>
          )}
          {kind==='return' && selectedSale && (
            <div className="flex justify-between"><span className="text-muted">บิลขายต้นฉบับ</span><span className="font-medium font-mono">#{selectedSale.id}</span></div>
          )}
          {kind==='return' && goodsReturned && (
            <div className="rounded-xl border hairline p-3 bg-surface-soft text-sm">
              <div className="text-muted leading-relaxed">
                TikTok: จะ sync สต็อกตาม POS หลังบันทึก (เฉพาะ SKU ที่จับคู่ TikTok แล้ว)
              </div>
            </div>
          )}
          {kind==='return' && !goodsReturned && (
            // Loud warning for the refund-only case — single-glance confirmation
            // that no stock will be added back. Yellow tone matches the form
            // toggle so user maps "I checked the box → I see this banner".
            <div className="rounded-xl border-2 border-[#8a6500]/40 p-3 bg-[rgba(255,233,170,0.4)] dark:bg-amber-900/25">
              <div className="text-sm font-semibold text-[#8a6500] flex items-center gap-1.5">
                <Icon name="alert" size={14}/> เงินคืนอย่างเดียว — ไม่บวก stock กลับ
              </div>
              <div className="text-xs text-[#8a6500]/85 mt-1 leading-relaxed">
                ใบนี้จะบันทึกการคืนเงินโดย<strong>ไม่นำสินค้ากลับเข้า inventory</strong>
                สำหรับเคส platform คืนเงินแต่สินค้าหาย/ไม่ได้รับคืน
                — ตรวจสอบให้แน่ใจก่อนยืนยัน
              </div>
            </div>
          )}

          {/* Price Summary Breakdown (Phase 5) */}
          {(kind === 'receive' || kind === 'claim') && hasVat ? (
            <div className="border-t hairline pt-3 space-y-1.5 text-xs text-muted-soft">
              <div className="flex justify-between">
                <span>รวมก่อน VAT (Net)</span>
                <span className="tabular-nums">{fmtTHB(totalNet)}</span>
              </div>
              <div className="flex justify-between">
                <span>VAT 7%</span>
                <span className="tabular-nums">{fmtTHB(vatAmount)}</span>
              </div>
              <div className="flex justify-between text-base font-display text-ink border-t hairline pt-2">
                <span>รวมทั้งสิ้น (Gross)</span>
                <span className="tabular-nums font-semibold">{fmtTHB(totalGross)}</span>
              </div>
            </div>
          ) : (
            <div className="border-t hairline pt-3 flex justify-between font-display text-2xl">
              <span>รวมทั้งสิ้น</span>
              <span className="tabular-nums font-semibold">{fmtTHB(total)}</span>
            </div>
          )}
        </div>
      </Modal>

      {/* COST % CHOOSER MODAL */}
      <Modal
        open={costPctChooserOpen}
        onClose={()=>setCostPctChooserOpen(false)}
        title="คำนวณทุนจากราคาป้าย"
      >
        <div className="space-y-3">
          <div className="text-sm text-muted">เลือกโหมดการใช้งาน — ปกติจะปิดเองหลังบันทึกบิลนี้</div>
          <button
            type="button"
            className="w-full text-left p-4 rounded-xl border border-hairline hover:border-primary hover:bg-surface-strong/60 transition-all hover-lift"
            onClick={()=>{ setCostPctEnabled(true); setCostPctMode('once'); setCostPctChooserOpen(false); }}
          >
            <div className="font-medium text-sm flex items-center gap-2">
              <Icon name="check" size={14} className="text-primary"/> เปิดเฉพาะรายการนี้
            </div>
            <div className="text-xs text-muted mt-1">เปิดอยู่จนกว่าจะกดบันทึก จากนั้นปิดอัตโนมัติ</div>
          </button>
          <button
            type="button"
            className="w-full text-left p-4 rounded-xl border border-hairline hover:border-primary hover:bg-surface-strong/60 transition-all hover-lift"
            onClick={()=>{ setCostPctEnabled(true); setCostPctMode('persist'); setCostPctChooserOpen(false); }}
          >
            <div className="font-medium text-sm flex items-center gap-2">
              <Icon name="check" size={14} className="text-primary"/> เปิดตลอด
            </div>
            <div className="text-xs text-muted mt-1">เปิดค้างไว้สำหรับทุกบิลถัดไป จนกว่าจะออกจากหน้านี้</div>
          </button>
        </div>
      </Modal>

      {/* Camera barcode scanner — continuous mode (matches POS UX). */}
      <BarcodeScannerModal
        open={scannerOpen}
        onClose={()=>setScannerOpen(false)}
        onScan={handleCameraScan}
        mode="continuous"
        title={kind==='receive' ? 'สแกนสินค้าที่รับเข้า' : kind==='claim' ? 'สแกนสินค้าที่ส่งคืน' : 'สแกนสินค้าที่ลูกค้าคืน'}
      />

      {/* Bill picker — return form only. Opens automatically when the user
          adds a product without a locked bill, lists every active sale that
          contained that product, and (on confirm) locks the bill + adds the
          product as a return line with the bill's actual sold price. */}
      {kind === 'return' && (
        <BillPickerPopup
          open={billPickerOpen}
          product={pendingProduct}
          onPick={selectSaleFromPopup}
          onClose={() => { setBillPickerOpen(false); setPendingProduct(null); }}
        />
      )}

      {kind === 'receive' && (
        <>
          <TikTokMatchPromptModal
            open={tiktokPromptOpen}
            product={pendingTiktokProduct}
            onMatch={onTiktokPromptMatch}
            onSkipSync={onTiktokPromptSkip}
            onClose={closeTiktokFlow}
          />
          <TikTokReceiveMatchCard
            open={tiktokMatchOpen}
            onClose={closeTiktokFlow}
            product={pendingTiktokProduct}
            lineIndex={tiktokMatchLineIndex}
            quantity={tiktokMatchQty}
            initialSkip={!!tiktokMatchInitialLine?.tiktok_skip}
            initialSku={tiktokMatchInitialLine?.tiktok_sku ?? null}
            initialMapping={tiktokMatchInitialLine?.tiktok_mapping ?? null}
            previewStockAfter={tiktokMatchPreviewStock}
            catalog={tiktokCatalog}
            catalogLoading={tiktokCatalogLoading}
            catalogError={tiktokCatalogError}
            onRetryCatalog={reloadTiktokCatalog}
            onSearchCatalog={searchTiktokCatalog}
            minPct={tiktokMinPct}
            onMinPctChange={setTiktokMinPct}
            onConfirm={onTiktokMatchConfirm}
            confirmLabel={tiktokMatchLineIndex != null ? 'ยืนยันการจับคู่' : 'ยืนยันเพิ่มเข้ารายการ'}
          />
        </>
      )}
    </div>
  );
});

/* =========================================================
   ANALYTICS PRIMITIVES — shared by Dashboard + P&L
   ----------------------------------------------------------
   Pure-presentational, no data fetching of their own. Each is
   built on inline SVG + CSS keyframes (see styles.legacy.css)
   so we add zero npm deps and render is cheap.
========================================================= */

/**
 * AnimatedNumber — tweens from previous value to next via rAF.
 * Respects `prefers-reduced-motion`: snaps instantly when set.
 *
 * `format` receives the live tween value and returns a string. Defaults
 * to identity. Common usage: `format={fmtTHB}` for money values.
 *
 * Skips the tween on first mount (renders the final value immediately)
 * so a freshly-loaded dashboard doesn't visibly count up from zero —
 * counter animation only fires on subsequent updates (range changes,
 * realtime invalidates), where the "delta" feels meaningful.
 */
function AnimatedNumber({ value, format = (n)=>String(n), duration = 700, className = '' }) {
  const [display, setDisplay] = useState(Number.isFinite(value) ? value : 0);
  const fromRef = useRef(Number.isFinite(value) ? value : 0);
  const rafRef = useRef(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    // First render: skip tween, snap to value.
    if (!mountedRef.current) {
      mountedRef.current = true;
      fromRef.current = target;
      setDisplay(target);
      return;
    }
    const reduce = typeof window !== 'undefined' && window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || duration <= 0) {
      fromRef.current = target;
      setDisplay(target);
      return;
    }
    const start = performance.now();
    const from = fromRef.current;
    const delta = target - from;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const v = from + delta * eased;
      setDisplay(v);
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
      else { fromRef.current = target; rafRef.current = null; }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [value, duration]);

  return <span className={"tabular-nums " + className}>{format(display)}</span>;
}

/**
 * DeltaBadge — "+12.3% ▲ vs ช่วงก่อน" pill. Color follows sign:
 *   positive → success-tinted, negative → error-tinted, zero → muted.
 *   `prev === 0` → render "ใหม่" (no division by zero).
 */
function DeltaBadge({ current, prev, label = 'vs ช่วงก่อน' }) {
  if (prev == null || !Number.isFinite(prev)) return null;
  if (prev === 0 && current === 0) return null;
  const isFirst = prev === 0 && current !== 0;
  const pct = isFirst ? null : ((current - prev) / Math.abs(prev)) * 100;
  const sign = current > prev ? 1 : current < prev ? -1 : 0;
  const cls = sign > 0
    ? 'bg-[#1f3d27]/12 text-[#1f3d27] border-[#1f3d27]/15'
    : sign < 0
      ? 'bg-error/12 text-error border-error/20'
      : 'bg-muted/10 text-muted border-hairline';
  const arrow = sign > 0 ? '▲' : sign < 0 ? '▼' : '·';
  return (
    <span className={"inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium border tabular-nums " + cls}>
      <span>{arrow}</span>
      <span>{isFirst ? 'ใหม่' : `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`}</span>
      <span className="opacity-60 hidden sm:inline">· {label}</span>
    </span>
  );
}

/**
 * Sparkline — mini line chart, animated draw-in via stroke-dashoffset.
 * Accepts an array of `{ label, value }` (label is optional, used in
 * tooltip title). Renders a smooth line + area fill underneath.
 *
 * Width/height are intrinsic; parent should size it via CSS. We animate
 * by setting `--len` to the path length so `.draw-line` knows how far
 * to offset the dasharray.
 */
// Pretty-prints a sparkline point's `label` for the hover tooltip.
// Labels are either "YYYY-MM-DD" (per-day buckets) or "YYYY-MM-DD HH:00"
// (intraday hourly buckets used for a single-day range).
function fmtSparkLabel(label) {
  if (!label) return '';
  const [datePart, timePart] = String(label).split(' ');
  if (timePart) {
    // Hourly bucket → show the hour range, e.g. "14:00–15:00 น."
    const h = parseInt(timePart, 10);
    const next = (h + 1) % 24;
    return `${String(h).padStart(2, '0')}:00–${String(next).padStart(2, '0')}:00 น.`;
  }
  // Daily bucket → Thai weekday + day + month (+ Buddhist year).
  const d = new Date(datePart + 'T00:00:00+07:00');
  if (isNaN(d)) return datePart;
  return d.toLocaleDateString('th-TH', {
    timeZone: 'Asia/Bangkok', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}

function Sparkline({ data = [], width = 480, height = 110, stroke = 'var(--primary, #cc785c)', fill = 'rgba(204, 120, 92, 0.18)' }) {
  const pathRef = useRef(null);
  const wrapRef = useRef(null);
  const [pathLen, setPathLen] = useState(600);
  const [hoverIdx, setHoverIdx] = useState(null);
  // Stable key from data identity so the path animation re-runs on data
  // change. We bump a remount-key when the data signature changes.
  const dataKey = data.map(d => d.value).join('|');
  useEffect(() => {
    if (pathRef.current) {
      try { setPathLen(Math.ceil(pathRef.current.getTotalLength())); } catch {}
    }
  }, [dataKey]);
  // Reset the hovered point whenever the underlying series changes (range switch).
  useEffect(() => { setHoverIdx(null); }, [dataKey]);
  if (!data.length) {
    return (
      <div className="w-full h-full flex items-center justify-center text-xs text-muted-soft">
        ไม่มีข้อมูลกราฟ
      </div>
    );
  }
  const max = Math.max(...data.map(d => d.value), 1);
  const min = Math.min(...data.map(d => d.value), 0);
  const range = Math.max(1, max - min);
  const padX = 4, padY = 8;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const pts = data.map((d, i) => {
    const x = padX + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
    const y = padY + innerH - ((d.value - min) / range) * innerH;
    return [x, y];
  });
  // Smooth via cardinal-ish quadratic between midpoints.
  const linePath = pts.reduce((acc, [x, y], i) => {
    if (i === 0) return `M ${x},${y}`;
    const [px, py] = pts[i - 1];
    const cx = (px + x) / 2;
    return acc + ` Q ${px},${py} ${cx},${(py + y) / 2} T ${x},${y}`;
  }, '');
  const areaPath = `${linePath} L ${pts[pts.length-1][0]},${height - padY} L ${pts[0][0]},${height - padY} Z`;

  // Map a pointer position to the nearest data point. viewBox maps linearly
  // to the rendered box (preserveAspectRatio=none), so x_vb/width === ratio
  // along the container — percentage positioning of the HTML overlay is exact.
  const handleMove = (e) => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHoverIdx(data.length === 1 ? 0 : Math.round(ratio * (data.length - 1)));
  };

  const active = hoverIdx != null && pts[hoverIdx];
  const hx = active ? (pts[hoverIdx][0] / width) * 100 : 0;
  const hy = active ? (pts[hoverIdx][1] / height) * 100 : 0;
  // Flip the tooltip horizontally near the edges and vertically when the
  // point sits high up, so the card's bounds never clip it.
  const tipX = hx < 18 ? '0' : hx > 82 ? '-100%' : '-50%';
  const tipY = hy < 42 ? 'calc(0% + 14px)' : 'calc(-100% - 14px)';

  return (
    <div
      ref={wrapRef}
      className="relative w-full h-full"
      onMouseMove={handleMove}
      onMouseLeave={() => setHoverIdx(null)}
      onTouchStart={(e) => handleMove(e.touches[0])}
      onTouchMove={(e) => handleMove(e.touches[0])}
      onTouchEnd={() => setHoverIdx(null)}
    >
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="w-full h-full" key={dataKey}>
        <defs>
          <linearGradient id="spark-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"  stopColor={fill} stopOpacity="0.55"/>
            <stop offset="100%" stopColor={fill} stopOpacity="0"/>
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#spark-area)" opacity="0.9"/>
        <path
          ref={pathRef}
          d={linePath}
          fill="none"
          stroke={stroke}
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="draw-line"
          style={{ '--len': pathLen }}
        />
        {/* Crosshair at the hovered point — 1px regardless of stretch. */}
        {active && (
          <line
            x1={pts[hoverIdx][0]} y1={padY - 4} x2={pts[hoverIdx][0]} y2={height - padY}
            stroke={stroke} strokeWidth="1" strokeDasharray="3 3" opacity="0.45"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {/* End-of-series marker (kept from the original). */}
        <circle cx={pts[pts.length-1][0]} cy={pts[pts.length-1][1]} r={3.5} fill={stroke}/>
      </svg>

      {/* Perfectly-round hover dot (HTML — immune to the non-uniform SVG stretch). */}
      {active && (
        <span
          className="pointer-events-none absolute z-10 w-2.5 h-2.5 rounded-full"
          style={{
            left: `${hx}%`, top: `${hy}%`, transform: 'translate(-50%, -50%)',
            background: stroke,
            boxShadow: '0 0 0 3px rgb(var(--c-surface-card) / 0.9), 0 0 0 4.5px rgb(var(--c-primary) / 0.35)',
          }}
        />
      )}

      {/* Styled glass tooltip. */}
      {active && (
        <div
          className="pointer-events-none absolute z-20"
          style={{
            left: `${hx}%`,
            top: `${hy}%`,
            transform: `translate(${tipX}, ${tipY})`,
          }}
        >
          <div className="lg-tile rounded-lg px-2.5 py-1.5 whitespace-nowrap shadow-mid">
            <div className="text-[10px] uppercase tracking-wide text-muted leading-tight">
              {fmtSparkLabel(data[hoverIdx].label)}
            </div>
            <div className="text-sm font-display tabular-nums text-ink leading-tight mt-0.5">
              ฿{fmtTHB(data[hoverIdx].value)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * DonutChart — channel breakdown. Renders an SVG donut with one arc
 * per `slice` (`{ key, value, color, label }`), animates draw-in.
 * Hovering a segment dims the rest (CSS-only).
 *
 * `centerLabel` / `centerValue` are rendered in the donut hole.
 * `onSliceClick(key)` fires when user taps a segment — used to filter.
 */
function DonutChart({ 
  slices = [], 
  size = 200, 
  thickness = 26, 
  centerLabel, 
  centerValue, 
  onSliceClick,
  hoveredChannel,
  setHoveredChannel
}) {
  const total = slices.reduce((s, sl) => s + Math.max(0, sl.value), 0);
  const r = (size - thickness) / 2;
  const cx = size / 2, cy = size / 2;

  const [internalHover, setInternalHover] = useState(null);
  const activeHover = hoveredChannel !== undefined ? hoveredChannel : internalHover;
  const setActiveHover = setHoveredChannel !== undefined ? setHoveredChannel : setInternalHover;

  const hoveredSlice = useMemo(() => slices.find(s => s.key === activeHover), [slices, activeHover]);
  const activeGlowColor = hoveredSlice ? hoveredSlice.color : 'rgba(255,255,255,0.7)';

  // Smooth cross-fading for center labels
  const [displayLabel, setDisplayLabel] = useState(centerLabel);
  const [displayValue, setDisplayValue] = useState(centerValue);
  const [displaySub, setDisplaySub] = useState("");
  const [switching, setSwitching] = useState(false);
  const prevHoverRef = useRef(activeHover);

  useEffect(() => {
    if (prevHoverRef.current !== activeHover) {
      setSwitching(true);
      const timer = setTimeout(() => {
        if (hoveredSlice) {
          setDisplayLabel(hoveredSlice.label);
          setDisplayValue(fmtMoney(hoveredSlice.value));
          setDisplaySub(`${((hoveredSlice.value / total) * 100).toFixed(1)}%`);
        } else {
          setDisplayLabel(centerLabel);
          setDisplayValue(centerValue);
          setDisplaySub("");
        }
        setSwitching(false);
      }, 120);
      prevHoverRef.current = activeHover;
      return () => clearTimeout(timer);
    }
  }, [activeHover, centerLabel, centerValue, hoveredSlice, total]);

  // Keep display values synced with live props when not hovering
  useEffect(() => {
    if (!activeHover) {
      setDisplayLabel(centerLabel);
      setDisplayValue(centerValue);
    }
  }, [centerLabel, centerValue, activeHover]);

  if (total <= 0 || !slices.length) {
    return (
      <div className="flex items-center justify-center" style={{ width: size, height: size }}>
        <div className="text-center">
          <div className="text-xs text-muted-soft">ยังไม่มีข้อมูล</div>
        </div>
      </div>
    );
  }

  const polar = (angleDeg) => {
    const angleRad = (angleDeg - 90) * Math.PI / 180;
    return {
      x: cx + r * Math.cos(angleRad),
      y: cy + r * Math.sin(angleRad),
    };
  };

  const arcPath = (startAngle, endAngle) => {
    const start = polar(startAngle);
    const end = polar(endAngle);
    const largeArc = endAngle - startAngle <= 180 ? 0 : 1;
    return `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`;
  };

  const GRAD_IDS = {
    tiktok: 'url(#grad-tiktok)',
    shopee: 'url(#grad-shopee)',
    lazada: 'url(#grad-lazada)',
    thaimart: 'url(#grad-thaimart)',
    facebook: 'url(#grad-facebook)',
    store: 'url(#grad-store)',
  };

  const gap = slices.length > 1 ? 3.5 : 0;
  let angleCursor = 0;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={"donut-chart" + (activeHover ? " has-hover" : "")} aria-label="สัดส่วนช่องทางขาย">
      <defs>
        <linearGradient id="grad-tiktok" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff9a76" />
          <stop offset="100%" stopColor="#dc7355" />
        </linearGradient>
        <linearGradient id="grad-shopee" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffd085" />
          <stop offset="100%" stopColor="#d9a24f" />
        </linearGradient>
        <linearGradient id="grad-lazada" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#b8afff" />
          <stop offset="100%" stopColor="#8d83cf" />
        </linearGradient>
        <linearGradient id="grad-thaimart" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f2a3b8" />
          <stop offset="100%" stopColor="#c96a86" />
        </linearGradient>
        <linearGradient id="grad-facebook" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a1cbf6" />
          <stop offset="100%" stopColor="#79a7cf" />
        </linearGradient>
        <linearGradient id="grad-store" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8ce7d5" />
          <stop offset="100%" stopColor="#55b7a5" />
        </linearGradient>
        
        <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={activeGlowColor} stopOpacity="0.14" />
          <stop offset="60%" stopColor={activeGlowColor} stopOpacity="0.03" />
          <stop offset="100%" stopColor="transparent" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Donut track background */}
      <circle cx={cx} cy={cy} r={r} fill="none" className="donut-track" strokeWidth={thickness}/>
      
      {/* Donut glass core */}
      <circle cx={cx} cy={cy} r={Math.max(1, r - thickness / 2 - 12)} className="donut-core" />
      
      {/* Liquid core ambient glow */}
      <circle cx={cx} cy={cy} r={Math.max(1, r - thickness / 2 - 2)} className="donut-core-pulse" fill="url(#coreGlow)" />

      {/* Slices rendering */}
      {slices.map((sl, i) => {
        const frac = Math.max(0, sl.value) / total;
        const sweep = frac * 360;
        const start = angleCursor + gap / 2;
        // Cap below a full 360° so a single 100%-slice doesn't collapse to a
        // zero-length arc (start point === end point → browser draws nothing).
        const end = angleCursor + Math.min(359.99, Math.max(gap, sweep - gap / 2));
        angleCursor += sweep;

        const pathD = arcPath(start, end);
        const strokeColor = GRAD_IDS[sl.key] || sl.color;
        const isActive = activeHover === sl.key;

        return (
          <g key={sl.key}>
            {/* Layer 1: Ambient Glow Base */}
            <path
              d={pathD}
              fill="none"
              stroke={sl.color}
              strokeWidth={thickness + 6}
              strokeLinecap="round"
              pathLength="100"
              className={"donut-segment-glow " + (isActive ? "active" : "")}
              style={{
                '--arc-delay': `${i * 90}ms`,
                filter: 'blur(3px)',
                pointerEvents: 'none'
              }}
            />
            {/* Layer 2: Main Liquid Body */}
            <path
              d={pathD}
              fill="none"
              stroke={strokeColor}
              strokeWidth={thickness}
              strokeLinecap="round"
              pathLength="100"
              className={"donut-segment " + (isActive ? "active" : "") + (onSliceClick ? " cursor-pointer" : "")}
              onClick={onSliceClick ? () => onSliceClick(sl.key) : undefined}
              onMouseEnter={() => setActiveHover(sl.key)}
              onMouseLeave={() => setActiveHover(null)}
              style={{
                '--arc-delay': `${i * 90}ms`,
              }}
            >
              <title>{sl.label}: {((frac)*100).toFixed(1)}%</title>
            </path>
            {/* Layer 3: Glass Specular Highlight Sheen */}
            <path
              d={pathD}
              fill="none"
              stroke="rgba(255, 255, 255, 0.38)"
              strokeWidth={Math.max(2, thickness * 0.12)}
              strokeLinecap="round"
              pathLength="100"
              className={"donut-segment-gloss " + (isActive ? "active" : "")}
              style={{
                '--arc-delay': `${i * 90}ms`,
                pointerEvents: 'none',
              }}
            />
          </g>
        );
      })}

      {(displayLabel || displayValue != null) && (
        <g className={"donut-center-group " + (switching ? "switching" : "")}>
          {displayLabel && (
            <text x={cx} y={displaySub ? cy - 12 : cy - 8} textAnchor="middle" className="donut-center-label" style={{ fontSize: 10 }}>
              {displayLabel}
            </text>
          )}
          {displayValue != null && (
            <text x={cx} y={displaySub ? cy + 10 : cy + 11} textAnchor="middle" className="donut-center-value font-display" style={{ fontSize: 20, letterSpacing: '-0.01em' }}>
              {displayValue}
            </text>
          )}
          {displaySub && (
            <text x={cx} y={cy + 25} textAnchor="middle" className="donut-center-label font-sans opacity-70" style={{ fontSize: 10, fontWeight: 700 }}>
              {displaySub}
            </text>
          )}
        </g>
      )}
    </svg>
  );
}

/**
 * RadialGauge — margin %, 0-100. Sweeps an arc through 270° (3/4 circle)
 * with the value's fill color depending on threshold:
 *   > 30%  → success green     |  10–30%  → amber     |  < 10%  → coral
 * Negative values clamp to 0 visually but show the real numeric label.
 */
function RadialGauge({ percent = 0, size = 180, thickness = 14, label = 'Margin' }) {
  const safe = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const sweep = 270; // degrees
  const r = (size - thickness) / 2;
  const cx = size / 2, cy = size / 2;
  const arcLen = (sweep / 360) * 2 * Math.PI * r;
  const fillLen = (safe / 100) * arcLen;
  const color = percent < 10 ? 'rgb(var(--c-error))'
              : percent < 30 ? 'rgb(var(--c-warning))'
              : 'rgb(var(--c-success))';
  // Start at 135deg (bottom-left), sweep clockwise to 405° (bottom-right).
  // Since SVG circle starts at 3 o'clock by default and we rotate -90 at root,
  // we orient the SVG so the gauge's gap is at bottom.
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(135deg)' }}>
      {/* Track */}
      <circle cx={cx} cy={cy} r={r} fill="none"
        stroke="rgb(var(--c-hairline) / 0.45)" strokeWidth={thickness}
        strokeDasharray={`${arcLen} ${2 * Math.PI * r}`}
        strokeLinecap="round"/>
      {/* Fill */}
      <circle cx={cx} cy={cy} r={r} fill="none"
        stroke={color} strokeWidth={thickness}
        strokeDasharray={`${fillLen} ${2 * Math.PI * r}`}
        strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 0.9s cubic-bezier(.2,.7,.2,1), stroke 0.4s' }}/>
      {/* Center label — counter-rotate */}
      <g transform={`rotate(-135 ${cx} ${cy})`}>
        <text x={cx} y={cy - 4} textAnchor="middle" style={{ fontSize: 11, fill: 'currentColor', opacity: 0.6 }}>
          {label}
        </text>
        <text x={cx} y={cy + 22} textAnchor="middle" className="font-display tabular-nums"
          style={{ fontSize: 30, fill: color, fontWeight: 600, letterSpacing: '-0.02em' }}>
          {percent.toFixed(1)}%
        </text>
      </g>
    </svg>
  );
}

/**
 * WaterfallChart — P&L breakdown shown as a waterfall:
 *   Revenue (full-height bar) → -Cost (descend) → -Expenses (descend)
 *   → Net Profit (final bar, sign-tinted).
 *
 * `bars` shape: [{ key, label, value, type: 'positive'|'negative'|'total' }]
 * — `total` bars start from 0; `positive`/`negative` chain from previous total.
 *
 * Bars animate via `.bar-grow` with staggered delay.
 */
function WaterfallChart({ bars = [], height = 240 }) {
  if (!bars.length) return null;
  // Compute running totals to derive bar positions
  let running = 0;
  const segs = bars.map((b) => {
    if (b.type === 'total') {
      const seg = { ...b, top: 0, val: b.value, running: b.value };
      running = b.value;
      return seg;
    }
    const next = running + b.value; // value already signed (negative for cost/exp)
    const top = b.value < 0 ? running : next; // for negative, bar sits between next..running
    const val = Math.abs(b.value);
    const seg = { ...b, top, val, running: next };
    running = next;
    return seg;
  });
  const maxAbs = Math.max(...segs.map(s => Math.max(Math.abs(s.running), s.val + s.top)), 1);
  // Map a y-value (in money units) to SVG coordinate (top-down).
  const padTop = 18, padBottom = 22;
  const innerH = height - padTop - padBottom;
  const yOf = (v) => padTop + innerH - (v / maxAbs) * innerH;
  const yZero = padTop + innerH;
  const barWidth = 56;
  const gap = 24;
  const totalWidth = segs.length * barWidth + (segs.length - 1) * gap;
  return (
    <svg viewBox={`0 0 ${totalWidth} ${height}`} preserveAspectRatio="xMidYMid meet" className="w-full h-full">
      {/* baseline */}
      <line x1="0" x2={totalWidth} y1={yZero} y2={yZero} stroke="rgb(var(--c-hairline) / 0.70)" strokeDasharray="3 4"/>
      {segs.map((s, i) => {
        const x = i * (barWidth + gap);
        const yTop = yOf(s.top + s.val);
        const yBot = yOf(s.top);
        const barH = Math.max(2, yBot - yTop);
        const fill = s.type === 'total'
          ? (s.value >= 0 ? 'rgb(var(--c-success))' : 'rgb(var(--c-error))')
          : s.type === 'negative' ? 'rgb(var(--c-primary))'
          : 'rgb(var(--c-accent-teal))';
        const labelY = yTop - 6;
        return (
          <g key={s.key} style={{ '--grow-delay': `${i * 120}ms` }}>
            <rect x={x} y={yTop} width={barWidth} height={barH} rx="4"
              fill={fill}
              className="bar-grow"
              opacity={s.type === 'total' ? 0.95 : 0.85}/>
            {/* connector line to next bar */}
            {i < segs.length - 1 && (
              <line
                x1={x + barWidth} x2={x + barWidth + gap}
                y1={yOf(s.running)} y2={yOf(s.running)}
                stroke="rgb(var(--c-hairline) / 0.76)" strokeDasharray="3 3"/>
            )}
            {/* value label above */}
            <text x={x + barWidth / 2} y={labelY} textAnchor="middle"
              style={{ fontSize: 11, fill: 'currentColor', fontWeight: 600 }}
              className="tabular-nums">
              {s.value >= 0 ? '' : '−'}{Math.abs(s.value).toLocaleString('th-TH', { maximumFractionDigits: 0 })}
            </text>
            {/* category label below */}
            <text x={x + barWidth / 2} y={height - 6} textAnchor="middle"
              style={{ fontSize: 10, fill: 'currentColor', opacity: 0.6 }}>
              {s.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * RangePresets — chips bar that sets `dateRange` to common windows.
 * Highlights the active preset by comparing computed from/to to current.
 */
function RangePresets({ dateRange, setDateRange, className = '' }) {
  const today = todayISO();
  const presets = useMemo(() => {
    const t = new Date();
    const iso = dateISOBangkok;
    const d7 = new Date(t); d7.setDate(d7.getDate() - 6);
    const monStart = iso(t).slice(0, 7) + '-01';
    const yrStart = iso(t).slice(0, 4) + '-01-01';
    return [
      { k: 'today', label: 'วันนี้', from: today, to: today },
      { k: '7d',    label: '7 วัน',  from: iso(d7), to: today },
      { k: 'month', label: 'เดือนนี้', from: monStart, to: today },
      { k: 'year',  label: 'ปีนี้',  from: yrStart, to: today },
    ];
  }, [today]);
  const active = presets.find(p => p.from === dateRange.from && p.to === dateRange.to);
  return (
    <div className={"inline-flex glass-soft rounded-xl p-1 shadow-sm " + className}>
      {presets.map(p => {
        const isActive = active?.k === p.k;
        return (
          <button key={p.k} type="button"
            onClick={() => setDateRange({ from: p.from, to: p.to })}
            className={
              "preset-chip px-3 py-1.5 rounded-lg text-xs font-medium transition-all " +
              (isActive
                ? "bg-surface-strong text-ink shadow-sm ring-1 ring-hairline"
                : "text-muted hover:text-ink hover:bg-surface-strong/40")
            }>
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

/* =========================================================
   DASHBOARD VIEW
========================================================= */
function DashboardView({ embedded = false, dateRange: dateRangeProp, onDateRangeChange } = {}) {
  const today = todayISO();
  // Controlled mode: when rendered inside <OverviewView/> the date picker
  // lives in the shared header next to the segment tabs, so the parent
  // owns this state. Standalone use keeps internal state.
  const [internalRange, setInternalRange] = useState({ from: today, to: today });
  const dateRange = dateRangeProp ?? internalRange;
  const setDateRange = onDateRangeChange ?? setInternalRange;
  const [stats, setStats] = useState(null);
  const [topProducts, setTopProducts] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [byChannel, setByChannel] = useState([]);
  const [hoveredChannel, setHoveredChannel] = useState(null);
  // Daily revenue points used by the hero Sparkline. One point per day in
  // the selected range; days with zero revenue still rendered so the line
  // shape reflects calendar pacing, not just non-zero days.
  const [dailySeries, setDailySeries] = useState([]);
  // Revenue total for the equivalent-length window immediately before the
  // current range. Drives the <DeltaBadge/> in the hero card.
  const [prevTotal, setPrevTotal] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Bumping this re-runs the loader — drives the realtime refresh below.
  const [reloadTick, setReloadTick] = useState(0);
  const loadedRangeRef = useRef(null);
  const loadGenRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const rangeKey = `${dateRange.from}_${dateRange.to}`;
    const isFirstForRange = loadedRangeRef.current !== rangeKey;
    const gen = ++loadGenRef.current;

    (async () => {
      if (isFirstForRange) {
        setLoading(true);
        setStats(null);
      } else {
        setRefreshing(true);
      }

      const { from, to } = dateRange;

      try {
        // Previous window of identical length — for delta comparison. e.g.
        // today vs yesterday; this week vs last week; this month vs prior 30d.
        const fromD = new Date(from + 'T00:00:00');
        const toD   = new Date(to   + 'T00:00:00');
        const dayMs = 86400000;
        const lengthDays = Math.max(1, Math.round((toD - fromD) / dayMs) + 1);
        const prevTo   = new Date(fromD.getTime() - dayMs);
        const prevFrom = new Date(prevTo.getTime() - (lengthDays - 1) * dayMs);
        const prevFromIso = dateISOBangkok(prevFrom);
        const prevToIso   = dateISOBangkok(prevTo);

        // Dashboard sale_orders is paginated — without fetchAll() the dashboard
        // silently under-reports any month with > 1000 active orders.
        const [rangeQ, prevQ, lowQ] = await Promise.all([
          fetchAll((fromIdx, toIdx) =>
            excludePendingTikTok(sb.from('sale_orders').select('id, grand_total, channel, net_received, sale_date'))
              .eq('status','active')
              .gte('sale_date', startOfDayBangkok(from))
              .lte('sale_date', endOfDayBangkok(to))
              .order('id', { ascending: false })
              .range(fromIdx, toIdx)
          ),
          fetchAll((fromIdx, toIdx) =>
            excludePendingTikTok(sb.from('sale_orders').select('grand_total, channel, net_received'))
              .eq('status','active')
              .gte('sale_date', startOfDayBangkok(prevFromIso))
              .lte('sale_date', endOfDayBangkok(prevToIso))
              .range(fromIdx, toIdx)
          ),
          sb.from('products').select('id,name,current_stock').lt('current_stock', 5).gt('current_stock', -1).order('current_stock', { ascending: true }).limit(8),
        ]);

        if (cancelled || gen !== loadGenRef.current) return;

        // For e-commerce sales the actual shop revenue is net_received (after platform fee).
        // Fallback to grand_total when net_received hasn't been entered yet.
        const revenueOf = (r) => (ECOMMERCE_CHANNELS.has(r.channel) && r.net_received != null)
          ? Number(r.net_received)
          : Number(r.grand_total) || 0;

        const rangeRows = rangeQ.data || [];
        const rangeTotal = rangeRows.reduce((s,r)=>s+revenueOf(r),0);
        const prevRows = prevQ.data || [];
        setPrevTotal(prevRows.reduce((s,r)=>s+revenueOf(r),0));

        if (lengthDays === 1) {
          const isToday = to === todayISO();
          const saleHours = rangeRows.map(r => hourBangkok(r.sale_date)).filter(h => h != null);
          const lastSaleHour = saleHours.length ? Math.max(...saleHours) : 0;
          const nowHour = isToday ? (hourBangkok(serverNowDate()) ?? 23) : 23;
          const maxHour = isToday ? Math.max(nowHour, lastSaleHour) : Math.max(lastSaleHour, 8);
          const hourMap = new Map();
          for (let h = 0; h <= maxHour; h++) hourMap.set(h, 0);
          rangeRows.forEach(r => {
            const h = hourBangkok(r.sale_date);
            if (h != null && hourMap.has(h)) hourMap.set(h, hourMap.get(h) + revenueOf(r));
          });
          setDailySeries(Array.from(hourMap.entries()).map(([h, value]) => ({
            label: `${from} ${String(h).padStart(2, '0')}:00`, value,
          })));
        } else {
          const dayMap = new Map();
          for (let i = 0; i < lengthDays; i++) {
            const d = new Date(fromD.getTime() + i * dayMs);
            dayMap.set(dateISOBangkok(d), 0);
          }
          rangeRows.forEach(r => {
            const key = bangkokDateKey(r.sale_date);
            if (dayMap.has(key)) dayMap.set(key, dayMap.get(key) + revenueOf(r));
          });
          setDailySeries(Array.from(dayMap.entries()).map(([day, value]) => ({ label: day, value })));
        }

        const chMap = {};
        rangeRows.forEach(r=>{ const k = r.channel||'store'; chMap[k]=(chMap[k]||0)+revenueOf(r); });
        setByChannel(Object.entries(chMap).map(([k,v])=>({ channel:k, total:v })));

        setStats({ rangeCount: rangeRows.length, rangeTotal });
        setLowStock(lowQ.data || []);

        const ids = rangeRows.map(x=>x.id);
        if (ids.length) {
          const { data: items } = await fetchAll((fromIdx, toIdx) =>
            sb.from('sale_order_items').select('product_name,quantity')
              .in('sale_order_id', ids).range(fromIdx, toIdx)
          );
          if (cancelled || gen !== loadGenRef.current) return;
          const map = {};
          (items||[]).forEach(it => { map[it.product_name] = (map[it.product_name]||0) + (Number(it.quantity)||0); });
          const top = Object.entries(map).map(([name,q])=>({name,q})).sort((a,b)=>b.q-a.q).slice(0,8);
          setTopProducts(top);
        } else setTopProducts([]);

        loadedRangeRef.current = rangeKey;
      } catch (e) {
        console.error('dashboard load failed', e);
      } finally {
        if (!cancelled && gen === loadGenRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();

    return () => { cancelled = true; };
  }, [dateRange.from, dateRange.to, reloadTick]);

  // Realtime: when another device records a sale or changes stock, refresh
  // the dashboard so the manager watching it from the back doesn't see
  // stale numbers. Products listens for low-stock badge updates.
  useRealtimeInvalidate(sb, ['sale_orders', 'sale_order_items'],
    () => setReloadTick(t => t + 1),
    { minIntervalMs: 2000 });

  const rangeLabel = dateRange.from === dateRange.to
    ? fmtThaiDateShort(dateRange.from)
    : fmtThaiRange(dateRange.from, dateRange.to);

  const channelRows = CHANNELS.map(c => {
    const total = byChannel.find(x=>x.channel===c.v)?.total || 0;
    const share = stats?.rangeTotal ? (total / stats.rangeTotal) * 100 : 0;
    return { ...c, total, share };
  });
  const channelSorted = channelRows.filter(c=>c.total>0).sort((a,b)=>b.total-a.total);

  // Channel palette — distinct enough for chart reading, still softened for
  // the Champagne/Obsidian luxe themes instead of raw platform primaries.
  const CH_COLORS = {
    store:    '#55b7a5',
    tiktok:   '#dc7355',
    shopee:   '#d9a24f',
    lazada:   '#8d83cf',
    thaimart: '#c96a86',
    facebook: '#79a7cf',
  };
  const donutSlices = channelSorted.map(c => ({
    key: c.v,
    value: c.total,
    color: CH_COLORS[c.v] || 'rgb(var(--c-muted))',
    label: c.label,
  }));

  const topMax = Math.max(...topProducts.map(p=>p.q), 1);
  const avgPerBill = stats?.rangeCount ? stats.rangeTotal / stats.rangeCount : 0;

  return (
    <div className="space-y-4 lg:space-y-6">

      {/* Custom page header with date picker. Suppressed when this view
          is rendered inside <OverviewView/> — the wrapper supplies a
          shared header with the segment tabs. */}
      {!embedded && (
        <header className="hidden lg:flex px-10 pt-8 pb-6 items-end justify-between border-b hairline">
          <div>
            <h1 className="font-display text-5xl leading-tight text-ink">แดชบอร์ด</h1>
          </div>
          <div className="flex items-center gap-3 pb-1">
            <DatePicker mode="range" value={dateRange} onChange={setDateRange} placeholder="เลือกช่วงวันที่" className="w-64"/>
            {loading && <span className="spinner text-muted"/>}
            {refreshing && !loading && <span className="spinner text-muted-soft" title="กำลังอัปเดต"/>}
          </div>
        </header>
      )}

      {/* Standalone-only mobile date picker. When embedded, OverviewView's
          mobile band already renders the picker next to the segment. */}
      {!embedded && (
        <div className="lg:hidden px-4 pt-4 flex items-center gap-3">
          <Icon name="calendar" size={18} className="text-muted flex-shrink-0"/>
          <DatePicker mode="range" value={dateRange} onChange={setDateRange} placeholder="เลือกช่วงวันที่" className="flex-1"/>
          {loading && <span className="spinner text-muted"/>}
        </div>
      )}

      {/* Re-key the panel on range change so every card replays its
          cascade entrance — feels responsive after every preset tap. */}
      <div key={`${dateRange.from}_${dateRange.to}`}
           className="px-4 lg:px-10 pb-8 cascade space-y-4 lg:space-y-6">

        {/* Quick range presets — hidden on mobile when embedded (Overview header shows them) */}
        <div style={{ '--i': 0 }} className={'flex items-center justify-between gap-3 flex-wrap fade-in stagger ' + (embedded ? 'hidden lg:flex' : '')}>
          <RangePresets dateRange={dateRange} setDateRange={setDateRange}/>
          <div className="flex items-center gap-2 text-xs text-muted-soft tabular-nums">
            {refreshing && !loading && <span className="spinner shrink-0" title="กำลังอัปเดต"/>}
            {rangeLabel}
          </div>
        </div>

        {/* ━━━━━━━━━━ HERO — total + 14-day sparkline ━━━━━━━━━━ */}
        {loading && !stats ? (
          <div style={{ '--i': 1 }} className="card-hero-mesh p-6 h-[180px] fade-in stagger relative overflow-hidden">
            <div className="shimmer absolute inset-4 rounded-xl"/>
          </div>
        ) : stats && (
          <div style={{ '--i': 1 }} className="card-hero-mesh p-5 lg:p-7 fade-in stagger hover-lift relative">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-center relative z-10">
              <div className="lg:col-span-5">
                <div className="text-xs uppercase tracking-[1.5px] text-muted mb-1.5">ยอดขายรวม</div>
                <div className="font-display text-5xl lg:text-6xl tabular-nums leading-none text-ink">
                  <AnimatedNumber value={stats.rangeTotal} format={fmtTHB}/>
                </div>
                <div className="text-xs text-muted-soft mt-1.5 tabular-nums">
                  ก่อน VAT {fmtTHB(stats.rangeTotal / 1.07)} (ex-VAT)
                </div>
                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  <DeltaBadge current={stats.rangeTotal} prev={prevTotal}/>
                  <span className="text-xs text-muted">· {stats.rangeCount} บิล</span>
                </div>
              </div>
              <div className="lg:col-span-7 h-[100px] lg:h-[140px]">
                <Sparkline data={dailySeries}/>
              </div>
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━ KPI ROW — 3 cards ━━━━━━━━━━ */}
        {stats && (
          <div style={{ '--i': 2 }} className="grid grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-4 fade-in stagger">
            <div className="card-canvas p-4 lg:p-5 hover-lift">
              <div className="flex items-center justify-between mb-1">
                <div className="text-xs uppercase tracking-[1.5px] text-muted">จำนวนบิล</div>
                <Icon name="receipt" size={16} className="text-muted-soft"/>
              </div>
              <div className="font-display text-3xl lg:text-4xl tabular-nums leading-none mt-1">
                <AnimatedNumber value={stats.rangeCount} format={(n)=>Math.round(n).toLocaleString('th-TH')}/>
              </div>
              <div className="text-xs text-muted-soft mt-1.5">บิลที่ active</div>
            </div>
            <div className="card-cream p-4 lg:p-5 hover-lift">
              <div className="flex items-center justify-between mb-1">
                <div className="text-xs uppercase tracking-[1.5px] text-muted">เฉลี่ย/บิล</div>
                <Icon name="credit-card" size={16} className="text-muted-soft"/>
              </div>
              <div className="font-display text-3xl lg:text-4xl tabular-nums leading-none mt-1">
                <AnimatedNumber value={avgPerBill} format={fmtTHB}/>
              </div>
              <div className="text-xs text-muted-soft mt-1.5">{rangeLabel}</div>
            </div>
            <div className="glass-soft rounded-lg p-4 lg:p-5 hover-lift col-span-2 lg:col-span-1 ring-1 ring-hairline">
              <div className="flex items-center justify-between mb-1">
                <div className="text-xs uppercase tracking-[1.5px] text-muted">สต็อกใกล้หมด</div>
                <Icon name="alert" size={16} className={lowStock.length ? "text-error" : "text-muted-soft"}/>
              </div>
              <div className={"font-display text-3xl lg:text-4xl tabular-nums leading-none mt-1 " + (lowStock.length ? "text-error" : "text-ink")}>
                <AnimatedNumber value={lowStock.length} format={(n)=>Math.round(n).toLocaleString('th-TH')}/>
              </div>
              <div className="text-xs text-muted-soft mt-1.5">เหลือน้อยกว่า 5 ชิ้น</div>
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━ CHANNELS DONUT + TOP PRODUCTS ━━━━━━━━━━ */}
        {stats && (
          <div style={{ '--i': 3 }} className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 fade-in stagger">
            {/* Donut */}
            <div className="card-dark channel-mix-card p-5 lg:p-6 lg:col-span-5">
              <div className="flex items-center justify-between mb-3">
                <div className="font-display text-lg lg:text-xl flex items-center gap-2">
                  <Icon name="store" size={18}/> ช่องทางขาย
                </div>
                <span className="text-xs text-on-dark-soft">{channelSorted.length} ช่อง</span>
              </div>
              <div className="channel-mix-layout text-on-dark">
                <DonutChart 
                  slices={donutSlices} 
                  size={210} 
                  thickness={24}
                  centerLabel="รวม"
                  centerValue={fmtMoney(stats.rangeTotal)}
                  hoveredChannel={hoveredChannel}
                  setHoveredChannel={setHoveredChannel}
                />
                <div className={"channel-legend" + (hoveredChannel ? " has-hover" : "")}>
                  {channelSorted.map(c => {
                    const cColor = CH_COLORS[c.v] || 'rgb(var(--c-muted))';
                    const cGlow = c.v === 'store' ? 'rgba(85, 183, 165, 0.35)' :
                                  c.v === 'tiktok' ? 'rgba(220, 115, 85, 0.35)' :
                                  c.v === 'shopee' ? 'rgba(217, 162, 79, 0.35)' :
                                  c.v === 'lazada' ? 'rgba(141, 131, 207, 0.35)' :
                                  c.v === 'thaimart' ? 'rgba(201, 106, 134, 0.35)' :
                                  c.v === 'facebook' ? 'rgba(121, 167, 207, 0.35)' : 'rgba(255,255,255,0.15)';
                    return (
                      <div 
                        key={c.v} 
                        className={"channel-legend-row" + (hoveredChannel === c.v ? " active" : "")}
                        onMouseEnter={() => setHoveredChannel(c.v)}
                        onMouseLeave={() => setHoveredChannel(null)}
                        style={{ 
                          '--channel': cColor, 
                          '--share': `${Math.max(2, c.share)}%`,
                          '--channel-color': cColor,
                          '--channel-glow': cGlow
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="channel-dot"/>
                          <span className="flex-1 truncate channel-name">{c.label}</span>
                          <span className="tabular-nums channel-share">{c.share.toFixed(1)}%</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span className="channel-bar"><span /></span>
                          <span className="tabular-nums channel-total">{fmtMoney(c.total)}</span>
                        </div>
                      </div>
                    );
                  })}
                  {!channelSorted.length && (
                    <div className="text-on-dark-soft text-sm py-4 text-center">ยังไม่มียอดขาย</div>
                  )}
                </div>
              </div>
            </div>

            {/* Top products — animated bars */}
            <div className="card-canvas p-5 lg:p-6 lg:col-span-7">
              <div className="flex items-center justify-between mb-3">
                <div className="font-display text-lg lg:text-xl flex items-center gap-2">
                  <Icon name="trend-up" size={18}/> สินค้าขายดี
                </div>
                {topProducts.length > 0 && <span className="text-xs text-muted-soft">top {topProducts.length}</span>}
              </div>
              {!topProducts.length ? (
                <div className="text-muted-soft text-sm py-6 text-center">ยังไม่มียอดขายในช่วงที่เลือก</div>
              ) : (
                <div className="space-y-2.5">
                  {topProducts.map((p, i) => {
                    const pct = (p.q / topMax) * 100;
                    return (
                      <div key={p.name}>
                        <div className="flex items-baseline justify-between gap-2 mb-1">
                          <div className="flex items-baseline gap-2 min-w-0">
                            <span className="font-display text-sm text-muted-soft tabular-nums w-5">{i+1}</span>
                            <span className="text-sm truncate">{p.name}</span>
                          </div>
                          <span className="text-xs text-muted tabular-nums flex-shrink-0">{p.q} ชิ้น</span>
                        </div>
                        <div className="h-2 rounded-full glass-tube overflow-hidden">
                          <div className="h-full rounded-full bar-grow-x glass-tube-fill"
                               style={{
                                 width: `${Math.max(2, pct)}%`,
                                 background: 'linear-gradient(90deg, rgba(204,120,92,0.85), rgba(232,165,90,0.85))',
                                 '--grow-delay': `${i*60}ms`,
                               }}/>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━ LOW STOCK STRIP — only when non-empty ━━━━━━━━━━ */}
        {stats && lowStock.length > 0 && (
          <div style={{ '--i': 4 }} className="card-cream p-5 lg:p-6 fade-in stagger">
            <div className="flex items-center justify-between mb-3">
              <div className="font-display text-lg lg:text-xl flex items-center gap-2">
                <Icon name="alert" size={18} className="text-error"/> สต็อกใกล้หมด
              </div>
              <span className="text-xs text-muted-soft">{lowStock.length} รายการ</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {lowStock.map(p => (
                <div key={p.id} className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs bg-surface-strong/70 border border-hairline hover-lift">
                  <span className="truncate max-w-[12rem]">{p.name}</span>
                  <span className={"font-medium tabular-nums px-1.5 rounded " +
                    (p.current_stock<=0 ? 'bg-error/15 text-error' : 'bg-warning/20 text-[#8a6500]')}>
                    {p.current_stock}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================================
   SHOP EXPENSES — store-level operating expenses (electricity,
   rent, staff salaries+commission, packaging, plus user-defined
   "อื่นๆ"). EXPENSE_CATEGORIES + staffComputed + realNetProfit
   live in src/lib/expense-calc.js. Below are only the modal/UI
   pieces.
========================================================= */
const THAI_MONTHS = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
function fmtThaiYearMonth(yyyymm) {
  if (!yyyymm) return '';
  const [y, m] = yyyymm.split('-').map(Number);
  return `${THAI_MONTHS[m-1]} ${y + 543}`;
}

function ShopExpensesModal({ open, onClose, initialMonth, onChanged }) {
  const toast = useToast();
  const askConfirm = useConfirm();
  const canEditExpenses = useCan('dashboard.expenses');
  const [month, setMonth] = useState(initialMonth);            // 'YYYY-MM'
  const [draft, setDraft] = useState({});                      // category -> {id?, amount, base_salary, commission_pct}
  const [others, setOthers] = useState([]);                    // [{id?, label, amount, sort_order}]
  const [monthSales, setMonthSales] = useState(0);             // for staff commission preview
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync initialMonth on open
  useEffect(() => { if (open) setMonth(initialMonth); }, [open, initialMonth]);

  // Load expenses + monthly sales when month changes
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const periodMonth = `${month}-01`;
        const { data: rows, error } = await sb.from('shop_expenses')
          .select('*').eq('period_month', periodMonth);
        if (error) throw error;
        if (cancelled) return;
        const draftMap = {};
        const otherList = [];
        (rows || []).forEach(r => {
          if (r.category === 'other') {
            otherList.push({
              id: r.id,
              label: r.label || '',
              amount: Number(r.amount) || 0,
              sort_order: r.sort_order || 0,
            });
          } else {
            draftMap[r.category] = {
              id: r.id,
              amount: Number(r.amount) || 0,
              base_salary: r.base_salary != null ? Number(r.base_salary) : null,
              commission_pct: r.commission_pct != null ? Number(r.commission_pct) : null,
            };
          }
        });
        setDraft(draftMap);
        setOthers(otherList.sort((a,b) => a.sort_order - b.sort_order));

        // Sales total for this month — used to preview staff commission
        const [y, m] = month.split('-').map(Number);
        const startDate = `${month}-01`;
        const endDate = new Date(y, m, 0);     // last day of month (m is 1-12, day 0 = last of m-1+1)
        const endIso = `${y}-${String(m).padStart(2,'0')}-${String(endDate.getDate()).padStart(2,'0')}`;
        const { data: salesRows } = await excludePendingTikTok(
          sb.from('sale_orders')
            .select('grand_total, net_received, channel')
            .eq('status', 'active')
            .gte('sale_date', startOfDayBangkok(startDate))
            .lte('sale_date', endOfDayBangkok(endIso)),
        );
        if (cancelled) return;
        let total = 0;
        (salesRows || []).forEach(o => {
          const v = (ECOMMERCE_CHANNELS.has(o.channel) && o.net_received != null)
            ? Number(o.net_received) : Number(o.grand_total) || 0;
          total += v;
        });
        setMonthSales(total);
      } catch (e) {
        if (!cancelled) toast.push('โหลดข้อมูลไม่สำเร็จ: ' + mapError(e), 'error');
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [open, month]);

  const setCat = (key, patch) => setDraft(d => ({ ...d, [key]: { ...(d[key] || {}), ...patch } }));
  const addOther = () => setOthers(o => [...o, { label: '', amount: 0 }]);
  const setOther = (idx, patch) => setOthers(o => o.map((x, i) => i === idx ? { ...x, ...patch } : x));
  const rmOther  = (idx)        => setOthers(o => o.filter((_, i) => i !== idx));

  const monthTotal = useMemo(() => {
    let t = 0;
    EXPENSE_CATEGORIES.forEach(c => {
      const d = draft[c.key]; if (!d) return;
      if (c.staff) t += staffComputed(d, monthSales);
      else t += Number(d.amount) || 0;
    });
    others.forEach(o => { t += Number(o.amount) || 0; });
    return t;
  }, [draft, others, monthSales]);

  async function save() {
    if (!canEditExpenses) { toast.push('ไม่มีสิทธิ์แก้ค่าใช้จ่ายร้าน', 'error'); return; }
    setSaving(true);
    try {
      const periodMonth = `${month}-01`;
      const upserts = [];
      const deletes = [];

      // Fixed categories — empty rows are deleted (so user can clear)
      for (const c of EXPENSE_CATEGORIES) {
        const d = draft[c.key];
        if (!d) continue;
        const isEmpty = c.staff
          ? (!Number(d.base_salary) && !Number(d.commission_pct))
          : (!Number(d.amount));
        if (isEmpty) {
          if (d.id) deletes.push(d.id);
          continue;
        }
        upserts.push({
          ...(d.id ? { id: d.id } : {}),
          period_month: periodMonth,
          category: c.key,
          amount: c.staff ? staffComputed(d, monthSales) : Number(d.amount) || 0,
          base_salary: c.staff ? (Number(d.base_salary) || 0) : null,
          commission_pct: c.staff ? (Number(d.commission_pct) || 0) : null,
        });
      }

      // Others — empty rows dropped
      others.forEach((o, idx) => {
        const isEmpty = !o.label?.trim() && !Number(o.amount);
        if (isEmpty) {
          if (o.id) deletes.push(o.id);
          return;
        }
        upserts.push({
          ...(o.id ? { id: o.id } : {}),
          period_month: periodMonth,
          category: 'other',
          label: o.label?.trim() || 'รายการอื่น',
          amount: Number(o.amount) || 0,
          sort_order: idx,
        });
      });

      // Find DB rows that no longer appear → delete (user removed them in UI)
      const { data: existingRows } = await sb.from('shop_expenses').select('id').eq('period_month', periodMonth);
      const upsertIds = new Set(upserts.filter(u => u.id).map(u => u.id));
      (existingRows || []).forEach(r => { if (!upsertIds.has(r.id)) deletes.push(r.id); });

      const uniqDeletes = [...new Set(deletes)];
      if (uniqDeletes.length) {
        const { error } = await sb.from('shop_expenses').delete().in('id', uniqDeletes);
        if (error) throw error;
      }
      if (upserts.length) {
        const { error } = await sb.from('shop_expenses').upsert(upserts, { onConflict: 'id' });
        if (error) throw error;
      }

      toast.push('บันทึกค่าใช้จ่ายสำเร็จ', 'success');
      onChanged?.();
      onClose();
    } catch (e) {
      toast.push('บันทึกไม่สำเร็จ: ' + mapError(e), 'error');
    } finally { setSaving(false); }
  }

  // Apply current category's value to every month that has any shop_expenses record (plus current month).
  async function applyToAllMonths(categoryKey) {
    if (!canEditExpenses) { toast.push('ไม่มีสิทธิ์แก้ค่าใช้จ่ายร้าน', 'error'); return; }
    const c = EXPENSE_CAT_MAP[categoryKey];
    const d = draft[categoryKey];
    if (!d) { toast.push('กรอกค่าก่อนกดปุ่มนี้', 'error'); return; }
    const ok = await askConfirm({
      title: 'ใช้กับทุกเดือน?',
      message: `ค่า "${c.label}" จะถูกบันทึกทับในทุกเดือนที่มีข้อมูลค่าใช้จ่ายอยู่ และเดือนนี้`,
      confirmText: 'ยืนยัน',
    });
    if (!ok) return;
    setSaving(true);
    try {
      const { data: monthsRows } = await sb.from('shop_expenses').select('period_month');
      const monthSet = new Set((monthsRows || []).map(r => r.period_month));
      monthSet.add(`${month}-01`);
      const allMonths = [...monthSet];

      const { data: existing } = await sb.from('shop_expenses')
        .select('id, period_month').in('period_month', allMonths).eq('category', categoryKey);
      const idByMonth = {};
      (existing || []).forEach(r => { idByMonth[r.period_month] = r.id; });

      const rows = allMonths.map(pm => ({
        ...(idByMonth[pm] ? { id: idByMonth[pm] } : {}),
        period_month: pm,
        category: categoryKey,
        // For staff: amount is recomputed per-month at display time using that month's sales.
        // We store the snapshot-amount of CURRENT month for backward-compat, but PnL view will
        // recompute using base_salary + commission_pct against each month's actual sales.
        amount: c.staff ? staffComputed(d, 0) : Number(d.amount) || 0,
        base_salary: c.staff ? (Number(d.base_salary) || 0) : null,
        commission_pct: c.staff ? (Number(d.commission_pct) || 0) : null,
      }));
      const { error } = await sb.from('shop_expenses').upsert(rows, { onConflict: 'id' });
      if (error) throw error;
      toast.push(`ปรับใช้กับ ${allMonths.length} เดือนแล้ว`, 'success');
      onChanged?.();
    } catch (e) {
      toast.push('ทำไม่สำเร็จ: ' + mapError(e), 'error');
    } finally { setSaving(false); }
  }

  // 24 months back, 6 months forward — covers most realistic backdating
  const monthOptions = useMemo(() => {
    const arr = [];
    const t = new Date();
    for (let i = -24; i <= 6; i++) {
      const d = new Date(t.getFullYear(), t.getMonth() + i, 1);
      arr.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);
    }
    return arr.reverse();
  }, []);

  const labelCls = 'text-xs font-semibold uppercase tracking-wider text-muted';

  return (
    <Modal open={open} onClose={onClose} wide title="ค่าใช้จ่ายร้านค้า"
      footer={<>
        <div className="flex-1 text-sm hidden sm:block">
          <span className="text-muted">รวมเดือนนี้:</span>{' '}
          <span className="font-display text-xl tabular-nums">{fmtTHB(monthTotal)}</span>
        </div>
        <button className="btn-secondary" onClick={onClose} disabled={saving}>{canEditExpenses ? 'ยกเลิก' : 'ปิด'}</button>
        {canEditExpenses && (
        <button className="btn-primary" onClick={save} disabled={saving || loading}>
          {saving ? 'กำลังบันทึก…' : <><Icon name="check" size={16}/>บันทึก</>}
        </button>
        )}
      </>}>
      <div className="space-y-3">
        {/* Month selector */}
        <div className="rounded-xl border hairline p-3 flex items-center gap-3">
          <Icon name="calendar" size={16} className="text-muted flex-shrink-0"/>
          <div className="text-sm font-medium flex-1">เดือนที่บันทึก</div>
          <select className="input !py-1.5 !text-sm !h-9" style={{width:'auto'}}
            value={month} onChange={e=>setMonth(e.target.value)} disabled={loading||saving}>
            {monthOptions.map(m => <option key={m} value={m}>{fmtThaiYearMonth(m)}</option>)}
          </select>
        </div>

        {loading && (
          <div className="text-center py-8 text-muted text-sm flex items-center justify-center gap-2">
            <span className="spinner"/> กำลังโหลด…
          </div>
        )}

        {!loading && (
          <>
            {EXPENSE_CATEGORIES.map(c => (
              <ExpenseRow key={c.key} category={c} value={draft[c.key] || {}}
                onChange={patch => setCat(c.key, patch)}
                monthSales={monthSales}
                onApplyAll={() => applyToAllMonths(c.key)}
                disabled={saving}/>
            ))}

            {/* Others — user-defined unlimited rows */}
            <div className="rounded-xl border hairline p-4">
              <div className="mb-3 flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex items-center gap-1.5 bg-ink/[0.06] rounded-md px-2 py-1">
                  <Icon name="edit" size={12} className="text-muted"/>
                  <span className={labelCls}>ค่าใช้จ่ายอื่นๆ</span>
                </div>
                <button type="button" className="btn-add-product !py-1.5 !text-xs" onClick={addOther} disabled={saving}>
                  <Icon name="plus" size={13}/> เพิ่มรายการ
                </button>
              </div>
              {others.length === 0 ? (
                <div className="text-center py-3 text-muted-soft text-xs">— ยังไม่มีรายการอื่น —</div>
              ) : (
                <div className="space-y-2">
                  {others.map((o, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input className="input !py-2 !text-sm flex-1"
                        placeholder="ชื่อรายการ เช่น ค่าน้ำ, ค่าอินเทอร์เน็ต" value={o.label}
                        onChange={e=>setOther(idx, { label: e.target.value })} disabled={saving}/>
                      <input type="number" inputMode="decimal" className="input !py-2 !text-sm text-right tabular-nums"
                        style={{width:'120px'}} placeholder="0.00" value={o.amount || ''}
                        onChange={e=>setOther(idx, { amount: e.target.value })} disabled={saving}/>
                      <button type="button" className="btn-ghost !p-2 text-muted hover:text-error"
                        onClick={()=>rmOther(idx)} aria-label="ลบรายการ" disabled={saving}>
                        <Icon name="trash" size={16}/>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Mobile total */}
            <div className="rounded-xl border hairline bg-surface-soft p-3 text-sm sm:hidden flex justify-between">
              <span className="text-muted">รวมเดือนนี้:</span>
              <span className="font-display text-lg tabular-nums">{fmtTHB(monthTotal)}</span>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function ExpenseRow({ category, value, onChange, monthSales, onApplyAll, disabled }) {
  const labelCls = 'text-xs font-semibold uppercase tracking-wider text-muted';
  const Header = (
    <div className="mb-3 flex items-center justify-between gap-2 flex-wrap">
      <div className="inline-flex items-center gap-1.5 bg-ink/[0.06] rounded-md px-2 py-1">
        <Icon name={category.icon} size={12} className="text-muted"/>
        <span className={labelCls}>{category.label}</span>
      </div>
      <button type="button"
        className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md border transition-all bg-[#6b3a26]/10 text-[#6b3a26] border-[#6b3a26]/20 hover:bg-[#6b3a26]/20 hover:border-[#6b3a26]/40 hover-lift disabled:opacity-40 disabled:hover:bg-[#6b3a26]/10"
        onClick={onApplyAll} disabled={disabled}>
        <Icon name="calendar" size={12}/>ใช้กับทุกเดือน
      </button>
    </div>
  );

  if (category.staff) {
    const total = staffComputed(value, monthSales);
    const hasInput = value.base_salary || value.commission_pct;
    return (
      <div className="rounded-xl border hairline p-4">
        {Header}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs uppercase tracking-wider text-muted">ฐานเงินเดือน (บาท)</label>
            <input type="number" inputMode="decimal" className="input mt-1 !py-2 !h-10 tabular-nums"
              placeholder="0.00" value={value.base_salary ?? ''}
              onChange={e=>onChange({ base_salary: e.target.value })} disabled={disabled}/>
          </div>
          <div>
            <label className="text-xs uppercase tracking-wider text-muted">ค่าคอม % จากยอดขาย</label>
            <input type="number" inputMode="decimal" step="0.01" className="input mt-1 !py-2 !h-10 tabular-nums"
              placeholder="0.00" value={value.commission_pct ?? ''}
              onChange={e=>onChange({ commission_pct: e.target.value })} disabled={disabled}/>
          </div>
        </div>
        {hasInput && (
          <div className="mt-3 pt-3 border-t hairline text-xs flex flex-wrap items-center justify-between gap-2 text-muted">
            <span>ยอดขายเดือนนี้ {fmtTHB(monthSales)} → คอม {Number(value.commission_pct||0).toFixed(2)}% = {fmtTHB((Number(value.commission_pct||0)/100) * monthSales)}</span>
            <span className="font-medium text-ink">รวม {fmtTHB(total)}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border hairline p-4">
      {Header}
      <div className="flex items-center gap-2">
        <input type="number" inputMode="decimal" className="input !py-2 !h-10 flex-1 tabular-nums"
          placeholder="0.00" value={value.amount ?? ''}
          onChange={e=>onChange({ amount: e.target.value })} disabled={disabled}/>
        <span className="text-sm text-muted flex-shrink-0">บาท</span>
      </div>
    </div>
  );
}

/* =========================================================
   OVERVIEW WRAPPER — Dashboard + Insights tabs
   ----------------------------------------------------------
   Combined under one nav entry ("ภาพรวม") to keep the menu compact.
   Insights mounts lazily on first click so its 365-day query payload
   doesn't fire when the owner just wants today's numbers.
========================================================= */
function OverviewView() {
  const today = todayISO();
  const canAnomalies = useCan('dashboard.anomalies');
  const [dateRange, setDateRange] = useState({ from: today, to: today });
  // VAT tab uses a separate range because its sensible default is
  // "this month so far" (matches the typical ภ.พ.30 filing window) vs
  // Dashboard's "today only". The shared header DatePicker switches
  // which one it's bound to based on the active tab.
  const monStart = today.slice(0, 7) + '-01';
  const [vatDateRange, setVatDateRange] = useState({ from: monStart, to: today });
  const [tab, setTab] = useState('dashboard'); // 'dashboard' | 'insights' | 'pnl' | 'vat' | 'anomalies'
  // Lazy-mount the heavier panes on first click and then keep them mounted
  // so re-tabbing is instant (loaders don't refire). Dashboard already
  // self-refreshes via realtime so it's always mounted from the start.
  const [insightsLoaded, setInsightsLoaded] = useState(false);
  const [pnlLoaded, setPnlLoaded] = useState(false);
  const [vatLoaded, setVatLoaded] = useState(false);
  const [anomaliesLoaded, setAnomaliesLoaded] = useState(false);
  useEffect(() => { if (tab === 'insights') setInsightsLoaded(true); }, [tab]);
  useEffect(() => { if (tab === 'pnl') setPnlLoaded(true); }, [tab]);
  useEffect(() => { if (tab === 'vat') setVatLoaded(true); }, [tab]);
  useEffect(() => { if (tab === 'anomalies') setAnomaliesLoaded(true); }, [tab]);

  const TABS = [
    { k: 'dashboard', label: 'ยอดขาย',     icon: 'dashboard',
      kicker: 'Dashboard',     title: 'แดชบอร์ด' },
    { k: 'insights',  label: 'วิเคราะห์',  icon: 'zap',
      kicker: 'Insights',      title: 'Insights' },
    { k: 'pnl',       label: 'กำไรขาดทุน', icon: 'trend-up',
      kicker: 'Profit & Loss', title: 'กำไร / ขาดทุน' },
    { k: 'vat',       label: 'VAT', icon: 'receipt',
      kicker: 'VAT (ภ.พ.30)',  title: 'ภาษีมูลค่าเพิ่ม (ภ.พ.30)' },
    { k: 'anomalies', label: 'รายการผิดพลาด', icon: 'alert',
      kicker: 'Anomalies',     title: 'รายการผิดพลาด', perm: 'dashboard.anomalies' },
  ];
  const activeTab = TABS.find((t) => t.k === tab) ?? TABS[0];

  // Safety: if a regular admin somehow lands on the anomalies tab
  // (browser back, role flip), redirect them to dashboard rather than
  // showing a tab they don't have access to.
  useEffect(() => {
    if (tab === 'anomalies' && !canAnomalies) setTab('dashboard');
  }, [tab, canAnomalies]);

  const segmentProps = {
    tabs: TABS,
    current: tab,
    onChange: setTab,
    Icon,
    ariaLabel: 'มุมมองภาพรวม',
    isTabDisabled: (t) => Boolean(t.perm && !canAnomalies),
  };

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* Web header — title baseline-aligned with the tab segment.
          Matches DashboardView's standalone style (kicker + h1 5xl) so
          the page doesn't visually "shrink" when sub-views merged in. */}
      <header className="hidden lg:flex px-10 pt-8 pb-6 items-end justify-between border-b hairline gap-6">
        <div>
          <h1 className="font-display text-5xl leading-tight text-ink">{activeTab.title}</h1>
        </div>
        {/* Stack DatePicker above the Segment with items-stretch so the
            DatePicker (w-full) inherits the column's width — which is
            in turn driven by the Segment's natural intrinsic width.
            Net effect: DatePicker width === Segment width, no JS / refs. */}
        <div className="flex flex-col items-stretch gap-2 pb-1">
          {/* DatePicker only relevant to the Dashboard pane. We ALWAYS
              render it (with `invisible` + `pointer-events-none` on
              non-dashboard tabs) so the header height stays constant
              across all 4 tabs — preventing the layout from "jumping"
              when the user swaps between ยอดขาย / วิเคราะห์ / กำไรขาดทุน /
              รายการผิดพลาด. The slot still occupies its row in the flex
              column, just visually hidden + non-interactive.            */}
          {/* The DatePicker is bound to whichever tab is active —
              Dashboard or VAT — so a single visual slot serves both.
              Hidden (but space-reserved) on tabs that don't use a date
              filter so the header height stays constant. */}
          {(() => {
            const usesDate = tab === 'dashboard' || tab === 'vat';
            const val = tab === 'vat' ? vatDateRange : dateRange;
            const setVal = tab === 'vat' ? setVatDateRange : setDateRange;
            return (
              <div className={usesDate ? '' : 'invisible pointer-events-none'} aria-hidden={!usesDate}>
                <DatePicker mode="range" value={val} onChange={setVal}
                  placeholder="เลือกช่วงวันที่" className="w-full" />
              </div>
            );
          })()}
          <SlidingSegment {...segmentProps} />
        </div>
      </header>

      {/* Mobile header — MobileTopBar already shows the page title, so
          here we surface segment + date picker (dashboard / VAT). */}
      <div className="lg:hidden px-4 pt-3 space-y-2">
        <SlidingSegment {...segmentProps} className="w-full !flex overflow-x-auto" />
        {(tab === 'dashboard' || tab === 'vat') && (() => {
          const val = tab === 'vat' ? vatDateRange : dateRange;
          const setVal = tab === 'vat' ? setVatDateRange : setDateRange;
          return (
            <>
              <div className="flex items-center gap-3">
                <Icon name="calendar" size={18} className="text-muted flex-shrink-0"/>
                <DatePicker mode="range" value={val} onChange={setVal}
                  placeholder="เลือกช่วงวันที่" className="flex-1" />
              </div>
              <RangePresets dateRange={val} setDateRange={setVal} className="w-full !flex overflow-x-auto" />
            </>
          );
        })()}
      </div>

      {/* Panes are mounted once visited and then kept mounted — keeps
          scroll position + avoids re-querying when tabbing back. */}
      <div className={tab === 'dashboard' ? 'block' : 'hidden'}>
        <DashboardView embedded dateRange={dateRange} onDateRangeChange={setDateRange} />
      </div>
      {insightsLoaded && (
        <div className={tab === 'insights' ? 'block' : 'hidden'}>
          <InsightsView embedded />
        </div>
      )}
      {pnlLoaded && (
        <div className={tab === 'pnl' ? 'block' : 'hidden'}>
          <ProfitLossView embedded />
        </div>
      )}
      {vatLoaded && (
        <div className={tab === 'vat' ? 'block' : 'hidden'}>
          <VatView embedded dateRange={vatDateRange} onDateRangeChange={setVatDateRange} />
        </div>
      )}
      {anomaliesLoaded && (
        <div className={tab === 'anomalies' ? 'block' : 'hidden'}>
          <AnomaliesView embedded />
        </div>
      )}
    </div>
  );
}

/* =========================================================
   PROFIT / LOSS VIEW
   ---------------------------------------------------------
   `embedded=true` mounts inside OverviewView's tab pane:
   skips own page header + outer padding wrapper so the
   parent's spacing + title bar stay in control.
========================================================= */
function ProfitLossView({ embedded = false }) {
  const today = todayISO();
  const [dateRange, setDateRange] = useState({ from: today, to: today });
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]); // per-line: { sale_id, sale_date, channel, product_id, product_name, qty, unit_price, lineRevenue, unitCost, costTotal, profit, costSource }
  const [filterChannel, setFilterChannel] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

  // Shop-level expenses (electricity, rent, staff, etc.) — kept fully separate from product cost
  const [shopExpModalOpen, setShopExpModalOpen] = useState(false);
  const [shopExpReload, setShopExpReload] = useState(0);
  const [shopExp, setShopExp] = useState({ total: 0, breakdown: [], hasData: false });

  // Refund-only returns (goods_returned=false) in range — surfaced as a
  // separate "Loss" line because the cash went out but no inventory came
  // back, so it can't be netted against gross profit the way a normal
  // return is (a normal return reverses both revenue + restocks the unit
  // and is therefore invisible at the line level once the original sale
  // is voided/excluded — out of scope for this view).
  const [lostGoods, setLostGoods] = useState({ total: 0, count: 0, byChannel: [], rows: [] });

  useEffect(()=>{ (async ()=>{
    setLoading(true);
    setRows([]);
    setPage(1);
    const { from, to } = dateRange;
    try {
      // 1) Sales in range (active only) — chunked to bypass 1000-row cap
      const { data: orders } = await fetchAll((fromIdx, toIdx) =>
        excludePendingTikTok(sb.from('sale_orders')
          .select('id, sale_date, channel, grand_total, subtotal, net_received'))
          .eq('status', 'active')
          .gte('sale_date', startOfDayBangkok(from))
          .lte('sale_date', endOfDayBangkok(to))
          .order('sale_date', { ascending: false })
          .range(fromIdx, toIdx)
      );
      const ordersList = orders || [];
      if (!ordersList.length) { setRows([]); setLoading(false); return; }

      const orderIds = ordersList.map(o=>o.id);
      // 2) Items — also chunked (orders × items easily > 1000 in a wide range)
      const { data: itemsData } = await fetchAll((fromIdx, toIdx) =>
        sb.from('sale_order_items').select(SALE_ORDER_ITEM_SUMMARY_SELECT)
          .in('sale_order_id', orderIds).range(fromIdx, toIdx)
      );
      const items = itemsData || [];

      const pids = [...new Set(items.map(i=>i.product_id).filter(Boolean))];

      // 3) Receive history (only active i.e. voided_at IS NULL) — via RPC
      let recvMap = {};
      if (pids.length) {
        const { map, error: recvErr } = await fetchReceiveCostTimeline(
          sb, pids, endOfDayBangkok(to),
        );
        if (!recvErr) recvMap = map;
      }

      // 4) Products fallback — chunked
      let prodMap = {};
      if (pids.length) {
        const { data: prods } = await fetchAll((fromIdx, toIdx) =>
          sb.from('products').select('id, cost_price').in('id', pids).range(fromIdx, toIdx)
        );
        (prods||[]).forEach(p => { prodMap[p.id] = Number(p.cost_price)||0; });
      }

      // 5) Build per-line rows
      const orderById = Object.fromEntries(ordersList.map(o=>[o.id, o]));
      const itemsByOrder = {};
      items.forEach(it => { (itemsByOrder[it.sale_order_id] ||= []).push(it); });

      const result = [];
      for (const o of ordersList) {
        const lines = itemsByOrder[o.id] || [];
        const lineRevenues = lines.map(it => applyDiscounts(it.unit_price, it.quantity, it.discount1_value, it.discount1_type, it.discount2_value, it.discount2_type));
        const subtotalCalc = lineRevenues.reduce((s,x)=>s+x, 0);
        // For e-commerce sales, real revenue = net_received (after platform fees);
        // for store/facebook (or e-commerce without net_received yet), revenue = grand_total.
        const revenueBase = (ECOMMERCE_CHANNELS.has(o.channel) && o.net_received != null)
          ? Number(o.net_received)
          : Number(o.grand_total) || 0;
        // distribute order-level discount + platform fee proportionally per line.
        const ratio = subtotalCalc > 0 ? revenueBase / subtotalCalc : 1;
        const saleTs = new Date(o.sale_date).getTime();

        lines.forEach((it, idx) => {
          const qty = Number(it.quantity)||0;
          const lineRev = lineRevenues[idx] * ratio;
          let unitCost = 0;
          let costSource = 'fallback';
          // Same priority cascade as the sales-history view: authoritative
          // snapshot first, then receive history, then product fallback.
          // Snapshot is run through `normalizeCostToGross` against the
          // latest receive on/before sale so stray ex-VAT/double-VAT rows
          // are snapped back to Gross (see helper doc-comment).
          if (it.cost_price != null) {
            const snap = Number(it.cost_price) || 0;
            const list = it.product_id ? recvMap[it.product_id] : null;
            const peer = (list && list.length) ? list.find(r => r.date <= saleTs) : null;
            unitCost = normalizeCostToGross(snap, peer ? peer.unit_price : 0);
            costSource = 'snapshot';
          } else if (it.product_id) {
            const list = recvMap[it.product_id];
            if (list && list.length) {
              const found = list.find(r => r.date <= saleTs);
              if (found) { unitCost = found.unit_price; costSource = 'receive'; }
              else { unitCost = prodMap[it.product_id] || 0; costSource = 'fallback'; }
            } else {
              unitCost = prodMap[it.product_id] || 0;
              costSource = 'fallback';
            }
          }
          const costTotal = unitCost * qty;
          const profit = lineRev - costTotal;
          result.push({
            sale_id: o.id,
            sale_date: o.sale_date,
            channel: o.channel || '',
            product_id: it.product_id,
            product_name: it.product_name,
            qty,
            unit_price: Number(it.unit_price)||0,
            lineRevenue: lineRev,
            unitCost,
            costTotal,
            profit,
            costSource,
          });
        });
      }
      setRows(result);
    } catch (e) {
      console.error(e);
      setRows([]);
    } finally { setLoading(false); }
  })(); }, [dateRange.from, dateRange.to]);

  // Shop-expenses fetch — looks up rows whose period_month overlaps the selected range,
  // and for staff categories, computes commission against actual sales of that month within range.
  useEffect(() => { (async () => {
    const { from, to } = dateRange;
    const fromMonth = `${from.slice(0,7)}-01`;
    const toMonth   = `${to.slice(0,7)}-01`;
    try {
      const { data: expRows } = await sb.from('shop_expenses')
        .select('*').gte('period_month', fromMonth).lte('period_month', toMonth);
      const list = expRows || [];
      if (!list.length) { setShopExp({ total: 0, breakdown: [], hasData: false }); return; }

      // For staff: need monthly sales within range to compute commission accurately
      const monthsSet = new Set(list.map(r => r.period_month));
      const monthlySales = {};
      for (const pm of monthsSet) {
        const [yy, mm] = pm.split('-').map(Number);
        const lastDay = new Date(yy, mm, 0).getDate();
        const monthEnd = `${yy}-${String(mm).padStart(2,'0')}-${String(lastDay).padStart(2,'0')}`;
        const startDay = pm > from ? pm : from;
        const endDay   = monthEnd < to ? monthEnd : to;
        const { data: oList } = await fetchAll((fromIdx, toIdx) =>
          excludePendingTikTok(sb.from('sale_orders')
            .select('grand_total, net_received, channel'))
            .eq('status', 'active')
            .gte('sale_date', startOfDayBangkok(startDay))
            .lte('sale_date', endOfDayBangkok(endDay))
            .range(fromIdx, toIdx)
        );
        let s = 0;
        (oList || []).forEach(o => {
          const v = (ECOMMERCE_CHANNELS.has(o.channel) && o.net_received != null)
            ? Number(o.net_received) : Number(o.grand_total) || 0;
          s += v;
        });
        monthlySales[pm] = s;
      }

      // Aggregate by category (sum across months in range). 'other' rows distinct by label.
      const map = {};
      let total = 0;
      list.forEach(r => {
        let amt;
        if (r.category === 'staff_1' || r.category === 'staff_2') {
          const sales = monthlySales[r.period_month] || 0;
          amt = (Number(r.base_salary) || 0) + (Number(r.commission_pct) || 0) / 100 * sales;
        } else {
          amt = Number(r.amount) || 0;
        }
        total += amt;
        const k = r.category === 'other' ? `other:${r.label||''}` : r.category;
        const display = r.category === 'other'
          ? (r.label || 'รายการอื่น')
          : (EXPENSE_CAT_MAP[r.category]?.label || r.category);
        const icon = r.category === 'other' ? 'edit' : (EXPENSE_CAT_MAP[r.category]?.icon || 'tag');
        if (!map[k]) map[k] = { key: k, label: display, icon, amount: 0, isOther: r.category === 'other' };
        map[k].amount += amt;
      });
      const breakdown = Object.values(map).sort((a, b) => b.amount - a.amount);
      setShopExp({ total, breakdown, hasData: total > 0 });
    } catch (e) {
      console.error('shop expenses fetch failed', e);
      setShopExp({ total: 0, breakdown: [], hasData: false });
    }
  })(); }, [dateRange.from, dateRange.to, shopExpReload]);

  // Lost-goods (refund-only) returns in range. Active only — voided
  // refund-only returns shouldn't count as a loss because they were
  // unwound. Channel breakdown answers "where do we lose the most?"
  // (Shopee in transit vs. Lazada returns vs. TikTok scams etc.)
  useEffect(() => { (async () => {
    const { from, to } = dateRange;
    try {
      const { data, error } = await sb.from('return_orders')
        .select('id, return_date, channel, total_value, original_sale_order_id')
        .eq('goods_returned', false)
        .is('voided_at', null)
        .gte('return_date', startOfDayBangkok(from))
        .lte('return_date', endOfDayBangkok(to))
        .order('return_date', { ascending: false });
      if (error) throw error;
      const list = data || [];
      const total = list.reduce((s, r) => s + (Number(r.total_value) || 0), 0);
      const byChMap = {};
      list.forEach(r => {
        const k = r.channel || 'store';
        if (!byChMap[k]) byChMap[k] = { channel: k, total: 0, count: 0 };
        byChMap[k].total += Number(r.total_value) || 0;
        byChMap[k].count += 1;
      });
      const byChannel = Object.values(byChMap).sort((a, b) => b.total - a.total);
      setLostGoods({ total, count: list.length, byChannel, rows: list });
    } catch (e) {
      console.error('lost-goods fetch failed', e);
      setLostGoods({ total: 0, count: 0, byChannel: [], rows: [] });
    }
  })(); }, [dateRange.from, dateRange.to]);

  // Filtered rows (channel + search)
  const filtered = useMemo(()=>{
    return rows.filter(r => {
      if (filterChannel && r.channel !== filterChannel) return false;
      if (search.trim() && !r.product_name?.toLowerCase().includes(search.trim().toLowerCase())) return false;
      return true;
    });
  }, [rows, filterChannel, search]);

  // Aggregates
  const agg = useMemo(()=>{
    let revenue = 0, cost = 0, profit = 0;
    filtered.forEach(r => { revenue += r.lineRevenue; cost += r.costTotal; profit += r.profit; });
    const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
    return { revenue, cost, profit, margin };
  }, [filtered]);

  // Top 10 by profit
  const topProfit = useMemo(()=>{
    const map = {};
    filtered.forEach(r => {
      const key = r.product_id || `name:${r.product_name}`;
      if (!map[key]) map[key] = { name: r.product_name, qty: 0, profit: 0, revenue: 0 };
      map[key].qty += r.qty;
      map[key].profit += r.profit;
      map[key].revenue += r.lineRevenue;
    });
    return Object.values(map).sort((a,b)=>b.profit-a.profit).slice(0,10);
  }, [filtered]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
  useEffect(()=>{ if (page > totalPages) setPage(1); }, [totalPages, page]);

  const rangeLabel = dateRange.from === dateRange.to
    ? fmtThaiDateShort(dateRange.from)
    : fmtThaiRange(dateRange.from, dateRange.to);

  const DateControls = (
    <>
      <button type="button" className="btn-secondary !py-2.5" onClick={()=>setShopExpModalOpen(true)}
        title="บันทึกค่าใช้จ่ายร้านค้า">
        <Icon name="wallet" size={16}/>
        <span>ค่าใช้จ่ายร้านค้า</span>
        {shopExp.hasData && <span className="ml-1 text-xs tabular-nums opacity-70">· {fmtTHB(shopExp.total)}</span>}
      </button>
      <DatePicker mode="range" value={dateRange} onChange={setDateRange} placeholder="เลือกช่วงวันที่" className="w-64"/>
      {loading && <span className="spinner text-muted ml-2"/>}
    </>
  );

  // Real net profit = product gross profit − shop operating expenses − lost
  // goods (refund-only returns). Lost goods are netted here because they
  // represent cash that left the till without offsetting inventory recovery.
  const netRealProfit = agg.profit - shopExp.total - lostGoods.total;
  const grossProfitAfterVat = agg.profit / 1.07;
  const vatPayableCogs = agg.profit - grossProfitAfterVat;
  const netRealProfitAfterVat = grossProfitAfterVat - shopExp.total - lostGoods.total;
  // Max abs profit across top-10 — used to scale the horizontal bars so
  // each row's width is proportional to its share of the biggest mover.
  const topProfitMax = Math.max(...topProfit.map(p => Math.abs(p.profit)), 1);
  return (
    <>
    <div>
      {/* Standalone-only header. When embedded inside OverviewView the
          parent owns the title bar; we just surface DateControls inline
          above the content so the cashier can still pick a date / open
          the shop-expense modal. */}
      {!embedded && (
        <header className="hidden lg:flex px-10 pt-8 pb-6 items-end justify-between border-b hairline gap-4">
          <div>
            <h1 className="font-display text-5xl leading-tight text-ink">กำไร / ขาดทุน</h1>
          </div>
          <div className="flex items-center gap-3 pb-1">{DateControls}</div>
        </header>
      )}

      <div className={embedded
        ? "px-4 pb-8 lg:px-10 lg:pb-12 space-y-4 lg:space-y-6"
        : "px-4 py-4 pb-8 lg:px-10 lg:py-8 lg:pb-12 space-y-4 lg:space-y-6"}>

      {/* Disclaimer (Phase 3.3): pre-launch (before 2026-05-08) cost data is
          patchy, so any P&L touching that window can be approximate. Shown
          as an always-on compact pill while historic data is being cleaned —
          tighten the predicate later (e.g. `dateRange.from < '2026-05-08'`)
          once enough post-launch days have accumulated. */}
      {(() => {
        const showWarn = true;
        const Warn = (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-900/30 dark:text-amber-200 dark:ring-amber-700/50 text-[11px] lg:text-xs">
            <Icon name="alert" size={13} className="text-amber-600 dark:text-amber-400 flex-shrink-0"/>
            <span>ข้อมูลก่อน <span className="font-medium">8 พฤษภาคม 2026</span> คำนวณกำไรไม่แม่นยำ</span>
          </div>
        );
        return (
          <>
            {/* When embedded, surface the desktop date controls inline (since
                we suppressed the standalone header that normally hosts them).
                Disclaimer pill sits on the left of the same row. */}
            {embedded && (
              <div className="hidden lg:flex items-center justify-between gap-3 flex-wrap">
                <div>{showWarn && Warn}</div>
                <div className="flex items-center gap-3 flex-wrap">{DateControls}</div>
              </div>
            )}

            {/* Mobile date controls — disclaimer stacks above on small screens. */}
            <div className="flex flex-wrap items-center gap-2 lg:hidden">
              {showWarn && <div className="w-full">{Warn}</div>}
              <Icon name="calendar" size={18} className="text-muted flex-shrink-0"/>
              {DateControls}
            </div>
          </>
        );
      })()}

      {/* Quick range presets — same component used by Dashboard, lives
          inside the pane so it can re-key the cascade on tap. */}
      <div className={'flex items-center justify-between gap-3 flex-wrap ' + (embedded ? 'hidden lg:flex' : '')}>
        <RangePresets dateRange={dateRange} setDateRange={setDateRange}/>
        <div className="text-xs text-muted-soft tabular-nums">{rangeLabel}</div>
      </div>

      {/* Re-key on range change so cards replay their entrance. */}
      <div key={`${dateRange.from}_${dateRange.to}`} className="cascade space-y-4 lg:space-y-6">

        {/* ━━━━━━━━━━ HERO — net profit + margin gauge ━━━━━━━━━━ */}
        <div style={{ '--i': 0 }}
             className={"fade-in stagger relative " +
               (netRealProfit >= 0 ? "card-hero-teal" : "card-hero-coral")}>
          {/* Top glass rim — thin highlight across the top edge so the
              card reads as a slab of liquid glass with a refractive edge.
              Sits absolute above the bg gradient + drift overlay.        */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent z-10"/>
          {/* Soft top-left specular highlight — adds the "wet" liquid feel. */}
          <div className="pointer-events-none absolute -top-10 -left-10 w-48 h-48 rounded-full opacity-50 z-10"
            style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.18), transparent 60%)' }}/>

          <div className="relative z-20 p-5 lg:p-7">
            {/* Header row: label on the left, margin chip on the right */}
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="text-[11px] lg:text-xs uppercase tracking-[1.5px] opacity-80">
                {shopExp.hasData ? 'กำไรสุทธิจริง · หลังหักค่าใช้จ่ายร้าน' : 'กำไรสุทธิ'}
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] lg:text-xs tabular-nums font-medium ring-1 ring-white/25 backdrop-blur"
                   style={{ background: 'rgba(255,255,255,0.10)' }}>
                <span className="w-1.5 h-1.5 rounded-full"
                  style={{ background: netRealProfit >= 0 ? '#86efac' : '#fecaca' }}/>
                Margin {agg.margin.toFixed(1)}%
              </div>
            </div>

            {/* Big net profit number — gets full width now that the gauge is gone */}
            <div className="font-display text-5xl lg:text-7xl tabular-nums leading-none">
              <AnimatedNumber value={netRealProfit} format={fmtTHB}/>
            </div>
            <div className="mt-2 text-xs lg:text-sm opacity-85 tabular-nums">
              หลังหัก VAT 7% <AnimatedNumber value={netRealProfitAfterVat} format={fmtTHB}/>
            </div>

            {/* Sub-info row */}
            <div className="mt-3 text-xs lg:text-sm opacity-80 flex items-center gap-2 flex-wrap">
              <span>{rangeLabel}</span>
              <span className="opacity-50">·</span>
              <span>{netRealProfit >= 0 ? 'กำไร' : 'ขาดทุน'}</span>
            </div>

            {/* Slim horizontal margin meter — replaces the circular gauge.
                Reads left-to-right (0% → 30%+) so it scans naturally with
                the rest of the page. 30% is the "great margin" anchor. */}
            <div className="mt-5 lg:mt-6">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-[1.5px] opacity-65 mb-1.5">
                <span>Margin</span>
                <span className="tabular-nums">0% · 15% · 30%+</span>
              </div>
              <div className="relative h-2 rounded-full overflow-hidden ring-1 ring-white/15"
                   style={{ background: 'rgba(255,255,255,0.10)' }}>
                {/* tick markers at 15% (mid) and 30% (cap) of the bar */}
                <span className="absolute top-0 bottom-0 w-px bg-surface-strong/15" style={{ left: '50%' }}/>
                <div className="h-full bar-grow-x rounded-full glass-tube-fill"
                  style={{
                    width: Math.min(100, Math.max(2, (agg.margin / 30) * 100)) + '%',
                    background: netRealProfit >= 0
                      ? 'linear-gradient(90deg, rgba(134,239,172,0.95), rgba(187,247,208,1))'
                      : 'linear-gradient(90deg, rgba(252,165,165,0.95), rgba(254,202,202,1))',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4)',
                  }}/>
              </div>
            </div>
          </div>
        </div>

        {/* ━━━━━━━━━━ 3-CARD ROW — revenue / cost / shop expenses ━━━━━━━━━━ */}
        <div style={{ '--i': 1 }} className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:gap-4 fade-in stagger">
          <div className="card-canvas p-4 lg:p-5 hover-lift">
            <div className="flex items-center justify-between mb-1">
              <div className="text-xs uppercase tracking-[1.5px] text-muted">ยอดขายสุทธิ</div>
              <Icon name="trend-up" size={16} className="text-muted-soft"/>
            </div>
            <div className="font-display text-3xl lg:text-4xl tabular-nums leading-none mt-1">
              <AnimatedNumber value={agg.revenue} format={fmtTHB}/>
            </div>
            <div className="text-xs text-muted-soft mt-1.5">{filtered.length} รายการ</div>
          </div>
          <div className="card-cream p-4 lg:p-5 hover-lift">
            <div className="flex items-center justify-between mb-1">
              <div className="text-xs uppercase tracking-[1.5px] text-muted">ต้นทุนสินค้า</div>
              <Icon name="package-in" size={16} className="text-muted-soft"/>
            </div>
            <div className="font-display text-3xl lg:text-4xl tabular-nums leading-none mt-1">
              <AnimatedNumber value={agg.cost} format={fmtTHB}/>
            </div>
            <div className="text-xs text-muted-soft mt-1.5">
              {agg.revenue > 0 ? `${(agg.cost / agg.revenue * 100).toFixed(1)}% ของยอดขาย` : 'ยังไม่มียอดขาย'}
            </div>
          </div>
          <button type="button" onClick={()=>setShopExpModalOpen(true)}
            className="text-left glass-soft rounded-lg p-4 lg:p-5 hover-lift ring-1 ring-hairline transition-all hover:ring-primary/30">
            <div className="flex items-center justify-between mb-1">
              <div className="text-xs uppercase tracking-[1.5px] text-muted">ค่าใช้จ่ายร้านค้า</div>
              <Icon name="wallet" size={16} className="text-muted-soft"/>
            </div>
            <div className="font-display text-3xl lg:text-4xl tabular-nums leading-none mt-1">
              {shopExp.hasData
                ? <AnimatedNumber value={shopExp.total} format={fmtTHB}/>
                : <span className="text-muted-soft font-sans text-lg">— ยังไม่บันทึก —</span>}
            </div>
            <div className="text-xs text-muted-soft mt-1.5">
              {shopExp.hasData ? 'แตะเพื่อแก้ไข' : 'แตะเพื่อบันทึก'}
            </div>
          </button>
        </div>

        {/* ━━━━━━━━━━ DETAIL TABLE — collapsed by default ━━━━━━━━━━
            Power-user view of every line; default-closed keeps the
            overview-first feel. Moved above the revenue-flow card so
            cashiers chasing a specific bill see it first.            */}
        <details style={{ '--i': 2 }} className="card-cream overflow-hidden fade-in stagger group">
          <summary className="cursor-pointer list-none p-4 lg:p-5 border-b hairline flex items-center justify-between">
            <div className="font-display text-lg lg:text-xl flex items-center gap-2">
              <Icon name="receipt" size={18}/> รายละเอียดทุกรายการ
              <span className="text-xs text-muted-soft font-normal">· {filtered.length} แถว</span>
            </div>
            <Icon name="chevron-d" size={16} className="text-muted-soft transition-transform group-open:rotate-180"/>
          </summary>

          {/* Filters live inside the collapsible so they don't take vertical
              space until the user opens the table. */}
          <div className="p-4 lg:p-5 border-b hairline">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:gap-3">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted z-10"><Icon name="search" size={16} strokeWidth={2.25}/></span>
                <input className="input !pl-9 !py-2 !text-sm" placeholder="ค้นหาชื่อสินค้า" value={search} onChange={e=>setSearch(e.target.value)}/>
              </div>
              <select className="input !py-2 !text-sm" value={filterChannel} onChange={e=>setFilterChannel(e.target.value)}>
                <option value="">ทุกช่องทาง</option>
                {CHANNELS.map(c => <option key={c.v} value={c.v}>{c.label}</option>)}
              </select>
            </div>
          </div>

        {/* Desktop table */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface-cream-strong/95 backdrop-blur z-10">
              <tr className="text-xs uppercase tracking-wider text-muted">
                <th className="text-left px-4 py-2 font-medium">บิล</th>
                <th className="text-left px-2 py-2 font-medium">วันที่</th>
                <th className="text-left px-2 py-2 font-medium">สินค้า</th>
                <th className="text-left px-2 py-2 font-medium">ช่องทาง</th>
                <th className="text-right px-2 py-2 font-medium">จำนวน</th>
                <th className="text-right px-2 py-2 font-medium">ขาย</th>
                <th className="text-right px-2 py-2 font-medium">ทุน/หน่วย</th>
                <th className="text-right px-2 py-2 font-medium">ทุนรวม</th>
                <th className="text-right px-2 py-2 font-medium">กำไร</th>
                <th className="text-right px-4 py-2 font-medium">%</th>
              </tr>
            </thead>
            <tbody>
              {!loading && !pageRows.length && (
                <tr><td colSpan="10" className="text-center text-muted py-8">ไม่มีบิลในช่วงที่เลือก ลองขยายช่วงวันที่หรือเปลี่ยนตัวกรอง</td></tr>
              )}
              {pageRows.map((r, i) => {
                const pct = r.lineRevenue > 0 ? (r.profit / r.lineRevenue) * 100 : 0;
                return (
                  <tr key={`${r.sale_id}-${r.product_id || r.product_name}-${i}`} className="border-b hairline-soft hover:bg-surface-strong/40">
                    <td className="px-4 py-2 font-mono text-xs">#{r.sale_id}</td>
                    <td className="px-2 py-2 text-xs whitespace-nowrap">{fmtThaiDateShort(r.sale_date)}</td>
                    <td className="px-2 py-2">
                      <div className="truncate max-w-[260px]" title={r.product_name}>{r.product_name}</div>
                      {r.costSource==='fallback' && <span className="badge-pill !bg-warning/15 !text-[#8a6500] !text-xs mt-0.5">ทุนประมาณ</span>}
                    </td>
                    <td className="px-2 py-2"><span className="badge-pill !text-xs">{CHANNEL_LABELS[r.channel]||r.channel||'—'}</span></td>
                    <td className="px-2 py-2 text-right tabular-nums">{r.qty}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{fmtTHB(r.lineRevenue)}</td>
                    <td className="px-2 py-2 text-right tabular-nums text-muted">{fmtTHB(r.unitCost)}</td>
                    <td className="px-2 py-2 text-right tabular-nums text-muted">{fmtTHB(r.costTotal)}</td>
                    <td className={"px-2 py-2 text-right tabular-nums font-medium " + (r.profit>=0?"text-ink":"text-error")}>
                      <div>{r.profit>=0?'+':''}{fmtTHB(r.profit)}</div>
                      <div className="text-[11px] font-normal text-muted-soft">หลัง VAT {r.profit/1.07>=0?'+':''}{fmtTHB(r.profit/1.07)}</div>
                    </td>
                    <td className={"px-4 py-2 text-right tabular-nums text-xs " + (r.profit>=0?"text-muted":"text-error")}>
                      {pct.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="lg:hidden p-3 space-y-2">
          {!loading && !pageRows.length && <div className="text-center text-muted text-sm py-8">ไม่มีบิลในช่วงที่เลือก<br/>ลองขยายช่วงวันที่หรือเปลี่ยนตัวกรอง</div>}
          {pageRows.map((r,i) => {
            const pct = r.lineRevenue > 0 ? (r.profit / r.lineRevenue) * 100 : 0;
            // Phase 3.2: color-code margin so cashiers can scan profitability at a glance.
            // >30% green · 10–30% yellow · <10% (incl. negative) red.
            const marginCls = r.profit < 0 || pct < 10
              ? 'bg-error/15 text-error'
              : pct < 30
                ? 'bg-[#b45309]/15 text-[#92400e]'
                : 'bg-[#1f3d27]/12 text-[#1f3d27]';
            return (
              <div key={`${r.sale_id}-${r.product_id || r.product_name}-${i}`} className="glass-soft rounded-lg p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{r.product_name}</div>
                    <div className="text-xs text-muted mt-0.5">
                      #{r.sale_id} · {fmtThaiDateShort(r.sale_date)} · {CHANNEL_LABELS[r.channel]||r.channel||'—'}
                    </div>
                    {r.costSource==='fallback' && <span className="badge-pill !bg-warning/15 !text-[#8a6500] !text-xs mt-1">ทุนประมาณ</span>}
                  </div>
                  <div className={"text-right " + (r.profit>=0?"":"text-error")}>
                    <div className="font-display text-base tabular-nums">{r.profit>=0?'+':''}{fmtTHB(r.profit)}</div>
                    <div className="text-[11px] text-muted-soft tabular-nums mt-0.5">หลัง VAT {r.profit/1.07>=0?'+':''}{fmtTHB(r.profit/1.07)}</div>
                    <span className={"inline-block mt-0.5 px-1.5 py-0.5 rounded-full text-xs font-medium tabular-nums " + marginCls}>
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-2 text-xs">
                  <div><div className="text-muted-soft">จำนวน</div><div className="tabular-nums">{r.qty}</div></div>
                  <div><div className="text-muted-soft">ขาย</div><div className="tabular-nums">{fmtTHB(r.lineRevenue)}</div></div>
                  <div><div className="text-muted-soft">ทุน</div><div className="tabular-nums">{fmtTHB(r.costTotal)}</div></div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pagination */}
        {filtered.length > PAGE_SIZE && (
          <div className="p-3 border-t hairline flex items-center justify-between gap-2">
            <div className="text-xs text-muted">
              {(page-1)*PAGE_SIZE+1}–{Math.min(page*PAGE_SIZE, filtered.length)} จาก {filtered.length}
            </div>
            <div className="flex items-center gap-2">
              <button className="btn-ghost !py-1.5 !px-3 !min-h-0" disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}>
                <Icon name="chevron-r" size={14} className="rotate-180"/>
              </button>
              <span className="text-xs tabular-nums">{page} / {totalPages}</span>
              <button className="btn-ghost !py-1.5 !px-3 !min-h-0" disabled={page>=totalPages} onClick={()=>setPage(p=>Math.min(totalPages,p+1))}>
                <Icon name="chevron-r" size={14}/>
              </button>
            </div>
          </div>
        )}
        </details>

        {/* ━━━━━━━━━━ REVENUE FLOW — where the revenue went ━━━━━━━━━━
            Replaces the older waterfall SVG with a compact "allocation"
            view: one stacked bar (Revenue = 100%) split into cost +
            expenses + profit, then a tidy detail list underneath. Much
            denser + reads top-to-bottom like a P&L statement. */}
        <div style={{ '--i': 3 }} className="card-canvas p-5 lg:p-6 fade-in stagger">
          <div className="flex items-center justify-between mb-4">
            <div className="font-display text-lg lg:text-xl flex items-center gap-2">
              <Icon name="trend-up" size={18}/> ที่มาของกำไรสุทธิ
            </div>
            <span className="text-xs text-muted-soft">รายได้ถูกใช้ไปอย่างไร</span>
          </div>

          {agg.revenue > 0 ? (() => {
            const rev = agg.revenue;
            const costPct = Math.max(0, Math.min(100, (agg.cost / rev) * 100));
            const expPct  = shopExp.hasData
              ? Math.max(0, Math.min(100 - costPct, (shopExp.total / rev) * 100))
              : 0;
            // Lost goods slot — clamped against whatever the cost+exp segments
            // already consumed so the bar can never overflow 100%.
            const lostPct = lostGoods.total > 0
              ? Math.max(0, Math.min(100 - costPct - expPct, (lostGoods.total / rev) * 100))
              : 0;
            const isLoss = netRealProfit < 0;
            const profitPct = Math.max(0, 100 - costPct - expPct - lostPct);
            const margin = (netRealProfit / rev) * 100;
            // Inline row helper — keeps markup uniform across the 4 lines
            // (revenue / cost / expense / net) without pulling in a new component.
            const Row = ({ swatch, label, value, share, negative, accent, divider }) => (
              <div className={"flex items-center gap-3 " + (divider ? 'pt-3 mt-1 border-t hairline' : '')}>
                <span className="inline-block w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: swatch }}/>
                <div className="flex-1 min-w-0">
                  <div className={"text-sm " + (accent ? 'font-medium text-ink' : 'text-body')}>{label}</div>
                  <div className="mt-1 h-1.5 rounded-full glass-tube overflow-hidden">
                    <div className="h-full bar-grow-x rounded-full glass-tube-fill"
                      style={{ width: Math.min(100, Math.max(0, share)) + '%', background: swatch }}/>
                  </div>
                </div>
                <div className="text-right tabular-nums flex-shrink-0">
                  <div className={"text-sm " + (accent ? 'font-display text-lg leading-none' : '') + (accent && isLoss && negative === false ? ' text-error' : '')}>
                    {negative ? '−' : ''}{fmtTHB(Math.abs(value))}
                  </div>
                  <div className="text-[10px] text-muted-soft mt-0.5">
                    {share >= 0.05 ? share.toFixed(1) + '%' : '<0.1%'}
                  </div>
                </div>
              </div>
            );
            return (
              <>
                {/* Stacked allocation bar — Revenue (100%) split into cost / exp / profit */}
                <div className="mb-1.5 flex items-baseline justify-between text-xs text-muted-soft">
                  <span>ยอดขาย <span className="text-ink font-medium tabular-nums">{fmtTHB(rev)}</span></span>
                  <span className="tabular-nums">100%</span>
                </div>
                <div className="h-3 rounded-full glass-tube overflow-hidden flex">
                  <div className="h-full bar-grow-x glass-tube-fill" title={`ทุนขาย ${fmtTHB(agg.cost)}`}
                    style={{ width: costPct + '%', background: 'rgb(var(--c-primary))', '--grow-delay': '0ms' }}/>
                  {shopExp.hasData && (
                    <div className="h-full bar-grow-x glass-tube-fill" title={`ค่าใช้จ่ายร้านค้า ${fmtTHB(shopExp.total)}`}
                      style={{ width: expPct + '%', background: 'rgb(var(--c-warning))', '--grow-delay': '90ms' }}/>
                  )}
                  {lostGoods.total > 0 && (
                    <div className="h-full bar-grow-x glass-tube-fill" title={`ของหาย ${fmtTHB(lostGoods.total)}`}
                      style={{ width: lostPct + '%', background: 'color-mix(in srgb, rgb(var(--c-warning)) 82%, rgb(var(--c-error)))', '--grow-delay': '135ms' }}/>
                  )}
                  {!isLoss && (
                    <div className="h-full bar-grow-x glass-tube-fill" title={`กำไรสุทธิ ${fmtTHB(netRealProfit)}`}
                      style={{ width: profitPct + '%', background: 'rgb(var(--c-success))', '--grow-delay': '180ms' }}/>
                  )}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px]">
                  <div className="text-muted-soft inline-flex items-center gap-1">
                    อัตรากำไรสุทธิ{' '}
                    <span className={"font-medium tabular-nums " + (isLoss ? 'text-error' : 'text-[#1f3d27]')}>
                      {margin.toFixed(1)}%
                    </span>
                  </div>
                  {isLoss && (
                    <span className="text-error inline-flex items-center gap-1">
                      <Icon name="arrow-down" size={11}/> ขาดทุน {fmtTHB(Math.abs(netRealProfit))}
                    </span>
                  )}
                </div>

                {/* Detail list — same colours as the stacked bar so the eye
                    maps each segment to its number without a legend. */}
                <div className="mt-5 space-y-2.5">
                  <Row swatch="rgb(var(--c-muted))" label="ยอดขายรวม" value={rev} share={100}/>
                  <Row swatch="rgb(var(--c-primary))" label="ทุนขาย" value={agg.cost}
                    share={costPct} negative/>
                  {shopExp.hasData && (
                    <Row swatch="rgb(var(--c-warning))" label="ค่าใช้จ่ายร้านค้า" value={shopExp.total}
                      share={expPct} negative/>
                  )}
                  {lostGoods.total > 0 && (
                    <Row swatch="color-mix(in srgb, rgb(var(--c-warning)) 82%, rgb(var(--c-error)))"
                      label={`ของหาย / Loss · ${lostGoods.count} ใบ`}
                      value={lostGoods.total} share={lostPct} negative/>
                  )}
                  <Row
                    swatch={isLoss ? 'rgb(var(--c-error))' : 'rgb(var(--c-success))'}
                    label={(shopExp.hasData || lostGoods.total > 0) ? 'กำไรสุทธิจริง' : 'กำไรขั้นต้น'}
                    value={netRealProfit}
                    share={Math.abs(margin)}
                    negative={false}
                    accent
                    divider/>
                </div>

                {/* After-VAT footnote — sits BELOW the allocation list so the
                    100%-split bar above stays faithful (cost + exp + lost +
                    profit = 100%). VAT/หลัง-VAT shown as informational deltas. */}
                <div className="mt-4 pt-3 border-t hairline grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  <div>
                    <div className="text-muted-soft uppercase tracking-wider">VAT ที่ต้องจ่าย (COGS basis)</div>
                    <div className="tabular-nums font-medium text-ink mt-0.5">−{fmtTHB(vatPayableCogs)}</div>
                  </div>
                  <div>
                    <div className="text-muted-soft uppercase tracking-wider">กำไรขั้นต้นหลัง VAT 7%</div>
                    <div className="tabular-nums font-medium text-ink mt-0.5">{fmtTHB(grossProfitAfterVat)}</div>
                  </div>
                  <div>
                    <div className="text-muted-soft uppercase tracking-wider">กำไรสุทธิหลัง VAT</div>
                    <div className={"tabular-nums font-medium mt-0.5 " + (netRealProfitAfterVat >= 0 ? 'text-[#1f3d27]' : 'text-error')}>
                      {fmtTHB(netRealProfitAfterVat)}
                    </div>
                  </div>
                </div>
              </>
            );
          })() : (
            <div className="text-muted-soft text-sm py-6 text-center">ยังไม่มียอดขายในช่วงที่เลือก</div>
          )}
        </div>

        {/* ━━━━━━━━━━ SHOP EXPENSE BREAKDOWN — collapsible ━━━━━━━━━━ */}
        {shopExp.hasData && (
          <details style={{ '--i': 4 }} className="card-cream p-5 lg:p-6 fade-in stagger group">
            <summary className="cursor-pointer list-none flex items-center justify-between">
              <div className="font-display text-lg lg:text-xl flex items-center gap-2">
                <Icon name="wallet" size={18}/> ค่าใช้จ่ายร้านค้า · รายการ
                <span className="text-xs text-muted-soft font-normal">· {shopExp.breakdown.length} หมวด</span>
              </div>
              <Icon name="chevron-d" size={16} className="text-muted-soft transition-transform group-open:rotate-180"/>
            </summary>
            <div className="mt-3 space-y-2">
              {shopExp.breakdown.map(b => (
                <div key={b.key} className="flex items-center gap-3 py-1.5 border-b hairline-soft last:border-0">
                  <Icon name={b.icon} size={14} className="text-muted flex-shrink-0"/>
                  <div className="flex-1 min-w-0 text-sm truncate">
                    {b.label}
                    {b.isOther && <span className="ml-1.5 text-[10px] uppercase tracking-wider text-muted-soft">อื่นๆ</span>}
                  </div>
                  <div className="font-display text-base tabular-nums">{fmtTHB(b.amount)}</div>
                </div>
              ))}
              <div className="flex items-center gap-3 pt-2 mt-1 border-t hairline">
                <div className="flex-1 text-sm font-medium">รวมค่าใช้จ่ายร้านค้า</div>
                <div className="font-display text-xl tabular-nums">{fmtTHB(shopExp.total)}</div>
              </div>
              <button type="button" className="btn-secondary w-full !py-2 mt-2 !text-sm" onClick={()=>setShopExpModalOpen(true)}>
                <Icon name="edit" size={14}/> แก้ไขค่าใช้จ่าย
              </button>
            </div>
          </details>
        )}

        {/* ━━━━━━━━━━ LOST GOODS BREAKDOWN — collapsible ━━━━━━━━━━
            Surfaces refund-only returns (goods_returned=false) so the owner
            can see *where* inventory leakage is happening — typically a
            specific platform's logistics. Mirrors the shop-expense card so
            the visual rhythm of the page stays consistent. */}
        {lostGoods.total > 0 && (
          <details style={{ '--i': 4 }} className="card-cream p-5 lg:p-6 fade-in stagger group" open>
            <summary className="cursor-pointer list-none flex items-center justify-between">
              <div className="font-display text-lg lg:text-xl flex items-center gap-2 text-[#8a6500]">
                <Icon name="alert" size={18}/> ของหาย / Loss · เงินคืนอย่างเดียว
                <span className="text-xs text-muted-soft font-normal">· {lostGoods.count} ใบ</span>
              </div>
              <Icon name="chevron-d" size={16} className="text-muted-soft transition-transform group-open:rotate-180"/>
            </summary>
            <div className="mt-3 space-y-2">
              <div className="text-xs text-muted leading-relaxed pb-2">
                บิลที่ platform คืนเงินแต่สินค้าไม่ได้กลับมา (สินค้าหาย/ลูกค้าไม่ส่งคืน) —
                เงินออกจริงแต่ไม่มีของกลับเข้า inventory จึงคิดเป็น "ขาดทุน" แยกต่างหาก
              </div>
              {lostGoods.byChannel.map(b => (
                <div key={b.channel} className="flex items-center gap-3 py-1.5 border-b hairline-soft last:border-0">
                  <span className="badge-pill !text-xs flex-shrink-0">{CHANNEL_LABELS[b.channel] || b.channel}</span>
                  <div className="flex-1 min-w-0 text-xs text-muted-soft tabular-nums">{b.count} ใบ</div>
                  <div className="font-display text-base tabular-nums text-[#8a6500]">{fmtTHB(b.total)}</div>
                </div>
              ))}
              <div className="flex items-center gap-3 pt-2 mt-1 border-t hairline">
                <div className="flex-1 text-sm font-medium">รวมของหาย</div>
                <div className="font-display text-xl tabular-nums text-[#8a6500]">{fmtTHB(lostGoods.total)}</div>
              </div>
            </div>
          </details>
        )}

        {/* ━━━━━━━━━━ TOP 10 PROFIT — animated bars ━━━━━━━━━━ */}
        <div style={{ '--i': 5 }} className="card-canvas p-5 lg:p-6 fade-in stagger">
          <div className="flex items-center justify-between mb-3">
            <div className="font-display text-lg lg:text-xl flex items-center gap-2">
              <Icon name="trend-up" size={18}/> สินค้าทำกำไรสูงสุด
            </div>
            <span className="text-xs text-muted-soft">top {topProfit.length}</span>
          </div>
          {!topProfit.length ? (
            <div className="text-muted-soft text-sm py-6 text-center">ยังไม่มีข้อมูลในช่วงที่เลือก</div>
          ) : (
            <div className="space-y-2.5">
              {topProfit.map((p, i) => {
                const pct = (Math.abs(p.profit) / topProfitMax) * 100;
                const pos = p.profit >= 0;
                return (
                  <div key={(p.name||'') + i}>
                    <div className="flex items-baseline justify-between gap-2 mb-1">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="font-display text-sm text-muted-soft tabular-nums w-5">{i+1}</span>
                        <span className="text-sm truncate">{p.name}</span>
                        <span className="text-xs text-muted-soft whitespace-nowrap">· {p.qty} ชิ้น</span>
                      </div>
                      <span className={"text-sm font-medium tabular-nums flex-shrink-0 " + (pos ? "text-ink" : "text-error")}>
                        {pos?'+':''}{fmtTHB(p.profit)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full glass-tube overflow-hidden">
                      <div className="h-full rounded-full bar-grow-x glass-tube-fill"
                        style={{
                          width: `${Math.max(2, pct)}%`,
                          background: pos
                            ? 'linear-gradient(90deg, rgba(60,132,122,0.85), rgba(110,180,160,0.85))'
                            : 'linear-gradient(90deg, rgba(220,38,38,0.85), rgba(245,82,82,0.85))',
                          '--grow-delay': `${i*60}ms`,
                        }}/>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>
      </div>
    </div>

    <ShopExpensesModal
      open={shopExpModalOpen}
      onClose={()=>setShopExpModalOpen(false)}
      initialMonth={(dateRange.from || todayISO()).slice(0,7)}
      onChanged={()=>setShopExpReload(k=>k+1)}
    />
    </>
  );
}

/* =========================================================
   VAT VIEW — "ภ.พ.30"
   ---------------------------------------------------------
   Tax-period summary for a Thai VAT-registered shop.
   - Output VAT  = Σ grand_total × 7/107  (from sale_orders, active)
   - Input VAT   = Σ unit_price × qty × 7/107  (from receive_orders, active)
                   "สรรพากร" view → counts what was BOUGHT in the period
                   "COGS matching" → counts cost of items SOLD in the period
   - VAT payable = Output − Input
   - Net profit (after VAT) on items sold = (revenue − cost) / 1.07

   Also surfaces CSV export buttons that produce ภ.พ.30-style
   รายงานภาษีขาย and รายงานภาษีซื้อ tables (Excel-friendly UTF-8 BOM).
========================================================= */
function VatView({ embedded = false, dateRange: dateRangeProp, onDateRangeChange } = {}) {
  const { shop } = useShop();
  const toast = useToast();
  const today = todayISO();
  // Default = "เดือนนี้" (1st of current month → today). Matches the
  // typical ภ.พ.30 monthly filing window the cashier will be scrolling.
  // Controlled mode: when rendered inside <OverviewView/> the date picker
  // lives in the shared header next to the segment tabs, so the parent
  // passes the value+setter in. Standalone mode keeps internal state.
  const monStart = today.slice(0, 7) + '-01';
  const [internalRange, setInternalRange] = useState({ from: monStart, to: today });
  const dateRange = dateRangeProp ?? internalRange;
  const setDateRange = onDateRangeChange ?? setInternalRange;
  const [loading, setLoading] = useState(false);
  const [salesRows, setSalesRows]       = useState([]); // active sale_orders in range
  const [recvRows, setRecvRows]         = useState([]); // active receive_orders in range (with items joined)
  const [cogsRows, setCogsRows]         = useState([]); // sale_order_items in range (with snapshot cost_price)
  // Credit-note tables — return_orders (customer returns, reduces output VAT)
  // and supplier_claim_orders (returns TO supplier, reduces input VAT). Both
  // are required for an accurate ภ.พ.30 figure but were previously ignored.
  const [returnRows, setReturnRows]     = useState([]); // active return_orders in range
  const [claimRows, setClaimRows]       = useState([]); // active supplier_claim_orders in range
  const [voidedSalesRows, setVoidedSalesRows] = useState([]); // voided sales w/ tax_invoice_no (cancelled rows)
  const [stockRows, setStockRows]       = useState([]); // stock_movements in range (goods report)

  // ── Quick presets — covers the standard tax-filing windows ────────
  // Each computes (from, to) on the fly so a tab left open across midnight
  // still picks up "today" correctly when the user clicks a preset.
  const presets = useMemo(() => {
    const t = new Date(today + 'T00:00:00');
    const yyyy = t.getFullYear();
    const mm = t.getMonth(); // 0-indexed
    const startOf = (y, m, d=1) => `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const endOfMonth = (y, m) => {
      const d = new Date(y, m+1, 0).getDate();
      return startOf(y, m, d);
    };
    const lastMonthY = mm === 0 ? yyyy - 1 : yyyy;
    const lastMonthM = mm === 0 ? 11 : mm - 1;
    const qStart = Math.floor(mm / 3) * 3; // 0,3,6,9
    return [
      { k: 'this_month',  label: 'เดือนนี้',     from: startOf(yyyy, mm), to: today },
      { k: 'last_month',  label: 'เดือนที่แล้ว', from: startOf(lastMonthY, lastMonthM), to: endOfMonth(lastMonthY, lastMonthM) },
      { k: 'this_q',      label: 'ไตรมาสนี้',   from: startOf(yyyy, qStart), to: today },
      { k: 'this_year',   label: 'ปีนี้',         from: startOf(yyyy, 0), to: today },
      { k: 'last_year',   label: 'ปีที่แล้ว',     from: startOf(yyyy-1, 0), to: startOf(yyyy-1, 11, 31) },
    ];
  }, [today]);
  const activePreset = presets.find(p => p.from === dateRange.from && p.to === dateRange.to)?.k;

  // ── Loader ────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { from, to } = dateRange;
      try {
        // 1) Output side — sale_orders header (vat_amount may be NULL on
        //    legacy bills; we'll fall back to 7/107 in the renderer).
        const salesQ = fetchAll((fromIdx, toIdx) =>
          excludePendingTikTok(sb.from('sale_orders')
            .select('id, sale_date, channel, grand_total, vat_amount, vat_rate, tax_invoice_no, buyer_name, buyer_tax_id, buyer_address, buyer_branch'))
            .eq('status', 'active')
            .gte('sale_date', startOfDayBangkok(from))
            .lte('sale_date', endOfDayBangkok(to))
            .order('sale_date', { ascending: true })
            .range(fromIdx, toIdx)
        );
        // 1b) Voided sales that still carry a tax-invoice number — listed in
        //     the sales report as "ยกเลิก" (value 0) so the running invoice
        //     number sequence has no unexplained gaps for an RD audit.
        const voidedSalesQ = fetchAll((fromIdx, toIdx) =>
          excludePendingTikTok(sb.from('sale_orders')
            .select('id, sale_date, tax_invoice_no, buyer_name'))
            .eq('status', 'voided')
            .not('tax_invoice_no', 'is', null)
            .gte('sale_date', startOfDayBangkok(from))
            .lte('sale_date', endOfDayBangkok(to))
            .order('sale_date', { ascending: true })
            .range(fromIdx, toIdx)
        );
        // 2) Input side (สรรพากร) — receive_orders + items joined. We need
        //    items to compute total_value when the legacy header total_value
        //    column is null/zero, but for the standard report we just sum
        //    the header total_value & vat_amount.
        const recvQ = fetchAll((fromIdx, toIdx) =>
          sb.from('receive_orders')
            .select('id, receive_date, total_value, vat_amount, vat_rate, supplier_name, supplier_invoice_no, supplier_tax_id, supplier_branch')
            .is('voided_at', null)
            .gte('receive_date', startOfDayBangkok(from))
            .lte('receive_date', endOfDayBangkok(to))
            .order('receive_date', { ascending: true })
            .range(fromIdx, toIdx)
        );
        // 2a) Credit notes — customer returns (output-side) and supplier
        //     claims (input-side). These reduce the corresponding VAT
        //     totals when filing ภ.พ.30. return_orders has no vat_rate /
        //     vat_amount columns (the form never collected them) so we
        //     extract 7/107 from total_value at render time. claim_orders
        //     does have vat_amount/vat_rate (uses same RPC as receive).
        const returnQ = fetchAll((fromIdx, toIdx) =>
          sb.from('return_orders')
            .select('id, return_date, channel, total_value, original_sale_order_id, return_reason, goods_returned, credit_note_no')
            .is('voided_at', null)
            .gte('return_date', startOfDayBangkok(from))
            .lte('return_date', endOfDayBangkok(to))
            .order('return_date', { ascending: true })
            .range(fromIdx, toIdx)
        );
        const claimQ = fetchAll((fromIdx, toIdx) =>
          sb.from('supplier_claim_orders')
            .select('id, claim_date, total_value, vat_amount, vat_rate, supplier_name, supplier_invoice_no, claim_reason')
            .is('voided_at', null)
            .gte('claim_date', startOfDayBangkok(from))
            .lte('claim_date', endOfDayBangkok(to))
            .order('claim_date', { ascending: true })
            .range(fromIdx, toIdx)
        );
        const [salesRes, voidedSalesRes, recvRes, returnRes, claimRes] = await Promise.all([salesQ, voidedSalesQ, recvQ, returnQ, claimQ]);
        const sales = salesRes.data || [];
        const voidedSales = voidedSalesRes.data || [];
        const recvs = recvRes.data || [];
        const rets  = returnRes.data || [];
        const clms  = claimRes.data || [];

        // 3) COGS matching — pull line items for the sales we just got and
        //    use the authoritative cost_price snapshot.
        let cogs = [];
        if (sales.length) {
          const ids = sales.map(s => s.id);
          for (let i = 0; i < ids.length; i += 500) {
            const chunk = ids.slice(i, i + 500);
            const { data: items } = await fetchAll((fromIdx, toIdx) =>
              sb.from('sale_order_items')
                .select('sale_order_id, product_id, product_name, quantity, cost_price')
                .in('sale_order_id', chunk)
                .range(fromIdx, toIdx)
            );
            cogs.push(...(items || []));
          }
        }

        // 4) Goods & raw-materials ledger (ม.87(3)) — every stock movement in
        //    the period, plus the opening balance carried in via balance_after.
        const stockQ = fetchAll((fromIdx, toIdx) =>
          sb.from('stock_movements')
            .select('id, product_id, qty_delta, balance_after, reason, ref_table, ref_id, created_at')
            .gte('created_at', startOfDayBangkok(from))
            .lte('created_at', endOfDayBangkok(to))
            .order('product_id', { ascending: true })
            .order('id', { ascending: true })
            .range(fromIdx, toIdx)
        );
        const stockRes = await stockQ;
        const stock = stockRes.data || [];
        // attach product names for the moved products
        const movedPids = [...new Set(stock.map(s => s.product_id).filter(Boolean))];
        const nameMap = {};
        for (let i = 0; i < movedPids.length; i += 500) {
          const chunk = movedPids.slice(i, i + 500);
          const { data: prods } = await sb.from('products').select('id, name, barcode').in('id', chunk);
          (prods || []).forEach(p => { nameMap[p.id] = p; });
        }
        const stockWithNames = stock.map(s => ({
          ...s,
          product_name: nameMap[s.product_id]?.name || `#${s.product_id}`,
          barcode: nameMap[s.product_id]?.barcode || '',
        }));

        if (cancelled) return;
        setSalesRows(sales);
        setVoidedSalesRows(voidedSales);
        setRecvRows(recvs);
        setCogsRows(cogs);
        setReturnRows(rets);
        setClaimRows(clms);
        setStockRows(stockWithNames);
      } catch (e) {
        console.error('VAT load failed', e);
        if (!cancelled) toast.push('โหลด VAT ไม่สำเร็จ', 'error');
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [dateRange.from, dateRange.to]);

  // ── Aggregations (src/lib/vat-report.js) ────────────────────────
  const {
    outputTotalGross, outputTotalVat, outputByChannel,
    inputTotalGross, inputTotalVat, inputBySupplier,
    cogsTotalGross, cogsTotalVat,
    returnTotalGross, returnTotalVat,
    claimTotalGross, claimTotalVat,
    outputTotalVatNet, outputTotalGrossNet,
    inputTotalVatNet, inputTotalGrossNet,
    vatPayable, vatPayableCogs, grossProfit, netProfitAfterVat,
  } = useMemo(
    () => computeVatAggregates({ salesRows, recvRows, returnRows, claimRows, cogsRows }),
    [salesRows, recvRows, returnRows, claimRows, cogsRows],
  );

  const compliance = useMemo(
    () => computeCompliance(salesRows, recvRows),
    [salesRows, recvRows],
  );
  const complianceTotalIssues =
    compliance.salesNoTaxInvoice.count +
    compliance.recvNoSupplierTaxId.count +
    compliance.recvNoInvoiceNo.count;

  // ── CSV exports — ภ.พ.30 standard layout ──────────────────────────
  const fmtThaiDDMMYYYY = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = d.getFullYear() + 543; // Buddhist Era for tax filings
    return `${dd}/${mm}/${yy}`;
  };
  // 2-decimals number, no thousands separator (Excel parses cleanly).
  const num = (n) => (roundMoney(n) || 0).toFixed(2);

  const csvHeader = (title) => [
    [title + ' (สำหรับยื่น ภ.พ.30)'],
    [`ผู้ประกอบการ: ${shop?.shop_name || 'TIMES'}`,
     `เลขประจำตัวผู้เสียภาษี: ${shop?.shop_tax_id || ''}`],
    [`ที่อยู่: ${shop?.shop_address || ''}`],
    [`ช่วงวันที่: ${fmtThaiDDMMYYYY(dateRange.from)} ถึง ${fmtThaiDDMMYYYY(dateRange.to)}`],
    [],
  ];
  const exportSalesCsv = () => {
    if (!salesRows.length) { toast.push('ไม่มีรายการขายในช่วงนี้', 'info'); return; }
    const headerCols = [
      'ลำดับที่',
      'วัน เดือน ปี',
      'เลขที่ใบกำกับภาษี',
      'ชื่อผู้ซื้อสินค้า/ผู้รับบริการ',
      'เลขประจำตัวผู้เสียภาษีของผู้ซื้อ',
      'สำนักงาน/สาขา',
      'มูลค่าสินค้า/บริการ',
      'จำนวนเงินภาษีมูลค่าเพิ่ม',
    ];
    const dataRows = salesRows.map((r, i) => {
      const g = Number(r.grand_total) || 0;
      const vAmt = vatFromGross(g, r.vat_amount, r.vat_rate);
      const exVat = g - vAmt;
      return [
        i + 1,
        fmtThaiDDMMYYYY(r.sale_date),
        r.tax_invoice_no || `#${r.id} (ไม่มีเลขใบกำกับ)`,
        r.buyer_name || 'ลูกค้าทั่วไป',
        r.buyer_tax_id || '',
        r.buyer_branch || 'สำนักงานใหญ่',
        num(exVat),
        num(vAmt),
      ];
    });
    // Cancelled tax invoices (บิลยกเลิก) — listed with value 0 so the running
    // invoice-number sequence is unbroken for an RD audit.
    const cancelledRows = voidedSalesRows.map((r, i) => [
      salesRows.length + i + 1,
      fmtThaiDDMMYYYY(r.sale_date),
      r.tax_invoice_no,
      `(ยกเลิก) ${r.buyer_name || ''}`.trim(),
      '',
      '',
      '0.00',
      '0.00',
    ]);
    // Credit notes (ใบลดหนี้) — customer returns are listed AFTER sales
    // with negative VAT/value so the running total nets out correctly.
    const creditRows = returnRows.map((r, i) => {
      const g = Number(r.total_value) || 0;
      const vAmt = returnVatFromGross(g);
      const exVat = g - vAmt;
      return [
        salesRows.length + i + 1,
        fmtThaiDDMMYYYY(r.return_date),
        salesCreditNoteLabel(r),
        '— รับคืนจากลูกค้า —',
        '',
        'สำนักงานใหญ่',
        num(-exVat),
        num(-vAmt),
      ];
    });
    const subtotalSales = ['', '', '', '', '', 'รวมยอดขาย', num(outputTotalGross - outputTotalVat), num(outputTotalVat)];
    const subtotalCredit = returnRows.length
      ? ['', '', '', '', '', 'หัก ใบลดหนี้ (รับคืน)', num(-(returnTotalGross - returnTotalVat)), num(-returnTotalVat)]
      : null;
    const totals = ['', '', '', '', '', 'คงเหลือ (ยื่นจริง)', num(outputTotalGrossNet - outputTotalVatNet), num(outputTotalVatNet)];
    downloadStructuredCsv(
      `รายงานภาษีขาย_${dateRange.from}_to_${dateRange.to}.csv`,
      [
        ...csvHeader('รายงานภาษีขาย'),
        headerCols,
        ...dataRows,
        ...(cancelledRows.length ? [[], ['', '', '— ใบกำกับภาษีที่ยกเลิก —'], ...cancelledRows] : []),
        ...(creditRows.length ? [[], ['', '', '— ใบลดหนี้ขาย (รับคืนจากลูกค้า) —'], ...creditRows] : []),
        [],
        subtotalSales,
        ...(subtotalCredit ? [subtotalCredit] : []),
        totals,
      ],
    );
  };
  const exportPurchasesCsv = () => {
    if (!recvRows.length) { toast.push('ไม่มีรายการซื้อในช่วงนี้', 'info'); return; }
    const headerCols = [
      'ลำดับที่',
      'วัน เดือน ปี',
      'เลขที่ใบกำกับภาษี',
      'ชื่อผู้ขาย/ผู้ให้บริการ',
      'เลขประจำตัวผู้เสียภาษีของผู้ขาย',
      'สำนักงาน/สาขา',
      'มูลค่าสินค้า/บริการ',
      'จำนวนเงินภาษีมูลค่าเพิ่ม',
    ];
    const dataRows = recvRows.map((r, i) => {
      const g = Number(r.total_value) || 0;
      const vAmt = inputVatFromGross(g, r.vat_amount);
      const exVat = g - vAmt;
      return [
        i + 1,
        fmtThaiDDMMYYYY(r.receive_date),
        r.supplier_invoice_no || `#${r.id} (ไม่มีเลขใบกำกับ)`,
        r.supplier_name || '',
        r.supplier_tax_id || '',
        r.supplier_branch || 'สำนักงานใหญ่',
        num(exVat),
        num(vAmt),
      ];
    });
    // Credit notes (ใบลดหนี้) — supplier claims (returns TO supplier).
    const creditRows = claimRows.map((r, i) => {
      const g = Number(r.total_value) || 0;
      const vAmt = inputVatFromGross(g, r.vat_amount);
      const exVat = g - vAmt;
      return [
        recvRows.length + i + 1,
        fmtThaiDDMMYYYY(r.claim_date),
        `(ใบลดหนี้) CL#${r.id}`,
        r.supplier_name || '— ส่งคืนซัพพลายเออร์ —',
        '',
        'สำนักงานใหญ่',
        num(-exVat),
        num(-vAmt),
      ];
    });
    const subtotalRecv = ['', '', '', '', '', 'รวมยอดซื้อ', num(inputTotalGross - inputTotalVat), num(inputTotalVat)];
    const subtotalClaim = claimRows.length
      ? ['', '', '', '', '', 'หัก ใบลดหนี้ (ส่งคืน)', num(-(claimTotalGross - claimTotalVat)), num(-claimTotalVat)]
      : null;
    const totals = ['', '', '', '', '', 'คงเหลือ (ยื่นจริง)', num(inputTotalGrossNet - inputTotalVatNet), num(inputTotalVatNet)];
    downloadStructuredCsv(
      `รายงานภาษีซื้อ_${dateRange.from}_to_${dateRange.to}.csv`,
      [
        ...csvHeader('รายงานภาษีซื้อ'),
        headerCols,
        ...dataRows,
        ...(creditRows.length ? [[], ['', '', '— ใบลดหนี้ซื้อ (ส่งคืนซัพพลายเออร์) —'], ...creditRows] : []),
        [],
        subtotalRecv,
        ...(subtotalClaim ? [subtotalClaim] : []),
        totals,
      ],
    );
  };
  // รายงานสินค้าและวัตถุดิบ (ม.87(3)) — per-product movement ledger with a
  // running balance. Opening balance for each product = (balance_after of its
  // first movement in the period) − (that movement's qty_delta).
  const STOCK_REASON_TH = {
    sale: 'ขายออก', sale_void: 'ยกเลิกการขาย', sale_edit: 'แก้ไขการขาย',
    receive: 'รับเข้า', receive_void: 'ยกเลิกรับเข้า',
    return_in: 'รับคืนจากลูกค้า', return_void: 'ยกเลิกรับคืน',
    manual_adjust: 'ปรับสต็อก (มือ)', stock_reconcile: 'ปรับสต็อก TikTok', initial: 'ยอดยกมา',
    supplier_claim: 'ส่งคืนผู้ขาย', supplier_claim_void: 'ยกเลิกส่งคืน',
  };
  const exportGoodsCsv = () => {
    if (!stockRows.length) { toast.push('ไม่มีความเคลื่อนไหวสินค้าในช่วงนี้', 'info'); return; }
    // group movements by product, preserving the id-ascending order
    const byProduct = {};
    stockRows.forEach(s => { (byProduct[s.product_id] ||= []).push(s); });
    const headerCols = ['ลำดับ', 'วัน เดือน ปี', 'เอกสารอ้างอิง', 'รายการ', 'รับ', 'จ่าย', 'คงเหลือ'];
    const rows = [];
    let n = 0;
    Object.keys(byProduct).forEach(pid => {
      const moves = byProduct[pid];
      const first = moves[0];
      const opening = (Number(first.balance_after) || 0) - (Number(first.qty_delta) || 0);
      rows.push([]);
      rows.push([`สินค้า: ${first.product_name}${first.barcode ? ` (${first.barcode})` : ''}`]);
      rows.push(headerCols);
      rows.push(['', '', '', 'ยอดยกมา', '', '', opening]);
      moves.forEach(m => {
        n += 1;
        const qty = Number(m.qty_delta) || 0;
        rows.push([
          n,
          fmtThaiDDMMYYYY(m.created_at),
          m.ref_table ? `${m.ref_table}#${m.ref_id}` : '',
          STOCK_REASON_TH[m.reason] || m.reason,
          qty > 0 ? qty : '',
          qty < 0 ? -qty : '',
          Number(m.balance_after) || 0,
        ]);
      });
    });
    downloadStructuredCsv(
      `รายงานสินค้าและวัตถุดิบ_${dateRange.from}_to_${dateRange.to}.csv`,
      [...csvHeader('รายงานสินค้าและวัตถุดิบ'), ...rows],
    );
  };

  const exportBoth = () => {
    if (salesRows.length) exportSalesCsv();
    // Stagger the second download slightly so the browser doesn't
    // collapse them into one click event (Safari ignores rapid-fire
    // anchor clicks otherwise).
    if (recvRows.length) setTimeout(exportPurchasesCsv, 250);
  };

  const rangeLabel = dateRange.from === dateRange.to
    ? fmtThaiDateShort(dateRange.from)
    : fmtThaiRange(dateRange.from, dateRange.to);

  return (
    <div className="space-y-4 lg:space-y-6">
      {!embedded && (
        <header className="hidden lg:flex px-10 pt-8 pb-6 items-end justify-between border-b hairline">
          <div>
            <h1 className="font-display text-5xl leading-tight text-ink">ภาษีมูลค่าเพิ่ม (ภ.พ.30)</h1>
          </div>
          <div className="flex items-center gap-3 pb-1">
            <DatePicker mode="range" value={dateRange} onChange={setDateRange} placeholder="เลือกช่วงวันที่" className="w-64"/>
            {loading && <span className="spinner text-muted"/>}
          </div>
        </header>
      )}

      <div key={`${dateRange.from}_${dateRange.to}`}
           className="px-4 lg:px-10 pb-8 cascade space-y-4 lg:space-y-6">

        {/* Quick presets. The free-form DatePicker lives in the shared
            OverviewView header (controlled mode) or in VatView's own
            standalone header above, so we don't duplicate it here. */}
        <div style={{ '--i': 0 }} className="fade-in stagger">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex glass-soft rounded-xl p-1 shadow-sm flex-wrap">
              {presets.map(p => {
                const isActive = activePreset === p.k;
                return (
                  <button key={p.k} type="button"
                    onClick={() => setDateRange({ from: p.from, to: p.to })}
                    className={
                      "px-3 py-1.5 rounded-lg text-xs font-medium transition-all " +
                      (isActive
                        ? "bg-surface-strong text-ink shadow-sm ring-1 ring-hairline"
                        : "text-muted hover:text-ink hover:bg-surface-strong/40")
                    }>
                    {p.label}
                  </button>
                );
              })}
            </div>
            <div className="text-xs text-muted-soft tabular-nums ml-auto flex items-center gap-2">
              {loading && <span className="spinner text-muted"/>}
              <span>{rangeLabel}</span>
            </div>
          </div>
        </div>

        {/* Shop tax-id warning — visible only when the shop hasn't entered
            its own tax ID in AppSettings. Without it the user can't
            actually file ภ.พ.30 even though the numbers below are valid. */}
        {!shop?.shop_tax_id && (
          <div className="rounded-xl border border-amber-400/60 bg-amber-50/80 dark:bg-amber-900/30 dark:border-amber-700/50 p-3 lg:p-4 flex items-start gap-3 fade-in stagger" style={{ '--i': 0 }}>
            <Icon name="alert" size={18} className="text-amber-700 dark:text-amber-300 mt-0.5 flex-shrink-0"/>
            <div className="flex-1 min-w-0 text-sm">
              <div className="font-medium text-amber-900 dark:text-amber-100">ร้านยังไม่ได้ตั้งเลขประจำตัวผู้เสียภาษี</div>
              <div className="text-amber-800 dark:text-amber-200/80 text-xs mt-0.5 leading-snug">
                รายงานนี้ใช้ภายในเท่านั้น — ยังไม่สามารถใช้ยื่น ภ.พ.30 ได้จนกว่าจะกรอกข้อมูลในตั้งค่าร้าน
              </div>
            </div>
          </div>
        )}

        {/* HERO — VAT payable */}
        <div style={{ '--i': 1 }} className="card-hero-mesh p-5 lg:p-7 fade-in stagger hover-lift relative">
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-center">
            <div className="lg:col-span-7">
              <div className="text-xs uppercase tracking-[1.5px] text-muted mb-1.5">VAT ที่ต้องจ่ายสรรพากร (ภ.พ.30)</div>
              <div className={"font-display text-5xl lg:text-6xl tabular-nums leading-none " + (vatPayable >= 0 ? "text-ink" : "text-emerald-700 dark:text-emerald-400")}>
                {vatPayable >= 0 ? fmtTHB(vatPayable) : `${fmtTHB(Math.abs(vatPayable))} (ขอคืนภาษี)`}
              </div>
              <div className="mt-2 text-sm text-muted">
                ภาษีขาย <span className="font-medium text-ink tabular-nums">{fmtTHB(outputTotalVatNet)}</span>
                <span className="mx-2">−</span>
                ภาษีซื้อ <span className="font-medium text-ink tabular-nums">{fmtTHB(inputTotalVatNet)}</span>
              </div>
              {(returnTotalVat > 0 || claimTotalVat > 0) && (
                <div className="mt-1 text-xs text-muted-soft leading-snug">
                  {returnTotalVat > 0 && <>หัก ใบลดหนี้ขาย <span className="tabular-nums">{fmtTHB(returnTotalVat)}</span> ({returnRows.length} ใบ)</>}
                  {returnTotalVat > 0 && claimTotalVat > 0 && <span className="mx-1.5">·</span>}
                  {claimTotalVat > 0 && <>หัก ใบลดหนี้ซื้อ <span className="tabular-nums">{fmtTHB(claimTotalVat)}</span> ({claimRows.length} ใบ)</>}
                </div>
              )}
            </div>
            <div className="lg:col-span-5 flex flex-col gap-2 lg:items-end">
              <button type="button" className="btn-primary !py-2.5 !px-4 !text-sm w-full lg:w-auto"
                onClick={exportBoth} disabled={loading || (!salesRows.length && !recvRows.length)}>
                <Icon name="file" size={14}/> ดาวน์โหลดทั้งสองรายงาน (CSV)
              </button>
              <div className="flex gap-2 w-full lg:w-auto">
                <button type="button" className="btn-secondary !py-2 !px-3 !text-xs flex-1 lg:flex-initial"
                  onClick={exportSalesCsv} disabled={loading || !salesRows.length}>
                  <Icon name="file" size={12}/> ภาษีขาย
                </button>
                <button type="button" className="btn-secondary !py-2 !px-3 !text-xs flex-1 lg:flex-initial"
                  onClick={exportPurchasesCsv} disabled={loading || !recvRows.length}>
                  <Icon name="file" size={12}/> ภาษีซื้อ
                </button>
                <button type="button" className="btn-secondary !py-2 !px-3 !text-xs flex-1 lg:flex-initial"
                  onClick={exportGoodsCsv} disabled={loading || !stockRows.length}
                  title="รายงานสินค้าและวัตถุดิบ (ม.87(3))">
                  <Icon name="file" size={12}/> สินค้า
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* KPI ROW — 3 cards */}
        <div style={{ '--i': 2 }} className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:gap-4 fade-in stagger">
          <div className="card-canvas p-4 lg:p-5 hover-lift">
            <div className="text-xs uppercase tracking-[1.5px] text-muted">ภาษีขาย (Output VAT)</div>
            <div className="font-display text-3xl tabular-nums mt-1">{fmtTHB(outputTotalVatNet)}</div>
            <div className="text-xs text-muted-soft mt-1.5">
              {salesRows.length} บิล · ยอดรวม (รวม VAT) {fmtTHB(outputTotalGrossNet)}
              {returnRows.length > 0 && <> · หักใบลดหนี้ {returnRows.length} ใบ</>}
            </div>
          </div>
          <div className="card-canvas p-4 lg:p-5 hover-lift">
            <div className="text-xs uppercase tracking-[1.5px] text-muted">ภาษีซื้อ — สรรพากร</div>
            <div className="font-display text-3xl tabular-nums mt-1">{fmtTHB(inputTotalVatNet)}</div>
            <div className="text-xs text-muted-soft mt-1.5 leading-snug">
              {recvRows.length} ใบกำกับซื้อในช่วง · ยอดรวม {fmtTHB(inputTotalGrossNet)}
              {claimRows.length > 0 && <> · หักใบลดหนี้ {claimRows.length} ใบ</>}
              <div className="opacity-80">นับตามวันที่ใบ — ไม่ผูกกับสินค้าที่ขายในช่วงนี้</div>
            </div>
          </div>
          <div className="card-cream p-4 lg:p-5 hover-lift">
            <div className="text-xs uppercase tracking-[1.5px] text-muted">ภาษีซื้อ — COGS matching</div>
            <div className="font-display text-3xl tabular-nums mt-1">{fmtTHB(cogsTotalVat)}</div>
            <div className="text-xs text-muted-soft mt-1.5 leading-snug">
              ค่าประมาณจาก<strong>ต้นทุนสินค้าที่ขายไป</strong>ในช่วงนี้
              <div className="opacity-80">ใช้คู่กับ P&L · ระบบไม่มี serial tracking</div>
            </div>
          </div>
        </div>

        {/* Compliance check — bills that can't actually be filed even
            though they're counted in the totals above. */}
        {complianceTotalIssues > 0 && (
          <div style={{ '--i': 2.5 }} className="card-canvas p-4 lg:p-5 fade-in stagger border-l-4 border-amber-400 dark:border-amber-500">
            <div className="font-display text-base lg:text-lg mb-2 flex items-center gap-2">
              <Icon name="alert" size={16} className="text-amber-700 dark:text-amber-300"/>
              ตรวจสอบความครบถ้วนสำหรับยื่นภาษี
              <span className="text-xs font-normal text-muted-soft ml-auto tabular-nums">{complianceTotalIssues} รายการที่ต้องตรวจ</span>
            </div>
            <div className="space-y-2 text-sm">
              {compliance.salesNoTaxInvoice.count > 0 && (
                <div className="flex items-start justify-between gap-3 py-1.5 border-b hairline">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-ink">บิลขายที่ไม่มีเลขใบกำกับภาษี</div>
                    <div className="text-xs text-muted-soft leading-snug">
                      ผู้จด VAT ต้องออกใบกำกับทุกบิล — บิลที่ขาดอาจตกหล่นจากการยื่น
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="font-medium tabular-nums">{compliance.salesNoTaxInvoice.count} ใบ</div>
                    <div className="text-xs text-muted-soft tabular-nums">VAT {fmtTHB(compliance.salesNoTaxInvoice.vat)}</div>
                  </div>
                </div>
              )}
              {compliance.recvNoSupplierTaxId.count > 0 && (
                <div className="flex items-start justify-between gap-3 py-1.5 border-b hairline">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-ink">บิลซื้อที่ไม่มีเลขผู้เสียภาษีของผู้ขาย</div>
                    <div className="text-xs text-muted-soft leading-snug">
                      <strong>ขอเครดิตคืนไม่ได้</strong> — แต่ระบบยังนับให้ในผลรวม
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="font-medium tabular-nums">{compliance.recvNoSupplierTaxId.count} ใบ</div>
                    <div className="text-xs text-muted-soft tabular-nums">VAT {fmtTHB(compliance.recvNoSupplierTaxId.vat)}</div>
                  </div>
                </div>
              )}
              {compliance.recvNoInvoiceNo.count > 0 && (
                <div className="flex items-start justify-between gap-3 py-1.5">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-ink">บิลซื้อที่ไม่มีเลขใบกำกับ</div>
                    <div className="text-xs text-muted-soft leading-snug">
                      รายงานจะใช้เลข placeholder (#id) — ควรเพิ่มเลขจริงเพื่อความถูกต้อง
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="font-medium tabular-nums">{compliance.recvNoInvoiceNo.count} ใบ</div>
                    <div className="text-xs text-muted-soft tabular-nums">VAT {fmtTHB(compliance.recvNoInvoiceNo.vat)}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* P&L summary — accounting view (after VAT) + 2-basis comparison */}
        <div style={{ '--i': 3 }} className="card-canvas p-4 lg:p-5 fade-in stagger">
          <div className="font-display text-lg lg:text-xl mb-3 flex items-center gap-2">
            <Icon name="trend-up" size={18}/> สรุปกำไรหลังหัก VAT (COGS basis)
          </div>
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between"><span className="text-muted">รายได้สุทธิ (รวม VAT, หักการคืน)</span><span className="tabular-nums">{fmtTHB(outputTotalGrossNet)}</span></div>
            <div className="flex justify-between"><span className="text-muted">ต้นทุนสินค้าที่ขาย (รวม VAT)</span><span className="tabular-nums">{fmtTHB(cogsTotalGross)}</span></div>
            <div className="flex justify-between border-t hairline pt-1.5"><span className="text-muted">กำไรขั้นต้น (ก่อนหัก VAT)</span><span className="tabular-nums">{fmtTHB(grossProfit)}</span></div>
            <div className="flex justify-between text-muted-soft"><span>VAT ที่ต้องจ่าย (COGS basis)</span><span className="tabular-nums">{fmtTHB(vatPayableCogs)}</span></div>
            <div className="flex justify-between font-display text-lg pt-1.5 border-t-2 border-ink/10">
              <span>กำไรหลังหัก VAT 7%</span>
              <span className={"tabular-nums " + (netProfitAfterVat >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-error")}>{fmtTHB(netProfitAfterVat)}</span>
            </div>
            <div className="text-[11px] text-muted-soft mt-1 leading-snug">
              สูตร: (รายได้ − ต้นทุน) ÷ 1.07 — เทียบเท่ากับการหัก VAT ขายแล้วลบ VAT ซื้อตามต้นทุนจริง
            </div>
          </div>

          {/* 2-basis comparison — shows why ภ.พ.30 (cash-flow timing) and
              the COGS-matched accounting figure can differ in any given
              period. Educational, not actionable. */}
          {(Math.abs(vatPayable - vatPayableCogs) > 0.5) && (
            <div className="mt-4 pt-3 border-t hairline">
              <div className="text-xs font-medium text-muted mb-1.5">เปรียบเทียบ VAT 2 มุมมอง</div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-canvas dark:bg-canvas/50 p-2.5">
                  <div className="text-[11px] text-muted-soft uppercase tracking-wide">สรรพากร (ภ.พ.30)</div>
                  <div className="font-display tabular-nums text-base mt-0.5">{fmtTHB(vatPayable)}</div>
                  <div className="text-[10px] text-muted-soft leading-snug mt-0.5">นับ VAT ตามวันที่ใบกำกับ — ใช้ยื่นกรมสรรพากร</div>
                </div>
                <div className="rounded-lg bg-canvas dark:bg-canvas/50 p-2.5">
                  <div className="text-[11px] text-muted-soft uppercase tracking-wide">บัญชี (COGS)</div>
                  <div className="font-display tabular-nums text-base mt-0.5">{fmtTHB(vatPayableCogs)}</div>
                  <div className="text-[10px] text-muted-soft leading-snug mt-0.5">นับ VAT ของสินค้าที่ขายไปจริง — สะท้อนกำไรช่วงนี้</div>
                </div>
              </div>
              <div className="text-[11px] text-muted-soft mt-2 leading-snug">
                ผลต่าง <span className="tabular-nums">{fmtTHB(Math.abs(vatPayable - vatPayableCogs))}</span> เกิดจากเวลาที่ต่างกันระหว่างวันรับสินค้าและวันที่ขาย — ในระยะยาวจะเฉลี่ยกัน
              </div>
            </div>
          )}
        </div>

        {/* Channel breakdown */}
        <div style={{ '--i': 4 }} className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4 fade-in stagger">
          <div className="card-canvas p-4 lg:p-5">
            <div className="font-display text-base mb-2 flex items-center gap-2">
              <Icon name="store" size={16}/> ภาษีขายแยกตามช่องทาง
            </div>
            {!outputByChannel.length ? (
              <div className="text-muted-soft text-sm py-4 text-center">ไม่มียอดขายในช่วงนี้</div>
            ) : (
              <div className="space-y-1.5">
                {outputByChannel.map(c => (
                  <div key={c.channel} className="flex items-center justify-between text-sm gap-2">
                    <span className="text-ink">{CHANNEL_LABELS[c.channel] || c.channel}</span>
                    <span className="text-muted-soft text-xs flex-1 text-right">{c.count} บิล · {fmtTHB(c.gross)}</span>
                    <span className="tabular-nums font-medium w-24 text-right">{fmtTHB(c.vat)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="card-canvas p-4 lg:p-5">
            <div className="font-display text-base mb-2 flex items-center gap-2">
              <Icon name="package" size={16}/> ภาษีซื้อแยกตามผู้ขาย
            </div>
            {!inputBySupplier.length ? (
              <div className="text-muted-soft text-sm py-4 text-center">ไม่มีบิลซื้อในช่วงนี้</div>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {inputBySupplier.map(s => (
                  <div key={s.supplier} className="flex items-center justify-between text-sm gap-2">
                    <span className="text-ink truncate flex-1 min-w-0">{s.supplier}</span>
                    <span className="text-muted-soft text-xs flex-shrink-0">{s.count} ใบ · {fmtTHB(s.gross)}</span>
                    <span className="tabular-nums font-medium w-24 text-right flex-shrink-0">{fmtTHB(s.vat)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {!loading && !salesRows.length && !recvRows.length && (
          <div className="card-canvas p-8 text-center text-muted-soft">
            <Icon name="receipt" size={28} className="mx-auto mb-2 opacity-60"/>
            <div>ไม่มีรายการขายหรือซื้อในช่วงที่เลือก — ลองขยายช่วงวันที่</div>
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================================
   ANOMALIES VIEW — "รายการผิดพลาด"
   ---------------------------------------------------------
   Scans active sales in the chosen range and surfaces lines /
   bills that look like data-entry mistakes:
     • price ≥ 2× variance within the same product / model
     • qty outliers (≥ 5× median per product)
     • duplicate bills (same total + channel within 5 min)
     • discount-too-deep bills (≤ 0 or < 10% of subtotal)
   Read-only summary with click-to-open ReceiptModal for triage.
========================================================= */
function AnomaliesView({ embedded = false }) {
  const today = todayISO();
  // Default to "this month so far" — matches the user's example use case
  // ("วันที่ 8 vs วันที่ 20" within the same month).
  const monStart = today.slice(0, 7) + '-01';
  const [dateRange, setDateRange] = useState({ from: monStart, to: today });
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState([]);
  const [items, setItems] = useState([]);
  const [reloadTick, setReloadTick] = useState(0);
  const [receiptId, setReceiptId] = useState(null);
  // Map of section-key → bool; true = collapsed, missing/false = open.
  const [collapsed, setCollapsed] = useState({});

  useEffect(() => { (async () => {
    setLoading(true);
    const { from, to } = dateRange;
    try {
      // Chunked: a wide range can blow past the 1000-row default cap.
      const { data: ords } = await fetchAll((fromIdx, toIdx) =>
        excludePendingTikTok(sb.from('sale_orders')
          .select('id, sale_date, channel, subtotal, grand_total, net_received'))
          .eq('status', 'active')
          .gte('sale_date', startOfDayBangkok(from))
          .lte('sale_date', endOfDayBangkok(to))
          .order('sale_date', { ascending: true })
          .range(fromIdx, toIdx)
      );
      const ordersList = ords || [];
      if (!ordersList.length) {
        setOrders([]); setItems([]); setLoading(false); return;
      }
      const orderIds = ordersList.map(o => o.id);
      const { data: itemsData } = await fetchAll((fromIdx, toIdx) =>
        sb.from('sale_order_items').select('*')
          .in('sale_order_id', orderIds).range(fromIdx, toIdx)
      );
      setOrders(ordersList);
      setItems(itemsData || []);
    } catch (e) {
      console.error('anomalies load failed', e);
      setOrders([]); setItems([]);
    } finally { setLoading(false); }
  })(); }, [dateRange.from, dateRange.to, reloadTick]);

  useRealtimeInvalidate(sb, ['sale_orders', 'sale_order_items'],
    () => setReloadTick(t => t + 1));

  // --- detection (memoised; cheap math, but inputs can be wide) ---
  const result = useMemo(() => {
    if (!orders.length) {
      return { groups: { price: [], qty: [], dup: [], disc: [] }, totalCount: 0, totalImpact: 0 };
    }
    const itemsByOrder = {};
    items.forEach(it => { (itemsByOrder[it.sale_order_id] ||= []).push(it); });

    // Build flat per-line records using the SAME discount + e-commerce
    // revenue-distribution logic as ProfitLossView, so "net unit price"
    // here matches what the cashier ultimately received per item.
    const lines = [];
    for (const o of orders) {
      const orderLines = itemsByOrder[o.id] || [];
      const lineRevenues = orderLines.map(it => applyDiscounts(
        it.unit_price, it.quantity,
        it.discount1_value, it.discount1_type,
        it.discount2_value, it.discount2_type,
      ));
      const subtotalCalc = lineRevenues.reduce((s, x) => s + x, 0);
      const revenueBase = (ECOMMERCE_CHANNELS.has(o.channel) && o.net_received != null)
        ? Number(o.net_received) : Number(o.grand_total) || 0;
      const ratio = subtotalCalc > 0 ? revenueBase / subtotalCalc : 1;
      orderLines.forEach((it, idx) => {
        const qty = Number(it.quantity) || 0;
        if (qty <= 0) return;
        const lineRev = lineRevenues[idx] * ratio;
        const netUnitPrice = lineRev / qty;
        const name = (it.product_name || '').trim();
        // Hybrid key: product_id wins (master-linked items), fall back to
        // normalised name for hand-typed items so the same model still
        // groups together across bills.
        const key = it.product_id
          ? `id:${it.product_id}`
          : (name ? `name:${name.toLowerCase()}` : null);
        lines.push({
          sale_id: o.id,
          sale_date: o.sale_date,
          channel: o.channel || '',
          product_id: it.product_id,
          product_name: name || '(ไม่ระบุชื่อ)',
          qty,
          unitPrice: Number(it.unit_price) || 0,
          netUnitPrice,
          lineRev,
          key,
        });
      });
    }

    // Group lines by hybrid key for price / qty checks.
    const groupsByKey = {};
    lines.forEach(l => { if (l.key) (groupsByKey[l.key] ||= []).push(l); });

    // ---- 1. Price variance ≥ 2× ----
    const priceFindings = [];
    Object.values(groupsByKey).forEach(arr => {
      if (arr.length < 2) return;
      const prices = arr.map(l => l.netUnitPrice).filter(p => p > 0);
      if (prices.length < 2) return;
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      if (min <= 0 || max < 2 * min) return;
      const sorted = [...prices].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)] || min;
      arr.forEach(l => {
        if (l.netUnitPrice <= 0) return;
        const high = l.netUnitPrice >= 2 * min;
        const low  = l.netUnitPrice <= max / 2;
        if (!high && !low) return;
        const ratioVsMedian = l.netUnitPrice / median;
        const impact = Math.abs(l.netUnitPrice - median) * l.qty;
        priceFindings.push({
          ...l,
          findingType: 'price',
          severity: (ratioVsMedian >= 3 || ratioVsMedian <= 1 / 3) ? 'danger' : 'warning',
          headline: high
            ? `ราคาสูงผิดปกติ ${fmtTHB(l.netUnitPrice)} (× ${ratioVsMedian.toFixed(2)} median)`
            : `ราคาต่ำผิดปกติ ${fmtTHB(l.netUnitPrice)} (× ${ratioVsMedian.toFixed(2)} median)`,
          detail: `median ของรุ่นนี้ ≈ ${fmtTHB(median)} · เทียบ ${arr.length} รายการในช่วง`,
          impact,
        });
      });
    });
    // Sort newest-first so the most recent suspect surfaces on top.
    priceFindings.sort((a, b) => new Date(b.sale_date) - new Date(a.sale_date));

    // ---- 2. Qty outlier (≥ 5× median, abs floor 5) ----
    const qtyFindings = [];
    Object.values(groupsByKey).forEach(arr => {
      if (arr.length < 3) return;
      const qtys = arr.map(l => l.qty).filter(q => q > 0).sort((a, b) => a - b);
      const median = qtys[Math.floor(qtys.length / 2)];
      if (!median || median <= 0) return;
      arr.forEach(l => {
        if (l.qty >= 5 && l.qty >= 5 * median) {
          qtyFindings.push({
            ...l,
            findingType: 'qty',
            severity: l.qty >= 10 * median ? 'danger' : 'warning',
            headline: `จำนวน ${l.qty} ชิ้น (× ${(l.qty / median).toFixed(1)} median)`,
            detail: `median ของรุ่นนี้ = ${median} ชิ้น · จาก ${arr.length} ครั้ง`,
            impact: (l.qty - median) * l.netUnitPrice,
          });
        }
      });
    });
    qtyFindings.sort((a, b) => new Date(b.sale_date) - new Date(a.sale_date));

    // ---- 3. Duplicate bills (same channel + total within 5 min) ----
    const dupFindings = [];
    const sortedOrders = [...orders].sort((a, b) =>
      new Date(a.sale_date).getTime() - new Date(b.sale_date).getTime()
    );
    for (let i = 1; i < sortedOrders.length; i++) {
      const a = sortedOrders[i - 1];
      const b = sortedOrders[i];
      if ((a.channel || '') !== (b.channel || '')) continue;
      const ta = Math.round((Number(a.grand_total) || 0) * 100);
      const tb = Math.round((Number(b.grand_total) || 0) * 100);
      if (ta !== tb || ta <= 0) continue;
      const dt = new Date(b.sale_date).getTime() - new Date(a.sale_date).getTime();
      if (dt < 0 || dt > 5 * 60 * 1000) continue;
      const secs = Math.max(1, Math.round(dt / 1000));
      dupFindings.push({
        sale_id: b.id,
        peer_sale_id: a.id,
        sale_date: b.sale_date,
        channel: b.channel || '',
        product_name: 'บิลซ้ำ',
        findingType: 'dup',
        severity: secs <= 60 ? 'danger' : 'warning',
        headline: `บิลยอด ${fmtTHB(b.grand_total)} ตรงกัน`,
        detail: `บิล #${b.id} ห่างจาก #${a.id} เพียง ${secs} วินาที`,
        impact: Number(b.grand_total) || 0,
      });
    }
    dupFindings.sort((a, b) => new Date(b.sale_date) - new Date(a.sale_date));

    // ---- 4. Discount too deep ----
    const discFindings = [];
    orders.forEach(o => {
      const sub = Number(o.subtotal) || 0;
      const gt = Number(o.grand_total) || 0;
      if (sub < 100) return; // skip genuinely tiny bills
      const ratio = sub > 0 ? gt / sub : 1;
      const tooDeep = gt <= 0 || ratio < 0.1;
      if (!tooDeep) return;
      discFindings.push({
        sale_id: o.id,
        sale_date: o.sale_date,
        channel: o.channel || '',
        product_name: 'ส่วนลดผิดปกติ',
        findingType: 'disc',
        severity: gt <= 0 ? 'danger' : 'warning',
        headline: gt <= 0
          ? `บิลยอด ${fmtTHB(gt)} (ติดลบ / ศูนย์)`
          : `เหลือเพียง ${(ratio * 100).toFixed(1)}% ของ subtotal`,
        detail: `subtotal ${fmtTHB(sub)} → grand_total ${fmtTHB(gt)}`,
        impact: Math.max(0, sub - gt),
      });
    });
    discFindings.sort((a, b) => new Date(b.sale_date) - new Date(a.sale_date));

    const groups = {
      price: priceFindings,
      qty:   qtyFindings,
      dup:   dupFindings,
      disc:  discFindings,
    };
    const all = [...priceFindings, ...qtyFindings, ...dupFindings, ...discFindings];
    const totalCount = all.length;
    const totalImpact = all.reduce((s, f) => s + (Number(f.impact) || 0), 0);
    return { groups, totalCount, totalImpact };
  }, [orders, items]);

  const channelLabel = (c) => CHANNELS.find(x => x.v === c)?.label || c || 'หน้าร้าน';

  const SECTIONS = [
    { k: 'price', label: 'ราคาเพี้ยน ≥ 2 เท่า', icon: 'tag',
      desc: 'รุ่นเดียวกันแต่ราคาต่อชิ้นต่างกัน 2 เท่าขึ้นไป' },
    { k: 'qty',   label: 'จำนวนผิดปกติ',        icon: 'package',
      desc: 'จำนวนต่อบรรทัดเกิน 5 เท่าของมัธยฐาน — อาจพิมพ์ qty เกิน' },
    { k: 'dup',   label: 'บิลซ้ำใกล้กัน',       icon: 'receipt',
      desc: 'ยอดตรงกัน + ช่องทางเดียวกัน ภายใน 5 นาที' },
    { k: 'disc',  label: 'ส่วนลด/ยอดผิดปกติ',   icon: 'alert',
      desc: 'บิลที่ติดลบ/เป็นศูนย์ หรือเหลือ < 10% ของ subtotal' },
  ];

  const rangeLabel = dateRange.from === dateRange.to
    ? fmtThaiDateShort(dateRange.from)
    : fmtThaiRange(dateRange.from, dateRange.to);

  return (
    <>
      <div className={embedded
        ? "px-4 pb-8 lg:px-10 lg:pb-12 space-y-4 lg:space-y-6"
        : "px-4 py-4 pb-8 lg:px-10 lg:py-8 lg:pb-12 space-y-4 lg:space-y-6"}>
        {/* Range controls — preset chips + free DatePicker, same pattern as P&L */}
        <div style={{ '--i': 0 }} className="fade-in stagger flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <RangePresets dateRange={dateRange} setDateRange={setDateRange}/>
            <DatePicker mode="range" value={dateRange} onChange={setDateRange}
              placeholder="เลือกช่วงวันที่" className="w-56"/>
          </div>
          <div className="text-xs text-muted-soft tabular-nums">{rangeLabel}</div>
        </div>

        {/* Hero summary — animated headline count + 4 quick-jump chips */}
        <div style={{ '--i': 1 }} className="card-hero-mesh p-5 lg:p-7 fade-in stagger hover-lift relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-center relative z-10">
            <div className="lg:col-span-5">
              <div className="text-xs uppercase tracking-[1.5px] text-muted mb-1.5">รายการที่อาจบันทึกผิด</div>
              <div className="flex items-baseline gap-3 flex-wrap">
                <AnimatedNumber
                  value={result.totalCount}
                  format={(n) => Math.round(n).toLocaleString('th-TH')}
                  className={
                    "font-display text-5xl lg:text-6xl tabular-nums leading-none number-pop " +
                    (result.totalCount > 0 ? "text-error" : "text-ink")
                  }/>
                <div className="text-sm text-muted">รายการ</div>
              </div>
              <div className="mt-3 text-sm text-muted-soft">
                มูลค่าที่อาจกระทบ ≈{' '}
                <span className="text-ink font-medium tabular-nums">{fmtTHB(result.totalImpact)}</span>
                <span className="mx-2">·</span>
                ตรวจจาก {orders.length.toLocaleString('th-TH')} บิล
              </div>
            </div>
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2 lg:gap-3">
              {SECTIONS.map(s => {
                const n = result.groups[s.k]?.length || 0;
                return (
                  <button key={s.k} type="button"
                    onClick={() => {
                      // Make sure the section is open before scrolling to it.
                      setCollapsed(c => ({ ...c, [s.k]: false }));
                      requestAnimationFrame(() => {
                        document.getElementById('anom-' + s.k)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      });
                    }}
                    className={
                      "text-left p-3 rounded-xl glass-soft shadow-sm hover-lift transition-all " +
                      (n > 0 ? 'ring-1 ring-error/30' : 'opacity-70')
                    }>
                    <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted">
                      <Icon name={s.icon} size={12}/> {s.label}
                    </div>
                    <div className={
                      "font-display text-2xl tabular-nums leading-none mt-1 " +
                      (n > 0 ? 'text-error' : 'text-ink')
                    }>{n}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sections — each collapsible. Detector lists are independent so we
            render them all even when empty to make the negative result legible. */}
        {SECTIONS.map((s, idx) => {
          const list = result.groups[s.k] || [];
          const impact = list.reduce((sum, f) => sum + (Number(f.impact) || 0), 0);
          const isOpen = collapsed[s.k] !== true;
          return (
            <div key={s.k} id={'anom-' + s.k} style={{ '--i': idx + 2 }}
              className="fade-in stagger glass-soft rounded-2xl overflow-hidden ring-1 ring-hairline">
              <button type="button"
                onClick={() => setCollapsed(c => ({ ...c, [s.k]: isOpen }))}
                className="w-full flex items-center justify-between gap-3 p-4 lg:p-5 hover:bg-surface-strong/40 transition-colors">
                <div className="flex items-center gap-3">
                  <div className={
                    "lg-tile-tint w-10 h-10 rounded-xl flex items-center justify-center " +
                    (list.length > 0 ? 'bg-error/20 text-error' : 'bg-emerald-100/70 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300')
                  }>
                    <Icon name={list.length > 0 ? s.icon : 'check'} size={18}/>
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-ink">{s.label}</div>
                    <div className="text-xs text-muted">{s.desc}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-display text-2xl text-ink tabular-nums leading-none">{list.length}</div>
                    <div className="text-[11px] text-muted-soft mt-0.5">≈ {fmtTHB(impact)}</div>
                  </div>
                  <Icon name={isOpen ? 'chevron-u' : 'chevron-d'} size={18} className="text-muted"/>
                </div>
              </button>
              {isOpen && (
                <div className="border-t hairline">
                  {list.length === 0 ? (
                    <div className="p-6 text-center text-sm text-muted-soft">
                      <Icon name="check" size={28} className="mx-auto mb-2 text-emerald-500 dark:text-emerald-400"/>
                      ไม่พบรายการที่เข้าข่ายในช่วงนี้
                    </div>
                  ) : (
                    <div className="divide-y hairline">
                      {list.slice(0, 100).map((f, i) => {
                        const sevCls = f.severity === 'danger'
                          ? 'bg-error/15 text-error'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200';
                        return (
                          <button key={`${f.sale_id}-${i}`} type="button"
                            onClick={() => setReceiptId(f.sale_id)}
                            className="w-full text-left grid grid-cols-12 gap-2 px-4 py-3 hover:bg-surface-strong/50 transition-colors items-center">
                            <div className="col-span-3 lg:col-span-2 text-xs text-muted tabular-nums">
                              {fmtDateTime(f.sale_date)}
                            </div>
                            <div className="col-span-9 lg:col-span-3 min-w-0">
                              <div className="text-sm text-ink truncate">{f.product_name}</div>
                              <div className="text-[11px] text-muted-soft truncate">
                                บิล #{f.sale_id} · {channelLabel(f.channel)}
                              </div>
                            </div>
                            <div className="col-span-8 lg:col-span-5 min-w-0">
                              <div className={"inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium " + sevCls}>
                                {f.headline}
                              </div>
                              <div className="text-[11px] text-muted-soft mt-1 truncate">{f.detail}</div>
                            </div>
                            <div className="col-span-4 lg:col-span-2 text-right">
                              <div className="text-sm font-medium text-ink tabular-nums">{fmtTHB(f.impact)}</div>
                              <div className="text-[10px] text-muted-soft inline-flex items-center gap-0.5">
                                เปิดใบเสร็จ <Icon name="chevron-r" size={11}/>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                      {list.length > 100 && (
                        <div className="p-3 text-center text-xs text-muted-soft">
                          แสดง 100 จาก {list.length.toLocaleString('th-TH')} รายการ — กรองช่วงเวลาให้แคบลงเพื่อดูทั้งหมด
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Future checks — surfaces other automated lints we plan to add so
            the manager knows what's coming. Read-only (not implemented yet). */}
        <div style={{ '--i': SECTIONS.length + 2 }}
          className="fade-in stagger glass-soft rounded-2xl p-4 lg:p-5 ring-1 ring-hairline">
          <div className="text-xs uppercase tracking-wider text-muted mb-2">การตรวจสอบเพิ่มเติม (เร็ว ๆ นี้)</div>
          <ul className="grid sm:grid-cols-2 gap-2 text-sm text-muted">
            <li className="flex items-center gap-2"><Icon name="trend-up" size={14}/> ขายต่ำกว่าทุน (ต่อบรรทัด)</li>
            <li className="flex items-center gap-2"><Icon name="package" size={14}/> สต็อกติดลบ (ขายโดยไม่ได้รับเข้า)</li>
            <li className="flex items-center gap-2"><Icon name="calendar" size={14}/> ขายก่อนวันที่บันทึกรับเข้า</li>
            <li className="flex items-center gap-2"><Icon name="edit" size={14}/> ชื่อพิมพ์มือคล้ายสินค้าใน master (ลืม link)</li>
          </ul>
        </div>

        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted px-1">
            <span className="spinner"/> กำลังตรวจสอบรายการ…
          </div>
        )}
      </div>

      <ReceiptModal open={!!receiptId} onClose={() => setReceiptId(null)} orderId={receiptId}/>
    </>
  );
}

/* =========================================================
   OFFLINE BANNER
   Persistent strip at the top when network is down OR there are queued
   sales OR the last drain attempt failed. Three visual states:

     - red      offline (bills will queue)
     - yellow   online + draining or queue has pending items
     - dark red online + queue stuck on a hard error → show the message
                + retry button so the cashier isn't stuck staring at a
                forever-spinning "กำลัง sync…"

   Refreshes from window._isOnline + window._onQueueChange +
   window._onDrainStateChange (set up in the main.jsx prelude).
========================================================= */
function OfflineBanner() {
  const [online, setOnline]   = useState(() => (window._isOnline ? window._isOnline() : true));
  const [queued, setQueued]   = useState(0);
  const [drainSt, setDrainSt] = useState(() => window._getDrainState?.() || { state: 'idle', lastError: null, mirrorWarning: null });
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const offOnline = window._onOnlineChange?.(setOnline);
    const offQueue  = window._onQueueChange?.(setQueued);
    const offDrain  = window._onDrainStateChange?.(setDrainSt);
    return () => { offOnline?.(); offQueue?.(); offDrain?.(); };
  }, []);

  // POS fills the screen exactly, so it has to know how much this bar takes.
  const barRef = useCallback((el) => {
    document.documentElement.style.setProperty('--offline-banner-h', `${el?.offsetHeight || 0}px`);
  }, []);

  const handleRetry = async () => {
    setRetrying(true);
    try { await window._tryDrain?.(); } finally { setRetrying(false); }
  };

  if (online && queued === 0 && drainSt.state !== 'error' && !drainSt.mirrorWarning) return null;

  const stuck = online && drainSt.state === 'error' && queued > 0;
  const cls = !online
    ? 'bg-error/15 text-error'
    : stuck
      ? 'bg-error/20 text-error'
      : 'bg-warning/15 text-[#8a6500]';
  const dot = !online || stuck ? 'bg-error' : 'bg-warning';

  return (
    <div
      ref={barRef}
      role="status"
      aria-live="polite"
      className={"sticky top-0 z-[80] w-full text-sm font-medium px-4 py-2 flex items-center justify-center gap-3 flex-wrap " + cls}
    >
      <span className={"inline-block w-2 h-2 rounded-full " + dot} />
      {!online && (
        <>ออฟไลน์ — บิลใหม่จะถูกเก็บในเครื่องและส่งเมื่อออนไลน์{queued > 0 ? ` (รอ ${queued})` : ''}</>
      )}
      {online && stuck && (
        <>
          <span>ส่งบิลในคิวไม่สำเร็จ ({queued} รายการ): <span className="font-normal">{drainSt.lastError}</span></span>
          <button
            type="button"
            onClick={handleRetry}
            disabled={retrying}
            className="ml-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-error/15 hover:bg-error/25 text-error text-xs font-medium disabled:opacity-60"
          >
            {retrying ? 'กำลังลอง…' : 'ลองส่งอีกครั้ง'}
          </button>
        </>
      )}
      {online && !stuck && queued > 0 && (
        <>มีบิลรอส่ง {queued} รายการ — กำลัง sync…</>
      )}
      {online && !stuck && queued === 0 && drainSt.mirrorWarning && (
        <span className="font-normal">{drainSt.mirrorWarning}</span>
      )}
    </div>
  );
}

/* =========================================================
   APP SHELL
========================================================= */
function ECommerceViewHost({ view, setView }) {
  const toast = useToast();
  return (
    <ECommerceView
      view={view}
      setView={setView}
      toast={toast}
      DatePicker={DatePicker}
      todayISO={todayISO}
    />
  );
}

function CustomerPriceViewHost() {
  const { shop } = useShop();
  const config = React.useMemo(
    () => mergeCustomerPriceConfig(shop?.customer_price_config),
    [shop?.customer_price_config],
  );
  return <CustomerPriceView config={config} />;
}

// Mounted once for admin / super_admin so the TikTok badge on every page can
// open the same pairing editor (needs the toast + confirm providers above it).
function TikTokMappingEditorMount() {
  const toast = useToast();
  const askConfirm = useConfirm();
  return <TikTokMappingEditorHost toast={toast} askConfirm={askConfirm} />;
}

function App() {
  const [publicRoute] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('view') === 'invoice-request') {
      return { kind: 'invoice-request', token: p.get('token') || '' };
    }
    return null;
  });
  const [session, setSession] = useState(undefined);
  // AI client OAuth consent (?authorization_id=…), shown after login + MFA.
  const [oauthAuthorizationId, setOauthAuthorizationId] = useState(() => readAuthorizationId(window.location.search));
  const [view, setView] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    return p.get('tiktok') === 'connected' ? ECOMMERCE_DEFAULT_VIEW : 'pos';
  });
  // Keep ProductsView mounted after first visit so search/filter/scroll
  // survive sidebar navigation (avoids remount "reset" + repeat searches).
  const [productsKeptAlive, setProductsKeptAlive] = useState(() => view === 'products');
  useEffect(() => {
    if (view === 'products') setProductsKeptAlive(true);
  }, [view]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [userMgmtOpen, setUserMgmtOpen] = useState(false);
  const [sidebarStart, setSidebarStartRaw] = useSidebarStart();
  const [sidebarHover, setSidebarHover] = useState(false);
  const [sidebarFocused, setSidebarFocused] = useState(false);
  const [sidebarIsAnimating, setSidebarIsAnimating] = useState(false);
  const sidebarLeaveTimerRef = useRef(null);
  const sidebarWidePrevRef = useRef(false);
  const sidebarWide = sidebarStart === 'expanded' || sidebarHover || sidebarFocused;
  const setSidebarStart = useCallback((id) => {
    setSidebarStartRaw(id);
    setSidebarHover(false);
    setSidebarFocused(false);
  }, [setSidebarStartRaw]);
  const handleSidebarMouseEnter = useCallback(() => {
    if (sidebarStart === 'expanded') return;
    if (sidebarLeaveTimerRef.current) {
      clearTimeout(sidebarLeaveTimerRef.current);
      sidebarLeaveTimerRef.current = null;
    }
    setSidebarHover(true);
  }, [sidebarStart]);
  const handleSidebarMouseLeave = useCallback(() => {
    if (sidebarStart === 'expanded') return;
    if (sidebarLeaveTimerRef.current) clearTimeout(sidebarLeaveTimerRef.current);
    sidebarLeaveTimerRef.current = setTimeout(() => {
      setSidebarHover(false);
      sidebarLeaveTimerRef.current = null;
    }, 80);
  }, [sidebarStart]);
  const handleSidebarFocus = useCallback(() => {
    if (sidebarStart === 'expanded') return;
    setSidebarFocused(true);
  }, [sidebarStart]);
  const handleSidebarBlur = useCallback((e) => {
    if (sidebarStart === 'expanded') return;
    if (!e.currentTarget.contains(e.relatedTarget)) setSidebarFocused(false);
  }, [sidebarStart]);
  const handleSpacerTransitionEnd = useCallback((e) => {
    if (e.propertyName === 'width') setSidebarIsAnimating(false);
  }, []);
  useEffect(() => {
    if (sidebarWidePrevRef.current !== sidebarWide) {
      setSidebarIsAnimating(true);
      sidebarWidePrevRef.current = sidebarWide;
    }
  }, [sidebarWide]);
  useEffect(() => {
    if (!sidebarIsAnimating) return;
    const t = setTimeout(() => setSidebarIsAnimating(false), 400);
    return () => clearTimeout(t);
  }, [sidebarIsAnimating]);
  useEffect(() => () => {
    if (sidebarLeaveTimerRef.current) clearTimeout(sidebarLeaveTimerRef.current);
  }, []);
  // MFA gate state:
  //   'checking'  → still resolving aal + factor list (show splash)
  //   'ok'        → user can use the app
  //   'challenge' → user has a verified TOTP factor; needs to enter code
  //   'enroll'    → operator forced MFA but user hasn't set up yet (QR flow)
  const [mfaState, setMfaState] = useState('checking');
  // Bumped after enroll/challenge succeeds so the effect below re-runs
  // its aal check (Supabase upgrades the JWT in place, so `session`
  // reference doesn't change).
  const [mfaTick, setMfaTick] = useState(0);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Anchor "today" and offline sale timestamps to Postgres clock when online.
  useEffect(() => {
    if (!session || mfaState !== 'ok') return;
    syncServerClock(sb).catch(() => {});
  }, [session?.access_token, mfaState]);

  const jwtRole = getUserRole(session);

  // Per-role permissions from the DB (migration 086). Until loaded — or if
  // the migration isn't applied yet — the role's built-in defaults apply,
  // which match what each role could do before roles became editable.
  const [serverPerms, setServerPerms] = useState(null);
  const loadPerms = useCallback(async () => {
    const { data, error } = await sb.rpc('get_my_permissions');
    if (error) { setServerPerms(null); return; }
    setServerPerms(data || null);
  }, []);
  useEffect(() => {
    if (!session || mfaState !== 'ok') { setServerPerms(null); return undefined; }
    loadPerms();
    // Pick up changes the super admin makes without a re-login.
    const onFocus = () => { if (document.visibilityState !== 'hidden') loadPerms(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    const t = setInterval(loadPerms, 5 * 60 * 1000);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      clearInterval(t);
    };
  }, [session?.access_token, mfaState, loadPerms]);
  const role = serverPerms?.role || jwtRole;
  const perms = React.useMemo(
    () => effectivePermissions(role, serverPerms?.all ? null : serverPerms?.permissions ?? null),
    [role, serverPerms],
  );
  const permValue = React.useMemo(
    () => ({ role, perms, loaded: !!serverPerms }),
    [role, perms, serverPerms],
  );

  // Decide MFA gate state every time the session (or our manual tick)
  // changes. Order matters: aal2 wins, then "have factor → must challenge",
  // then "no factor but required → must enroll", then OK.
  useEffect(() => {
    if (!session) { setMfaState('checking'); return; }
    let cancelled = false;
    (async () => {
      setMfaState('checking');
      try {
        const { data: aalData, error: aalErr } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
        if (cancelled) return;
        if (aalErr) { setMfaState('ok'); return; }   // fail open on infra hiccup
        const current = aalData?.currentLevel;
        const next    = aalData?.nextLevel;
        if (current === 'aal2') { setMfaState('ok'); return; }
        if (next === 'aal2')    { setMfaState('challenge'); return; }
        const mfaRequired = session.user?.app_metadata?.mfa_required === true;
        if (mfaRequired)        { setMfaState('enroll'); return; }
        setMfaState('ok');
      } catch {
        setMfaState('ok');
      }
    })();
    return () => { cancelled = true; };
  }, [session?.access_token, mfaTick]);

  // Defensive: if the current view isn't allowed by the user's permissions
  // (first load, permissions changed mid-session, …) redirect to the first
  // page they may open.
  useEffect(() => {
    if (!session) return;
    if (view === 'ecommerce' && canPerm(perms, 'view.ecommerce')) setView(ECOMMERCE_DEFAULT_VIEW);
  }, [view, session, perms]);

  useEffect(() => {
    if (!session) return;
    const allowed = routableViews(null, navForRole(perms).filter(it => canNavigate(perms, it)));
    if (!allowed.includes(view)) setView(landingView(perms));
  }, [session, perms, view]);

  // Global UX: auto-select content on focus for numeric/decimal inputs so the
  // user doesn't have to manually delete the placeholder "0" or previous value
  // before typing a new one. Scoped to type="number" and inputMode numeric/decimal
  // to avoid disturbing free-text fields (search, names, notes, barcodes).
  // Opt-out: add data-no-select-on-focus to skip a specific input.
  useEffect(() => {
    const handler = (e) => {
      const t = e.target;
      if (!(t instanceof HTMLInputElement)) return;
      if (t.dataset.noSelectOnFocus != null) return;
      const im = (t.inputMode || '').toLowerCase();
      const shouldSelect = t.type === 'number' || im === 'numeric' || im === 'decimal';
      if (!shouldSelect) return;
      // Defer so iOS/Safari doesn't drop the selection during focus handoff.
      setTimeout(() => { try { t.select(); } catch {} }, 0);
    };
    document.addEventListener('focusin', handler);
    return () => document.removeEventListener('focusin', handler);
  }, []);

  if (publicRoute?.kind === 'invoice-request') {
    return (
      <ToastProvider>
        <InvoiceRequestView token={publicRoute.token} />
      </ToastProvider>
    );
  }

  if (session === undefined) return <div className="min-h-screen flex items-center justify-center gap-3 text-muted"><span className="spinner lg"/>กำลังโหลด...</div>;
  if (!session) return <ToastProvider><DialogProvider><LoginScreen /></DialogProvider></ToastProvider>;

  // MFA gate — fully blocks the rest of the app until satisfied. We wrap
  // each branch in ToastProvider so the modals can call useToast(). The
  // user can always sign out (logs them back to the LoginScreen).
  if (mfaState === 'checking') {
    return <div className="min-h-screen flex items-center justify-center gap-3 text-muted"><span className="spinner lg"/>กำลังตรวจสอบ MFA...</div>;
  }
  if (mfaState === 'enroll') {
    return (
      <ToastProvider><DialogProvider>
        <TOTPEnrollModal open
          onSuccess={() => setMfaTick(t => t + 1)}
          onCancel={() => sb.auth.signOut()} />
      </DialogProvider></ToastProvider>
    );
  }
  if (mfaState === 'challenge') {
    return (
      <ToastProvider><DialogProvider>
        <TOTPChallengeModal open
          onSuccess={() => setMfaTick(t => t + 1)}
          onCancel={() => sb.auth.signOut()} />
      </DialogProvider></ToastProvider>
    );
  }

  if (oauthAuthorizationId) {
    return (
      <ToastProvider>
        <OAuthConsentView
          authorizationId={oauthAuthorizationId}
          userEmail={session.user?.email}
          onClose={() => setOauthAuthorizationId(null)}
        />
      </ToastProvider>
    );
  }

  const titles = {
    pos:       { t: "ขายสินค้า",            s: "POS" },
    products:  { t: "สินค้า",                s: "Inventory" },
    'customer-price': { t: "ราคาลูกค้า",     s: "Quote" },
    sales:     { t: "ประวัติการขาย",          s: "Sales History" },
    receive:   { t: "รับสินค้าจากบริษัท",    s: "Stock In · From Supplier" },
    return:    { t: "รับคืนจากลูกค้า",       s: "Customer Return" },
    dashboard: { t: "แดชบอร์ด",              s: "Dashboard" },
    ecommerce: { t: "E-Commerce",             s: "TikTok · Shopee · Lazada" },
  };

  const mobilePageTitle = isEcommerceView(view)
    ? ecommercePageMeta(view).title
    : (titles[view]?.t ?? 'TIMES');

  return (
    <ToastProvider>
      <DialogProvider>
      <RoleCtx.Provider value={role}>
      <PermProvider value={permValue}>
      <ShopProvider>
        <AppUpdateGate />
        <OfflineBanner />
        <div
          className={
            'sidebar-layout lg:flex' +
            (sidebarWide ? ' sidebar-is-wide' : '') +
            (sidebarIsAnimating ? ' sidebar-is-animating' : '')
          }
          data-sidebar-start={sidebarStart}
        >
          <div
            className="sidebar-spacer hidden lg:block"
            aria-hidden="true"
            onTransitionEnd={handleSpacerTransitionEnd}
          />
          <Sidebar
            view={view}
            setView={setView}
            userEmail={session.user?.email}
            onOpenSettings={()=>setSettingsOpen(true)}
            onOpenUserManagement={()=>setUserMgmtOpen(true)}
            onSidebarMouseEnter={handleSidebarMouseEnter}
            onSidebarMouseLeave={handleSidebarMouseLeave}
            onSidebarFocus={handleSidebarFocus}
            onSidebarBlur={handleSidebarBlur}
          />
          <main className="sidebar-main flex-1 min-h-screen main-mobile-pb">
            <MobileTopBar title={mobilePageTitle} userEmail={session.user?.email}
              onLogout={()=>sb.auth.signOut()}
              onOpenSettings={()=>setSettingsOpen(true)}
              onOpenUserManagement={()=>setUserMgmtOpen(true)}
              view={view} setView={setView}/>
            {!['dashboard', 'ecommerce', ...ECOMMERCE_VIEWS, 'receive', 'return', 'pos'].includes(view) && (
              <PageHeader title={titles[view].t} subtitle={titles[view].s} />
            )}
            <div className="relative">
              {/* Products keep-alive: hide without unmounting so catalog UI state persists. */}
              {productsKeptAlive && canPerm(perms, 'view.products') && (
                <div
                  className={view === 'products' ? 'view-fade' : ''}
                  hidden={view !== 'products'}
                  aria-hidden={view !== 'products'}
                >
                  <ProductsView />
                </div>
              )}
              {view !== 'products' && (
                <div key={view} className="view-fade">
                  {/* Each page needs its view.* permission (DB enforces the actions). */}
                  {view==='pos' && canPerm(perms, 'view.pos') && <POSView userId={session.user?.id} />}
                  {view==='customer-price' && canPerm(perms, 'view.customer_price') && <CustomerPriceViewHost />}
                  {view==='sales' && canPerm(perms, 'view.sales') && <SalesView onGoPOS={()=>setView('pos')} />}
                  {view==='receive' && canPerm(perms, 'view.receive') && <ReceiveView />}
                  {view==='return' && canPerm(perms, 'view.return') && <ReturnView />}
                  {view==='dashboard' && canPerm(perms, 'view.dashboard') && <OverviewView />}
                  {isEcommerceView(view) && canPerm(perms, 'view.ecommerce') && (
                    <ECommerceViewHost view={view} setView={setView} />
                  )}
                </div>
              )}
            </div>
          </main>
        </div>
        <MobileTabBar view={view} setView={setView} />
        <AppSettingsModal
          open={settingsOpen}
          onClose={()=>setSettingsOpen(false)}
          onSidebarStartChange={setSidebarStart}
        />
        {/* User-management modal — only mounts when super_admin opens it.
            The button is gated in Sidebar/MobileTopBar so non-super-admins
            never see the trigger; the gate here is belt-and-braces. */}
        {canPerm(perms, 'products.tiktok_mapping') && <TikTokMappingEditorMount />}
        {role === 'super_admin' && (
          <UserManagementModal open={userMgmtOpen} onClose={()=>setUserMgmtOpen(false)} />
        )}
      </ShopProvider>
      </PermProvider>
      </RoleCtx.Provider>
      </DialogProvider>
    </ToastProvider>
  );
}

const _container = document.getElementById("root");
if (!_container._reactRoot) _container._reactRoot = ReactDOM.createRoot(_container);
_container._reactRoot.render(<App />);
