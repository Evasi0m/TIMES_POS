import React from 'react';
import Icon from '../../ui/Icon.jsx';
import { stockShortfall, lineNeedsResolutionAck } from './helpers.js';
import { TTC_COPY } from './copy.js';

/**
 * Lines the cashier still has to act on, in order, with a plain-Thai
 * instruction for each. Empty when every line is ready.
 */
export function buildTodoList(items, picks, catalog, orderCtx, substitutionMeta, matchConfirmed) {
  const todo = [];
  (items || []).forEach((it, idx) => {
    const pick = picks[it.id];
    const name = it.sku_name || it.product_name || `รายการ ${idx + 1}`;
    if (!pick?.id) {
      todo.push({ id: it.id, num: idx + 1, name, kind: 'pick', what: TTC_COPY.todoPick });
    } else if (stockShortfall(it, pick, catalog, orderCtx)) {
      todo.push({ id: it.id, num: idx + 1, name, kind: 'stock', what: TTC_COPY.todoStock });
    } else if (lineNeedsResolutionAck(it, pick, substitutionMeta?.[it.id], matchConfirmed)) {
      todo.push({ id: it.id, num: idx + 1, name, kind: 'resolve', what: TTC_COPY.todoResolve });
    }
  });
  return todo;
}

function Step({ n, state, children }) {
  // state: 'done' | 'now' | 'later'
  return (
    <li className={'ttc-guide__step ttc-guide__step--' + state}>
      <span className="ttc-guide__dot">
        {state === 'done' ? <Icon name="check" size={11}/> : n}
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/**
 * Step-by-step guide above the confirm button: which step the cashier is on,
 * and — while lines are unfinished — a clickable list of exactly which ones.
 */
export default function TikTokTodoGuide({ todo, viewMode, netOk, onJump, onGoReview }) {
  const linesDone = todo.length === 0;
  const inReview = viewMode === 'review';
  const s1 = linesDone ? 'done' : 'now';
  const s2 = !linesDone ? 'later' : inReview ? 'done' : 'now';
  const s3 = !inReview || !linesDone ? 'later' : netOk ? 'done' : 'now';
  const s4 = inReview && linesDone && netOk ? 'now' : 'later';

  return (
    <div className="ttc-guide rounded-xl px-3 py-2.5 min-w-0">
      <div className="ttc-guide__title">{TTC_COPY.guideTitle}</div>
      <ol className="ttc-guide__steps">
        <Step n={1} state={s1}>
          {linesDone ? TTC_COPY.guideStep1Done : TTC_COPY.guideStep1(todo.length)}
        </Step>
        {!linesDone && (
          <li className="ttc-guide__todo">
            {todo.map(t => (
              <button
                key={t.id}
                type="button"
                className={'ttc-guide__todo-row ttc-guide__todo-row--' + t.kind}
                onClick={() => onJump(t.id)}
              >
                <span className="ttc-guide__todo-num">{t.num}</span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="ttc-guide__todo-name">{t.name}</span>
                  <span className="ttc-guide__todo-what">{t.what}</span>
                </span>
                <Icon name="chevron-right" size={14} className="shrink-0"/>
              </button>
            ))}
          </li>
        )}
        <li className="ttc-guide__later"><ol className="contents">
        <Step n={2} state={s2}>
          {s2 === 'now' && onGoReview ? (
            <button type="button" className="ttc-guide__link" onClick={onGoReview}>
              {TTC_COPY.guideStep2}
            </button>
          ) : TTC_COPY.guideStep2}
        </Step>
        <Step n={3} state={s3}>{TTC_COPY.guideStep3}</Step>
        <Step n={4} state={s4}>{TTC_COPY.guideStep4}</Step>
        </ol></li>
      </ol>
    </div>
  );
}
