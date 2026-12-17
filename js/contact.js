/* Get in touch (/get-in-touch/): the project intake. Everything the site does
   (menu, clock, label rolls …) comes from main.js; this adds the form.

   · Questions 01–05 ask for one answer each (02: at least one), plus a name,
     an email and the privacy box (where the form has a phone field, as the
     Russian one does, an email or a phone will do). Nothing is checked while the visitor is
     still answering; on send, the first thing missing is brought into view
     with a short note, and the note clears as soon as it is answered.
   · Sending: data-mode="post" posts the answers to the form's action (Web3Forms,
     FORM_ENDPOINT + FORM_ACCESS_KEY in scripts/site_config.py) and shows
     "Thank you." only when the service answers { success: true }. data-mode="none" (no service yet) sends nothing and
     says so, with the answers ready to copy — it never claims a sent message,
     and it never hands off to a mail app.
   · Without JavaScript the form still submits natively to the same action. */

import './main.js';
import { L } from './i18n.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE_OUT = getComputedStyle(document.documentElement).getPropertyValue('--ease').trim() || 'cubic-bezier(0.16, 1, 0.3, 1)';   // --ease (MOTION.md)

const form = $('[data-intake]');
const done = $('[data-intake-done]');
const mailDone = $('[data-intake-mail]');
const msg = $('[data-intake-msg]');
const send = $('[data-send]');
const sendLabel = $('[data-send-label]');

/* ---------- The way back ----------
   Came here from the site: "Back to site" is the browser's back, so the page
   returns exactly where it was. Opened directly: a plain link home. */
document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-back-to-site]');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  let from = null;
  try { from = document.referrer ? new URL(document.referrer) : null; } catch { /* no referrer */ }
  if (from && from.origin === location.origin && from.pathname !== location.pathname && history.length > 1) {
    e.preventDefault();
    (window.pkLeave || ((go) => go()))(() => history.back());   // through the colour sheets
  }
});

if (form) {
  form.noValidate = true;            // the checks below replace the browser's bubbles
  // a required radio group or checkbox counts as invalid until it is answered, and screen readers
  // announce it as "invalid" from the start; the checks below cover them (their labels say "required")
  $$('input[type=radio][required], input[type=checkbox][required]', form).forEach((i) => i.removeAttribute('required'));
  $$('.q__opts', form).forEach((list) => [...list.children].forEach((el, k) => el.style.setProperty('--k', k)));

  /* ---------- Checks ---------- */
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE = /^\+?[\d\s().-]+$/;                   // digits, with the usual spaces, brackets and dashes
  const phoneOk = (v) => PHONE.test(v) && v.replace(/\D/g, '').length >= 7;
  const groups = $$('[data-q]', form);   // the choice questions; data-q="any" may stay empty

  function setError(holder, text, controls) {
    const out = $('[data-error]', holder);
    if (out) {
      if (!out.id) out.id = `err-${Math.random().toString(36).slice(2, 8)}`;
      out.textContent = text;
    }
    holder.classList.toggle('is-invalid', Boolean(text));
    controls.forEach((c) => {
      if (text) { c.setAttribute('aria-invalid', 'true'); if (out) c.setAttribute('aria-describedby', out.id); }
      else { c.removeAttribute('aria-invalid'); c.removeAttribute('aria-describedby'); }
    });
  }

  // each check returns the control to bring into view, or null when fine
  const checks = [
    ...groups.map((q) => () => {
      const inputs = $$('input', q);
      const ok = q.dataset.q === 'any' || inputs.some((i) => i.checked);
      setError(q, ok ? '' : q.dataset.q === 'some' ? L('Choose at least one.') : L('Choose one.'), inputs);
      return ok ? null : inputs[0];
    }),
    () => {
      const el = form.elements.name;
      const ok = el.value.trim().length > 0;
      setError(el.closest('.field'), ok ? '' : L('Your name, please.'), [el]);
      return ok ? null : el;
    },
    () => {
      const el = form.elements.phone;
      if (!el) return null;
      const v = el.value.trim();
      const ok = !v || phoneOk(v);
      setError(el.closest('.field'), ok ? '' : L('That number doesn’t look right.'), [el]);
      return ok ? null : el;
    },
    () => {
      const el = form.elements.email;
      const v = el.value.trim();
      const tel = form.elements.phone?.value.trim();
      const ok = EMAIL.test(v) || (!v && Boolean(tel) && phoneOk(tel));
      const empty = form.elements.phone ? L('An email or a phone to reply to.') : L('An email to reply to.');
      setError(el.closest('.field'), ok ? '' : v ? L('That email doesn’t look right.') : empty, [el]);
      return ok ? null : el;
    },
    () => {
      const el = form.elements.privacy;
      setError(el.closest('.consent'), el.checked ? '' : L('Please agree to continue.'), [el]);
      return el.checked ? null : el;
    },
  ];

  // a note goes away as soon as its question is answered
  form.addEventListener('change', (e) => {
    const q = e.target.closest('[data-q]');
    if (q?.classList.contains('is-invalid')) checks[groups.indexOf(q)]();
    if (q) q.classList.toggle('is-answered', $$('input', q).some((i) => i.checked));
    if (e.target.name === 'privacy' && e.target.checked) checks.at(-1)();
  });
  form.addEventListener('input', (e) => {
    const field = e.target.closest('.field');
    if (field?.classList.contains('is-invalid') && e.target.value.trim()) setError(field, '', [e.target]);
    // a number answers "an email or a phone" too
    const mail = form.elements.email;
    if (e.target.name === 'phone' && !mail.value.trim() && phoneOk(e.target.value.trim())) setError(mail.closest('.field'), '', [mail]);
  });

  /* ---------- The project text grows with what is written ---------- */
  $$('[data-grow]', form).forEach((ta) => {
    if (CSS.supports('field-sizing', 'content')) return;
    const fit = () => { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + 2}px`; };
    ta.addEventListener('input', fit);
    fit();
  });

  /* ---------- Sending ---------- */
  const answers = () => {
    const d = new FormData(form);
    const one = (k) => (d.get(k) || '').toString().trim();
    return {
      website: one('website'), needs: d.getAll('needs').join(', '), type: one('type'),
      start: one('start'), budget: one('budget'), source: one('source'), message: one('message'),
      goal: one('goal'), likes: one('likes'),
      name: one('name'), email: one('email'), phone: one('phone'), company: one('company'),
    };
  };

  function busy(on) {
    send.disabled = on;
    send.classList.toggle('is-busy', on);
    sendLabel.textContent = on ? L('Sending') : L('Send Project');
  }

  // the form leaves, the answer arrives in its place
  function swapTo(panel) {
    const top = form.closest('.doc__main') || form.parentElement;
    const show = () => {
      form.hidden = true;
      panel.hidden = false;
      const y = top.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
      if (scrollY > y) scrollTo({ top: Math.max(0, y), behavior: 'instant' });
      panel.focus({ preventScroll: true });
      if (!reduceMotion) $$(':scope > *', panel).forEach((el, i) => el.animate(
        [{ opacity: 0, translate: '0 24px' }, { opacity: 1, translate: '0 0' }],
        { duration: 900, delay: i * 90, easing: EASE_OUT, fill: 'backwards' },
      ));
    };
    if (reduceMotion) { show(); return; }
    form.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'ease-in' }).onfinish = show;
  }

  function brief(a) {
    const lines = [
      `${L('Website')}: ${a.website}`, `${L('Needs')}: ${a.needs}`, `${L('Type')}: ${a.type}`,
      `${L('Start')}: ${a.start}`, `${L('Budget')}: ${a.budget}`,
      ...(a.source ? [`${L('Found via')}: ${a.source}`] : []),
      ...(a.goal ? [`${L('Visitor should')}: ${a.goal}`] : []),
      ...(a.likes ? [`${L('Sites they like')}: ${a.likes}`] : []), '',
      a.message || L('(no project notes)'), '',
      [a.name, a.phone, a.email, a.company].filter(Boolean).join(' · '),
    ];
    return lines.join('\n');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    const missing = checks.map((c) => c()).find(Boolean);
    if (missing) {
      const holder = missing.closest('.q, .consent') || missing;
      holder.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
      missing.focus({ preventScroll: true });
      return;
    }

    const a = answers();
    if (form.dataset.mode !== 'post') { swapTo(mailDone); return; }

    busy(true);
    const data = new FormData(form);
    data.set('needs', a.needs);                    // one readable line instead of repeated fields
    if (!a.email) data.delete('email');            // phone only: no empty reply-to address
    if (!a.phone) data.delete('phone');
    try {
      // a hung network gives up after 20 s and shows the error below, instead of "Sending…" forever
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), 20000);
      const res = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' }, signal: stop.signal })
        .finally(() => clearTimeout(timer));
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || String(res.status));
      swapTo(done);
    } catch {
      busy(false);
      // the same sentence, with the e-mail and the WhatsApp number as links (on a phone, the way out)
      const email = $('[data-email]', mailDone).textContent;
      const phone = form.dataset.phone || '';
      const text = L('That didn’t go through. Your answers are still here — try again, or write to {email}.', { email: '\u0000e\u0000', phone: '\u0000p\u0000' });
      msg.replaceChildren(...text.split(/\u0000(e|p)\u0000/).map((part, k) => {
        if (k % 2 === 0) return part;
        const a = document.createElement('a');
        a.href = part === 'e' ? `mailto:${email}` : `https://wa.me/${phone.replace(/\D/g, '')}`;
        if (part === 'p') { a.target = '_blank'; a.rel = 'noopener'; }
        a.textContent = part === 'e' ? email : phone;
        return a;
      }));
    }
  });

  // no service yet: the answers, ready to paste into an email
  const copyBtn = $('[data-copy-answers]');
  const copyLabel = $('[data-copy-answers-label]');
  let copyTimer;
  copyBtn?.addEventListener('click', async () => {
    clearTimeout(copyTimer);
    try {
      await navigator.clipboard.writeText(brief(answers()));
      copyLabel.textContent = L('Copied');
    } catch {
      copyLabel.textContent = L('Not Copied');
    }
    copyTimer = setTimeout(() => { copyLabel.textContent = L('Copy Answers'); }, 2200);
  });

  // back to the answers, as they were
  $('[data-intake-again]')?.addEventListener('click', () => {
    mailDone.hidden = true;
    form.hidden = false;
    send.focus({ preventScroll: true });
    send.scrollIntoView({ block: 'center' });
  });
}
