import { useRef } from 'react';
import Icon from './Icon.jsx';

/**
 * A small orrery: three rings in different planes orbiting a lit core,
 * with two index cards floating at their own depth. The whole stage
 * answers the pointer with a few degrees of parallax.
 */
export default function Orrery({ done = 0, total = 0, overdue = 0, habitsDone = 0, habitsTotal = 0 }) {
  const ref = useRef(null);

  const onMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    el.style.setProperty('--rx', `${(y * 4).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(-x * 5).toFixed(2)}deg`);
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  const taskPct = total > 0 ? Math.round((done / total) * 100) : 0;
  const habitPct = habitsTotal > 0 ? Math.round((habitsDone / habitsTotal) * 100) : 0;

  return (
    <div
      className="orrery"
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      aria-hidden="true"
    >
      <span className="orrery__glow" />
      <span className="orrery__halo" />

      <div className="orrery__rings">
        <div className="ring ring--a">
          <div className="ring__spin"><i className="ring__sat" /></div>
        </div>
        <div className="ring ring--b">
          <div className="ring__spin"><i className="ring__sat ring__sat--gold" /></div>
        </div>
        <div className="ring ring--c">
          <div className="ring__spin"><i className="ring__sat ring__sat--blue" /></div>
        </div>
      </div>

      <div className="orrery__core"><span /></div>

      <div className="ore-card ore-card--a">
        <div className="ore-card__inner">
          <div className="ore-card__head">
            <span className="ore-card__label">Today</span>
            <span className="ore-card__icon"><Icon name="check" size={10} /></span>
          </div>
          <div className="ore-card__value">
            {done}<small>/ {total}</small>
          </div>
          <div className="ore-card__bar"><b style={{ width: `${taskPct}%` }} /></div>
          <div className="ore-card__foot">
            {total - done > 0 ? `${total - done} left` : 'clear'}
            <span className="dot" />
            {overdue > 0 ? `${overdue} overdue` : 'on track'}
          </div>
        </div>
      </div>

      <div className="ore-card ore-card--b">
        <div className="ore-card__inner">
          <div className="ore-card__head">
            <span className="ore-card__label">Habits</span>
            <span className="ore-card__icon"><Icon name="flame" size={10} /></span>
          </div>
          <div className="ore-card__value">
            {habitsDone}<small>/ {habitsTotal}</small>
          </div>
          <div className="ore-card__bar"><b style={{ width: `${habitPct}%` }} /></div>
          <div className="ore-card__foot">
            {habitPct === 100 && habitsTotal > 0 ? 'routine done' : `${habitsTotal - habitsDone} to log`}
          </div>
        </div>
      </div>
    </div>
  );
}