import React from 'react';

type Gender = 'male' | 'female';

function MaleIcon({active}:{active:boolean}){
  const c = active ? '#6ea8fe' : '#9aa3ad';
  return (
    <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
      <circle cx="42" cy="20" r="10" stroke={c} strokeWidth="3" fill="none"/>
      <line x1="42" y1="30" x2="42" y2="56" stroke={c} strokeWidth="3" strokeLinecap="round"/>
      <line x1="42" y1="36" x2="24" y2="46" stroke={c} strokeWidth="3" strokeLinecap="round"/>
      <line x1="42" y1="36" x2="60" y2="46" stroke={c} strokeWidth="3" strokeLinecap="round"/>
      <line x1="42" y1="56" x2="28" y2="76" stroke={c} strokeWidth="3" strokeLinecap="round"/>
      <line x1="42" y1="56" x2="56" y2="76" stroke={c} strokeWidth="3" strokeLinecap="round"/>
    </svg>
  );
}

function FemaleIcon({active}:{active:boolean}){
  const c = active ? '#ff8ec7' : '#b2a0aa';
  return (
    <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
      <circle cx="42" cy="18" r="10" stroke={c} strokeWidth="3" fill="none"/>
      <line x1="42" y1="28" x2="42" y2="48" stroke={c} strokeWidth="3" strokeLinecap="round"/>
      <line x1="42" y1="34" x2="24" y2="42" stroke={c} strokeWidth="3" strokeLinecap="round"/>
      <line x1="42" y1="34" x2="60" y2="42" stroke={c} strokeWidth="3" strokeLinecap="round"/>
      <polygon points="42,48 28,66 56,66" fill="none" stroke={c} strokeWidth="3"/>
      <line x1="36" y1="66" x2="32" y2="78" stroke={c} strokeWidth="3" strokeLinecap="round"/>
      <line x1="48" y1="66" x2="52" y2="78" stroke={c} strokeWidth="3" strokeLinecap="round"/>
    </svg>
  );
}

export default function GenderSelector({value,onChange}:{value:Gender|null;onChange:(g:Gender)=>void}){
  return (
    <div className="gender-wrap">
      <div className="gender-title">Kto jest na zdjęciu bazowym?</div>
      <div className="gender-grid">
        <button type="button" className={`gender-card ${value==='male'?'active':''}`} onClick={()=>onChange('male')} aria-pressed={value==='male'} aria-label="Mężczyzna">
          <MaleIcon active={value==='male'} />
          <span className="gender-label">Mężczyzna</span>
        </button>
        <button type="button" className={`gender-card female ${value==='female'?'active':''}`} onClick={()=>onChange('female')} aria-pressed={value==='female'} aria-label="Kobieta">
          <FemaleIcon active={value==='female'} />
          <span className="gender-label">Kobieta</span>
        </button>
      </div>
      <p className="gender-hint">Wybór odblokuje wgrywanie i ustawi odpowiednie presety.</p>
    </div>
  );
}
