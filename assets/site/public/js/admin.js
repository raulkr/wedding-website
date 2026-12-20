// Keep the admin key and private replies in this page's memory only.
(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const wedding = window.WEDDING;
  if (!wedding) return;
  const couple = wedding.names.join(' & ');
  $('#names').textContent = couple;
  document.title = 'RSVPs · ' + couple;
  if (!wedding.rsvp) {
    $('#lede').textContent = 'Online RSVPs are turned off for this invitation.';
    return;
  }
  const local = wedding.siteUrl === '' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const live = location.protocol === 'https:' && wedding.siteUrl?.replace(/\/$/, '') === location.origin;
  if (!local && !live) {
    $('#lede').textContent = 'This is a preview. Open the family dashboard on the published site.';
    return;
  }

  const families = new Map([['a', wedding.names[0] + '’s family'], ['b', wedding.names[1] + '’s family']]);
  let session;
  let rows = [];
  let events = new Map();
  let toastTimer;

  function toast(message) {
    $('#toast').textContent = message;
    $('#toast').classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('#toast').classList.remove('is-on'), 3200);
  }

  function signOut(message = '') {
    session?.controller.abort();
    session = null;
    rows = [];
    events.clear();
    $('#groups').replaceChildren();
    $('#stats').replaceChildren();
    $('#toast').classList.remove('is-on');
    $('#toast').textContent = '';
    $('#dash').hidden = true;
    $('#loginCard').hidden = false;
    $('#lede').textContent = local
      ? 'Local test replies only. Use your local admin key.'
      : 'For the family only. Sign in again if you reload this page.';
    $('#loginStatus').textContent = message;
    $('#key').value = '';
  }

  async function api(route, body) {
    const { key, controller } = session;
    const response = await fetch('/api/admin/' + route, {
      method: body ? 'POST' : 'GET',
      body: body && JSON.stringify(body),
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      signal: controller.signal, redirect: 'error', cache: 'no-store',
    });
    const data = await response.json().catch(() => ({}));
    controller.signal.throwIfAborted();
    if (response.status === 401) {
      signOut('Please check your admin key and try again.');
      $('#key').focus();
      throw new DOMException('Signed out', 'AbortError');
    }
    if (!response.ok || !data.ok) throw new Error(data.error || 'Could not load the family dashboard. Check the RSVP setup.');
    return data;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function stats(list) {
    const grid = el('div', 'stats stats--compact');
    const yes = list.filter(row => row.attending);
    const guests = (entries) => entries.reduce((n, row) => n + row.guests, 0);
    function add(label, count) {
      const stat = el('div', 'stat');
      stat.append(el('div', 'stat__num foil', count), el('div', 'stat__label', label));
      grid.append(stat);
    }
    add('Replies', list.length);
    add('Guests coming', guests(yes));
    for (const [id, title] of events) add(title, guests(yes.filter(row => row.events.includes(id))));
    add('Declined', list.length - yes.length);
    return grid;
  }

  // Keep controls in sync while a write or refresh is in progress. Sign out stays available.
  async function run(action) {
    const controls = document.querySelectorAll('#loginForm button, #dash button:not(#logout)');
    controls.forEach(button => button.disabled = true);
    try {
      await action();
    } catch (error) {
      if (error.name === 'AbortError') return;
      if ($('#dash').hidden) signOut(error.message);
      else toast(error.message);
    } finally {
      controls.forEach(button => button.disabled = false);
    }
  }

  function reply(row) {
    const item = el('li', 'rsvp-item');
    const top = el('div', 'rsvp-item__top');
    top.append(
      el('span', 'rsvp-item__name', row.name),
      el('span', 'rsvp-item__badge' + (row.attending ? '' : ' is-no'), row.attending ? 'Coming · ' + row.guests : 'Declined'),
    );
    const details = [
      row.events.map(id => events.get(id)).join(' + '),
      row.phone,
      row.invited_as && row.invited_as !== row.name && 'Invited as ' + row.invited_as,
    ].filter(Boolean);
    item.append(top, el('div', 'rsvp-item__meta', details.join(' · ')));
    if (row.message) item.append(el('p', 'rsvp-item__msg', '“' + row.message + '”'));

    const footer = el('div', 'rsvp-item__foot');
    const tools = el('span', 'rsvp-item__tools');
    if (row.message && row.is_public) {
      const toggle = el('button', 'btn', row.hidden ? 'Show on wall' : 'Hide from wall');
      toggle.addEventListener('click', () => run(async () => {
        await api('visibility', { id: row.id, hidden: !row.hidden });
        row.hidden = !row.hidden;
        toggle.textContent = row.hidden ? 'Show on wall' : 'Hide from wall';
        toast(row.hidden ? 'Hidden from the wall' : 'Showing on the wall');
      }));
      tools.append(toggle);
    } else if (row.message) tools.append(el('span', '', 'Private blessing'));

    const remove = el('button', 'btn btn--danger', 'Delete');
    remove.addEventListener('click', () => {
      if (!confirm('Permanently delete the reply from “' + row.name + '”?')) return;
      run(async () => {
        await api('delete', { id: row.id });
        rows = rows.filter(entry => entry.id !== row.id);
        render();
        toast('Reply deleted');
      });
    });
    tools.append(remove);
    const date = new Date(row.created_at.replace(' ', 'T') + 'Z');
    footer.append(el('time', '', date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })), tools);
    item.append(footer);
    return item;
  }

  function render() {
    events = new Map(wedding.events.map(event => [event.id, event.title]));
    // Keep earlier selections visible if the couple removes an event after receiving replies.
    for (const row of rows) for (const id of row.events) if (!events.has(id)) events.set(id, id);
    $('#stats').replaceChildren(...stats(rows).children);
    $('#empty').hidden = rows.length > 0;
    $('#groups').replaceChildren();
    for (const [side, name] of families) {
      const entries = rows.filter(row => row.side === side);
      const section = el('section', 'tool__card family');
      section.append(el('h2', 'tool__h2', name), stats(entries));
      const list = el('ul', 'rsvp-list');
      for (const entry of entries) list.append(reply(entry));
      section.append(entries.length ? list : el('p', 'muted', 'No replies yet.'));
      $('#groups').append(section);
    }
  }

  async function refresh() {
    const data = await api('rsvps');
    rows = data.rsvps;
    render();
    $('#lede').textContent = 'Each reply covers one party. Event totals count individual guests.';
    $('#loginCard').hidden = true;
    $('#dash').hidden = false;
  }

  function csv() {
    function cell(value) {
      let text = String(value ?? '');
      // Quote cells and prevent spreadsheet formula interpretation of guest-provided strings.
      if (/^[\s\u200b-\u200f]*[=+\-@＝＋－＠]/u.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    }
    const records = [['Family', 'Time (UTC)', 'Name', 'Attending', 'Guests', ...events.values(), 'Phone', 'Blessing', 'Visibility', 'Invited as']];
    for (const [side, title] of families) {
      for (const row of rows.filter(entry => entry.side === side)) {
        const visibility = !row.message ? '' : !row.is_public ? 'Private' : row.hidden ? 'Hidden' : 'Public';
        records.push([title, row.created_at, row.name, row.attending ? 'Yes' : 'No', row.guests,
          ...Array.from(events.keys(), id => row.events.includes(id) ? 'Yes' : ''),
          row.phone, row.message, visibility, row.invited_as]);
      }
    }
    const text = records.map(record => record.map(cell).join(',')).join('\r\n');
    const blob = new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' });
    const link = el('a', '');
    link.href = URL.createObjectURL(blob);
    link.download = 'wedding-rsvps.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  $('#loginForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const key = $('#key').value.trim();
    if (!key || session) return;
    session = { key, controller: new AbortController() };
    $('#key').value = '';
    $('#loginStatus').textContent = 'Opening…';
    run(async () => {
      await refresh();
      $('#everyone').focus();
    });
  });
  $('#refresh').addEventListener('click', () => run(async () => {
    await refresh();
    toast('Updated');
  }));
  $('#csv').addEventListener('click', csv);
  $('#logout').addEventListener('click', () => {
    signOut('Signed out.');
    $('#key').focus();
  });
  window.addEventListener('pagehide', () => signOut());
  signOut();
})();
