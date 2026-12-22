import React from 'react';
import TikTokConfirmPanel from './TikTokConfirmPanel.jsx';
import TikTokReturnPanel from './TikTokReturnPanel.jsx';
import EcommerceBrandIcon from '../ecommerce/EcommerceBrandIcon.jsx';

/** POS header bar: TikTok confirm + return queues, always both visible. */
export default function TikTokPosBadges({ toast, onConfirmed }) {
  return (
    <div className="ttq-bar" role="group" aria-label="งาน TikTok">
      <span className="ttq-brand !hidden lg:!inline-flex">
        <EcommerceBrandIcon brand="tiktok" size={20}/> TikTok
      </span>
      <TikTokConfirmPanel toast={toast} onConfirmed={onConfirmed} />
      <TikTokReturnPanel toast={toast} />
    </div>
  );
}
