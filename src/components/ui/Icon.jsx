import React from 'react';

/**
 * SVG icon set (Lucide-inspired). Stroke colour follows the parent's
 * `currentColor` so icons inherit text colour without explicit theming.
 *
 * The `data-icon={name}` attribute is consumed by per-icon click + hover
 * animations defined in `src/styles.legacy.css` — e.g.
 *   `.nav-item.active svg[data-icon="cart"] → cart-roll keyframes`
 *   `button:hover > svg[data-icon="settings"] → gear-spin keyframes`
 *
 * Adding a new icon: pick a `kebab-case` name, add a `case` branch returning
 * an `<svg {...p}>…</svg>` block. Stick to the 24×24 viewBox and
 * stroke-only paths so colour inheritance keeps working.
 */
const Icon = ({ name, size = 20, className = '', strokeWidth = 1.75, color }) => {
  const p = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color || 'currentColor',
    strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className,
    'data-icon': name,
  };
  switch (name) {
    case 'cart':         return <svg {...p}><path d="M2 3h2.5l3 12h11l2.5-8H7"/><circle cx="10.5" cy="19.5" r="1.5" fill="currentColor" stroke="none"/><circle cx="17.5" cy="19.5" r="1.5" fill="currentColor" stroke="none"/></svg>;
    case 'watch':        return <svg {...p}><rect x="6" y="5" width="12" height="14" rx="3"/><path d="M9 5V3h6v2M9 19v2h6v-2"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/></svg>;
    case 'box':          return <svg {...p}><rect x="2" y="8" width="20" height="13" rx="1"/><path d="M2 8 4 3h16l2 5"/><path d="M9 13h6"/></svg>;
    case 'price-tag':    return <svg {...p}><path d="M12 2.5v3.5"/><path d="M5.5 11 12 5.5l6.5 5.5v8a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z"/><circle cx="12" cy="10.5" r="1.1"/><path d="M9.5 15.2h5M9.5 18h3"/></svg>;
    case 'receipt':      return <svg {...p}><path d="M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21V3z"/><path d="M10 9h4M10 13h4"/></svg>;
    case 'package':      return <svg {...p}><rect x="3" y="7" width="18" height="13" rx="1"/><path d="M3 12h18"/><path d="M9 7V4M15 7V4"/></svg>;
    case 'package-in':   return <svg {...p}><path d="M12 20V4"/><path d="M5 11l7-7 7 7"/></svg>;
    case 'package-out':  return <svg {...p}><path d="M12 4v16"/><path d="M19 13l-7 7-7-7"/></svg>;
    case 'dashboard':    return <svg {...p}><rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/></svg>;
    case 'search':       return <svg {...p}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>;
    case 'plus':         return <svg {...p}><path d="M12 5v14M5 12h14"/></svg>;
    case 'minus':        return <svg {...p}><path d="M5 12h14"/></svg>;
    case 'x':            return <svg {...p}><path d="M18 6 6 18M6 6l12 12"/></svg>;
    case 'trash':        return <svg {...p}><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>;
    case 'logout':       return <svg {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>;
    case 'calendar':     return <svg {...p}><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16"/></svg>;
    case 'tag':          return <svg {...p}><path d="M4 4h8l8 8-8 8-8-8V4z"/><circle cx="8" cy="8" r="1.5"/></svg>;
    case 'shop-bag':     return <svg {...p}><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>;
    case 'edit':         return <svg {...p}><path d="M12 20h9M16 3l5 5-9 9H7v-5l9-9z"/></svg>;
    case 'bulk-adjust':  return <svg {...p}><path d="M15.58 3.38 17.58 4.43c2.15 1.13 3.23 1.69 3.82 2.71.6 1.01.6 2.28.6 4.8v.12c0 2.52 0 3.79-.6 4.8-.59 1.02-1.67 1.58-3.82 2.71l-2 1.05C13.82 21.54 12.94 22 12 22s-1.82-.46-3.58-1.27l-2-1.05C4.27 18.44 3.19 17.87 2.6 16.86 2 15.85 2 14.58 2 12.06v-.12C2 9.42 2 8.15 2.6 7.14c.59-1.01 1.67-1.58 3.82-2.71l2-1.05C10.18 2.46 11.06 2 12 2s1.82.46 3.58 1.27C12.94 2 13.82 2.46 15.58 3.38z"/><path d="M21 7.5 12 12 3 7.5M12 12v9.5" strokeOpacity=".45"/></svg>;
    case 'chevron-r':    return <svg {...p}><path d="m9 18 6-6-6-6"/></svg>;
    case 'chevron-d':    return <svg {...p}><path d="m6 9 6 6 6-6"/></svg>;
    case 'chevron-l':    return <svg {...p}><path d="m15 18-6-6 6-6"/></svg>;
    case 'chevron-u':    return <svg {...p}><path d="m6 15 6-6 6 6"/></svg>;
    case 'menu':         return <svg {...p}><path d="M3 6h18M3 12h18M3 18h18"/></svg>;
    case 'filter':       return <svg {...p}><path d="M4 4h16l-6 8v6l-4 2v-8L4 4z"/></svg>;
    case 'sliders-h':    return <svg {...p}><path d="M4 7h16"/><path d="M7 12h10"/><path d="M10 17h4"/></svg>;
    case 'csv-export':   return <svg {...p}><path d="M12 4v8"/><path d="M8 10l4 4 4-4"/><path d="M5 19h14"/></svg>;
    case 'check':        return <svg {...p}><path d="m20 6-9 9-5-5"/></svg>;
    case 'alert':        return <svg {...p}><path d="M12 2 2 22h20L12 2z"/><path d="M12 9v6M12 17h.01"/></svg>;
    case 'info':         return <svg {...p}><circle cx="12" cy="12" r="9"/><path d="M12 10v6M12 7h.01"/></svg>;
    case 'barcode':      return <svg {...p}><path d="M4 7v10"/><path d="M7 7v10"/><path d="M10 7v10"/><path d="M14 7v10"/><path d="M17 7v10"/><path d="M20 7v10"/></svg>;
    case 'credit-card':  return <svg {...p}><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 11h20"/></svg>;
    case 'trend-up':     return <svg {...p}><polyline points="4 17 9 12 13 15 21 7"/><polyline points="15 7 21 7 21 13"/></svg>;
    case 'arrow-up':     return <svg {...p}><path d="M12 20V4"/><path d="M5 11l7-7 7 7"/></svg>;
    case 'arrow-down':   return <svg {...p}><path d="M12 4v16"/><path d="M19 13l-7 7-7-7"/></svg>;
    case 'store':        return <svg {...p}><path d="M3 9l2-5h14l2 5"/><path d="M5 9v11h14V9"/></svg>;
    case 'file':         return <svg {...p}><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>;
    case 'camera':       return <svg {...p}><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3.5"/></svg>;
    case 'flashlight':   return <svg {...p}><path d="M18 6 6 18"/><path d="M14 4h6v6"/><path d="M10 20H4v-6"/><circle cx="12" cy="12" r="2"/></svg>;
    case 'flip-cam':     return <svg {...p}><path d="M3 7h4l2-3h6l2 3h4v12H3z"/><path d="m9 13 3-3 3 3"/><path d="M12 10v6"/></svg>;
    case 'scan':         return <svg {...p}><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M3 12h18"/></svg>;
    case 'zap':          return <svg {...p}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>;
    case 'user':         return <svg {...p}><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/></svg>;
    case 'wallet':       return <svg {...p}><path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/><path d="M16 12h4"/><circle cx="17" cy="12" r="0.5" fill="currentColor"/></svg>;
    case 'settings':     return <svg {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>;
    case 'calculator':   return <svg {...p}><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8"/><path d="M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/></svg>;
    case 'lock':         return <svg {...p}><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>;
    case 'undo':         return <svg {...p}><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>;
    case 'refresh':      return <svg {...p}><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M3 21v-5h5"/></svg>;
    case 'palette':      return <svg {...p}><path d="M12 3a9 9 0 1 0 0 18 1.7 1.7 0 0 0 1.5-2.5l-.5-1a1.7 1.7 0 0 1 1.5-2.5H18a3 3 0 0 0 3-3 9 9 0 0 0-9-9z"/><circle cx="7.5" cy="10.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="16.5" cy="10.5" r="1" fill="currentColor" stroke="none"/></svg>;
    case 'crown':        return <svg {...p}><path d="M3 7l4 4 5-7 5 7 4-4-2 12H5L3 7z"/><path d="M5 19h14"/><circle cx="3" cy="7" r="1" fill="currentColor" stroke="none"/><circle cx="21" cy="7" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="4" r="1" fill="currentColor" stroke="none"/></svg>;
    case 'sun':          return <svg {...p}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>;
    case 'moon':         return <svg {...p}><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>;
    case 'monitor':      return <svg {...p}><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>;
    case 'bell':         return <svg {...p}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>;
    case 'image':        return <svg {...p}><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.5"/><path d="m21 17-5.5-5.5L5 19"/></svg>;
    case 'printer':      return <svg {...p}><path d="M6 9V3h12v6"/><rect x="6" y="13" width="12" height="8" rx="1"/><path d="M6 17H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/></svg>;
    case 'truck':        return <svg {...p}><path d="M10 17h4"/><path d="M2 9h11v8H4a2 2 0 0 1-2-2V9z"/><path d="M13 9h4l3 4v4h-2a2 2 0 0 1-4 0"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="17.5" cy="17.5" r="1.5"/></svg>;
    case 'download':     return <svg {...p}><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>;
    case 'link':         return <svg {...p}><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>;
    case 'expand':       return <svg {...p}><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></svg>;
    case 'layout-grid':  return <svg {...p}><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>;
    case 'layout-list':  return <svg {...p}><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg>;
    default: return null;
  }
};

export default Icon;
