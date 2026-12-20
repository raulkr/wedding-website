/* Build messages in this tab. Only a click opens WhatsApp, and the sender reviews each draft. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {names, namesHi, city, cityHi, date, siteUrl} = window.WEDDING;
  const live = location.protocol === 'https:' && siteUrl?.replace(/\/$/, '') === location.origin;
  $('previewNote').hidden = live;
  $('couple').textContent = names.join(' & ');
  document.title += ' · ' + $('couple').textContent;

  const hindi = () => $('lang').value === 'hi';
  function original() {
    const hi = hindi();
    const pair = names.map((name, i) => (hi && namesHi?.[i]) || name).join(hi ? ' एवं ' : ' & ');
    const place = (hi && cityHi) || city;
    // Format the wedding's calendar date without shifting it to the sender's timezone.
    const day = date && new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', {
      day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
    }).format(new Date(date + 'T00:00:00Z'));
    const details = [day, place].filter(Boolean).join(' · ');
    const text = hi
      ? ['नमस्कार {name},', pair + ' के शुभ विवाह में आप सपरिवार सादर आमंत्रित हैं। आपकी उपस्थिति और आशीर्वाद से हमारी ख़ुशी दोगुनी हो जाएगी।', details, 'आपका निमंत्रण\n{link}']
      : ['Dear {name},', 'We’re getting married! We’d love to have you and your family with us as we celebrate.', details, 'With love,\n' + pair, '{link}'];
    return text.filter(Boolean).join('\n\n');
  }

  const cleanName = value => value.replace(/[<>{}"\x60\\]/g, '').replace(/\s+/g, ' ').trim();
  // Catch contact details pasted into a public name field by mistake.
  const containsContact = name => /@|(?:\d[ .()\-]*){7}/.test(name);
  function phoneDigits(value) {
    if (!value.trim()) return '';
    const number = value.replace(/[\s()\-]/g, '');
    return /^\+[1-9]\d{7,14}$/.test(number) ? number.slice(1) : null;
  }
  function link(name) {
    const url = new URL('/', location.origin);
    if (name) url.searchParams.set('to', name);
    if (hindi()) url.searchParams.set('lang', 'hi');
    return url.href.replace(/\+/g, '%20');
  }
  function message(name) {
    const template = $('tpl').value.trim() || original();
    const text = template.includes('{link}') ? template : template + '\n\n{link}';
    return text.replace(/\{(name|link)\}/g, (_, key) =>
      key === 'link' ? link(name) : name || (hindi() ? 'मित्रों' : 'friends'));
  }
  function whatsapp(name, phone) {
    if (!live || phone === null) return;
    const url = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message(name));
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  let timer;
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      $('toast').textContent = 'Copied';
      $('toast').classList.add('is-on');
      clearTimeout(timer);
      timer = setTimeout(() => $('toast').classList.remove('is-on'), 1800);
    } catch {
      window.prompt('Select and copy your invitation', text);
    }
  }

  const drafts = new Map();
  const guest = () => cleanName($('gName').value);
  const phone = () => phoneDigits($('gPhone').value);
  function preview() {
    const name = guest();
    const privateName = containsContact(name);
    $('nameError').textContent = privateName ? 'Leave numbers and email addresses out of the guest name.' : '';
    $('gName').setAttribute('aria-invalid', String(privateName));
    const invalid = phone() === null;
    $('phoneError').textContent = invalid ? 'Use + followed by the country code and number, or leave blank.' : '';
    $('gPhone').setAttribute('aria-invalid', String(invalid));
    $('gWa').disabled = !live || invalid || privateName;
    $('gCopy').disabled = $('gLink').disabled = privateName;
    if (privateName) $('gPreview').removeAttribute('href');
    else $('gPreview').href = link(name);
    $('message').lang = $('lang').value;
    $('message').textContent = message(privateName ? '' : name);
  }
  function switchLanguage() {
    $('tpl').lang = $('lang').value;
    $('tpl').value = drafts.get($('lang').value) ?? original();
    preview();
  }
  $('lang').onchange = switchLanguage;
  $('tpl').oninput = () => {
    drafts.set($('lang').value, $('tpl').value);
    preview();
  };
  $('tplReset').onclick = () => {
    drafts.delete($('lang').value);
    switchLanguage();
  };
  $('gName').oninput = $('gPhone').oninput = preview;
  $('gWa').onclick = () => whatsapp(guest(), phone());
  $('gCopy').onclick = () => copy(message(guest()));
  $('gLink').onclick = () => copy(link(guest()));
  switchLanguage();

  const sent = new Set();
  const list = $('bulkList');
  const bulk = $('bulk');
  function resetList() {
    list.replaceChildren();
    $('bulkError').textContent = $('bulkSummary').textContent = '';
  }
  function summary() {
    const count = list.querySelectorAll('input:checked').length;
    $('bulkSummary').textContent = count + ' of ' + list.childElementCount + ' marked sent';
  }
  function row(name, number, key) {
    const item = document.createElement('li');
    function add(parent, tag, cls, text) {
      const el = document.createElement(tag);
      el.className = cls;
      if (text) el.textContent = text;
      parent.append(el);
      return el;
    }
    const who = add(item, 'div', 'bulk-list__name', name);
    if (number) add(who, 'span', 'bulk-list__phone', '+' + number);
    const actions = add(item, 'div', 'bulk-list__actions');
    const whatsappButton = add(actions, 'button', 'btn btn--gold', 'WhatsApp');
    whatsappButton.disabled = !live;
    whatsappButton.onclick = () => whatsapp(name, number);
    const copyButton = add(actions, 'button', 'btn', 'Copy');
    copyButton.setAttribute('aria-label', 'Copy message for ' + name);
    copyButton.onclick = () => copy(message(name));
    const label = add(actions, 'label', 'sent-check');
    const tick = add(label, 'input', '');
    tick.type = 'checkbox';
    label.append('Sent');
    tick.checked = sent.has(key);
    tick.onchange = () => {
      if (tick.checked) sent.add(key);
      else sent.delete(key);
      summary();
    };
    return item;
  }
  bulk.oninput = resetList;
  $('clear').onclick = () => {
    bulk.value = '';
    sent.clear();
    resetList();
  };
  $('bulkGo').onclick = () => {
    resetList();
    const entries = new Map();
    for (const [i, line] of bulk.value.split('\n').entries()) {
      if (!line.trim()) continue;
      const [raw, phone = '', ...extra] = line.split(',');
      const name = cleanName(raw);
      const number = phoneDigits(phone);
      if (!name || name.length > 60 || containsContact(name) || extra.length || number === null) {
        $('bulkError').textContent = 'Check line ' + (i + 1) + '. Use a name of up to 60 characters, optionally followed by a comma and a number starting with + and the country code.';
        return;
      }
      entries.set(JSON.stringify([name, number]), {name, number});
    }
    if (!entries.size) {
      $('bulkError').textContent = 'Add at least one guest name.';
      return;
    }
    for (const [key, {name, number}] of entries) list.append(row(name, number, key));
    summary();
  };
})();
