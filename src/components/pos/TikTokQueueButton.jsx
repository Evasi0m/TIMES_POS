import React from 'react';
import Icon from '../ui/Icon.jsx';
import EcommerceBrandIcon from '../ecommerce/EcommerceBrandIcon.jsx';

/** One half of the TikTok queue bar in the POS header. Text on desktop, icon on mobile. */
export default function TikTokQueueButton({ kind, count, label, title, onClick }) {
  return (
    <button
      type="button"
      className={`ttq-btn ttq-btn--${kind}` + (count ? '' : ' ttq-btn--idle')}
      onClick={onClick}
      aria-label={`${title} ${count} รายการ`}
      title={title}
    >
      <span className="ttq-btn__icon lg:hidden" aria-hidden="true">
        {kind === 'confirm' ? <EcommerceBrandIcon brand="tiktok" size={18}/> : <Icon name="undo" size={18}/>}
      </span>
      <span className="hidden lg:inline">{label}</span>
      <span className="ttq-btn__count" aria-hidden="true">{count > 99 ? '99+' : count}</span>
    </button>
  );
}
