// Consent screen for AI clients connecting to the TIMES POS MCP server.
// Shown after login + MFA when the URL carries ?authorization_id=…
import React, { useEffect, useState } from 'react';
import { sb } from '../lib/supabase-client.js';
import Icon from '../components/ui/Icon.jsx';
import { isSafeRedirect, summarizeAuthorization, urlWithoutAuthorization } from '../lib/oauth-consent.js';

const CAN_DO = [
  'อ่านบิลที่คุณส่งให้ แล้วตรวจกับรายการสินค้าในระบบ',
  'ค้นหาสินค้า และ listing ใน TikTok Shop',
  'บันทึกรับสินค้าเข้าสต็อกและสร้างสินค้าใหม่ — เฉพาะหลังจากคุณยืนยันในแชท',
];

export default function OAuthConsentView({ authorizationId, userEmail, onClose }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const go = (url) => {
    if (!isSafeRedirect(url)) {
      setError('ที่อยู่ปลายทางไม่ปลอดภัย — ยกเลิกการเชื่อมต่อ');
      return;
    }
    window.location.assign(url);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error: e } = await sb.auth.oauth.getAuthorizationDetails(authorizationId);
      if (cancelled) return;
      if (e) { setError(e.message || 'ลิงก์เชื่อมต่อหมดอายุหรือไม่ถูกต้อง'); return; }
      const s = summarizeAuthorization(data);
      if (s.alreadyConsented) { go(s.redirectUrl); return; }
      setInfo(s);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authorizationId]);

  const decide = async (approve) => {
    setBusy(true);
    setError('');
    const fn = approve ? sb.auth.oauth.approveAuthorization : sb.auth.oauth.denyAuthorization;
    const { data, error: e } = await fn.call(sb.auth.oauth, authorizationId);
    if (e) { setBusy(false); setError(e.message || 'ทำรายการไม่สำเร็จ'); return; }
    if (data?.redirect_url) go(data.redirect_url);
    else { setBusy(false); setError('ไม่ได้รับที่อยู่กลับไปยังแอป AI'); }
  };

  const cancel = () => {
    window.history.replaceState(null, '', urlWithoutAuthorization(window.location.href));
    onClose?.();
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-surface">
      <div className="card-canvas p-6 max-w-md w-full space-y-4">
        <div className="text-center">
          <Icon name="lock" size={28} className="mx-auto mb-2 text-primary"/>
          <h1 className="font-display text-xl">เชื่อมต่อ AI กับ TIMES POS</h1>
        </div>

        {!info && !error && (
          <div className="flex items-center justify-center gap-3 text-muted py-6"><span className="spinner"/>กำลังโหลด...</div>
        )}

        {info && (
          <>
            <p className="text-sm">
              <b>{info.clientName}</b> ขอเข้าถึง TIMES POS ในนามบัญชี <b>{info.userEmail || userEmail}</b>
            </p>
            <div className="text-xs text-muted space-y-1">
              <div>ส่งกลับไปที่: <span className="font-mono break-all">{info.redirectHost}</span></div>
              {info.clientUri && <div>เว็บไซต์: <span className="font-mono break-all">{info.clientUri}</span></div>}
            </div>
            <div className="text-sm">
              <div className="font-medium mb-1">AI ตัวนี้จะทำได้:</div>
              <ul className="list-disc pl-5 space-y-1">
                {CAN_DO.map((t) => <li key={t}>{t}</li>)}
              </ul>
            </div>
            <p className="text-xs text-muted">
              อนุญาตเฉพาะแอปที่คุณเพิ่งกดเชื่อมต่อเองเท่านั้น ยกเลิกสิทธิ์ภายหลังได้
            </p>
          </>
        )}

        {error && <div className="rrm-alert text-sm">{error}</div>}

        <div className="flex gap-2 justify-end">
          {info ? (
            <>
              <button type="button" className="btn-secondary" disabled={busy} onClick={() => decide(false)}>ไม่อนุญาต</button>
              <button type="button" className="btn-primary" disabled={busy} onClick={() => decide(true)}>
                {busy ? <span className="spinner"/> : <Icon name="check" size={14}/>} อนุญาต
              </button>
            </>
          ) : (
            <button type="button" className="btn-secondary" onClick={cancel}>กลับไปที่ร้าน</button>
          )}
        </div>
      </div>
    </div>
  );
}
