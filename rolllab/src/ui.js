/* Shared DOM controls, downloads and number entry. */
(function (root) {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const { icon, RollFormat: F } = root;
  const esc = F.escape;
  const flyout = $('#flyout');
  const dialog = $('#dialog');
  const tip = $('#tooltip');
  let opener = null;
  let noticeTimer;

  for (const element of $$('[data-icon]')) {
    element.outerHTML = icon(element.dataset.icon, Number(element.dataset.size) || 18);
  }

  function notify(text) {
    clearTimeout(noticeTimer);
    const notice = $('#notice');
    notice.textContent = text;
    notice.classList.add('visible');
    noticeTimer = setTimeout(() => notice.classList.remove('visible'), 3100);
  }

  function position(element, anchor, center = false) {
    const rect = anchor.getBoundingClientRect();
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    const left = center ? rect.left + rect.width / 2 - width / 2 : rect.right - width;
    const below = rect.bottom + 7;
    const top = below + height < innerHeight - 8 ? below : rect.top - height - 7;
    element.style.left = `${Math.max(8, Math.min(innerWidth - width - 8, left))}px`;
    element.style.top = `${Math.max(8, Math.min(innerHeight - height - 8, top))}px`;
  }

  function closeMenu(returnFocus = true) {
    if (!opener) return;
    opener.setAttribute('aria-expanded', 'false');
    flyout.hidden = true;
    if (returnFocus) opener.focus({ preventScroll: true });
    opener = null;
  }

  function menu(anchor, items) {
    const same = opener === anchor;
    closeMenu(false);
    if (same) return;
    opener = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    flyout.innerHTML = items.map((item, i) => {
      if (item.divider) return '<hr>';
      if (item.heading) return `<p class="menu-heading">${esc(item.heading)}</p>`;
      return `<button type="button" data-option="${i}" ${item.disabled ? 'disabled' : ''}
        class="${item.danger ? 'red' : ''} ${item.active ? 'selected' : ''}">
        ${item.image || ''}<span>${esc(item.label)}</span>${item.active ? icon('check', 16) : ''}</button>`;
    }).join('');
    flyout.hidden = false;
    position(flyout, anchor);
    const buttons = $$('#flyout button:enabled');
    for (const button of buttons) {
      button.onclick = () => {
        closeMenu();
        items[Number(button.dataset.option)].action();
      };
    }
    buttons[0]?.focus({ preventScroll: true });
    flyout.onkeydown = event => {
      const current = buttons.indexOf(document.activeElement);
      if (event.key === 'Tab') {
        closeMenu();
        return;
      }
      const actions = {
        ArrowDown: (current + 1) % buttons.length, ArrowUp: (current - 1 + buttons.length) % buttons.length,
        Home: 0, End: buttons.length - 1,
      };
      if (Object.hasOwn(actions, event.key)) {
        event.preventDefault();
        buttons[actions[event.key]].focus();
      }
    };
  }

  function showError(element, message = '') {
    element.textContent = message;
    element.hidden = !message;
  }

  function modal({ title, symbol, body, submit, onSubmit, danger = false, setup, wide = false, cancelLabel = 'Cancel' }) {
    closeMenu();
    tip.hidden = true;
    dialog.classList.toggle('wide', wide);
    dialog.innerHTML = `<form novalidate>
      <div class="panel-title"><h2 id="dialog-title">${icon(symbol)}${esc(title)}</h2>
        <button type="button" class="icon-btn" aria-label="Close" data-close>${icon('close', 20)}</button></div>
      <div class="modal-body">${body}<p class="input-error" id="modal-error" role="alert" hidden></p></div>
      <div class="modal-actions">
        ${submit ? `<button class="btn" type="button" data-close>${esc(cancelLabel)}</button>` : ''}
        <button class="btn ${danger ? 'danger' : 'primary'}" id="confirm" type="submit">${esc(submit || 'Got it')}</button>
      </div></form>`;
    for (const b of $$('#dialog [data-close]')) b.onclick = () => dialog.close();
    $('#dialog form').onsubmit = event => {
      event.preventDefault();
      try {
        if (onSubmit?.() !== false) dialog.close();
      } catch (error) {
        showError($('#modal-error'), error.message);
      }
    };
    setup?.();
    if (!dialog.open) dialog.showModal();
    const initial = $('#dialog [autofocus]');
    if (initial) {
      initial.focus();
      if (initial.tagName === 'INPUT') initial.select();
    }
  }

  function confirmChange(title, text, button, action, symbol = 'reset', danger = false) {
    modal({ title, body: `<p>${esc(text)}</p>`, symbol, submit: button, onSubmit: action, danger });
  }

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  function readNumber(input, field, label) {
    const text = input.value.trim();
    const valid = /^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)(?:[eE][+\-]?\d+)?$/.test(text);
    return root.RollModel.numeric(field, valid ? Number(text.replaceAll(',', '')) : NaN, label);
  }

  // Only the visual preview is abbreviated. The real input and JSON retain every digit.
  function previewNumber(input, value, capacity = 6) {
    let label = input.nextElementSibling;
    if (!label?.classList.contains('number-preview')) label = null;
    const needed = !input.hasAttribute('aria-invalid') && input.value.length > capacity;
    input.classList.toggle('abbreviated', needed);
    if (!needed) {
      if (label) input.title = input.dataset.defaultTitle || '';
      label?.remove();
      return;
    }
    if (!label) {
      input.dataset.defaultTitle = input.title;
      label = document.createElement('b');
      label.className = 'number-preview';
      label.setAttribute('aria-hidden', 'true');
      input.after(label);
    }
    label.textContent = F.shortInput(value);
    input.title = String(value);
  }

  function showTip(target) {
    tip.textContent = target.dataset.tip;
    tip.hidden = false;
    position(tip, target, true);
  }
  for (const target of $$('[data-tip]')) {
    target.setAttribute('aria-description', target.dataset.tip);
    target.onfocus = target.onpointerenter = target.onclick = () => showTip(target);
    target.onblur = target.onpointerleave = () => { tip.hidden = true; };
  }

  document.addEventListener('pointerdown', event => {
    if (opener && !opener.contains(event.target) && !flyout.contains(event.target)) closeMenu(false);
    if (!event.target.closest('[data-tip]')) tip.hidden = true;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeMenu();
      tip.hidden = true;
    }
    if (event.key === 'Enter' && !dialog.open && event.target.matches('input[type="text"]')) event.target.blur();
  });
  function hideOverlays(event) {
    if (event.target === flyout) return;
    if (opener) {
      const rect = opener.getBoundingClientRect();
      const box = opener.closest('.drops-scroll')?.getBoundingClientRect();
      const top = Math.max(0, box ? box.top + 40 : 0);
      const bottom = Math.min(innerHeight, box ? box.bottom - 50 : innerHeight);
      if (!opener.isConnected || rect.bottom <= top || rect.top >= bottom) closeMenu(false);
      else position(flyout, opener);
    }
    tip.hidden = true;
  }
  document.addEventListener('scroll', hideOverlays, true);
  window.addEventListener('resize', hideOverlays);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });

  root.RollUI = { $, $$, notify, menu, closeMenu, modal, confirmChange, download, readNumber, previewNumber, showError };
})(globalThis);
