import { autoArrange, findViolations } from './arrange';
import { addParsedGuests, addRule, addTable, createEmptyChart, guestName } from './chart';
import { BUY_ME_A_COFFEE_URL, GITHUB_SPONSORS_URL, GUMROAD_PRO_URL, KO_FI_URL } from './config';
import { t, type MessageKey } from './i18n';
import { parseCsvGuests, parsePastedGuests } from './parse';
import { createSampleChart } from './sample';
import { exportChartCsv, loadChart, parseChartJson, saveChart, serializeChart } from './storage';
import type { ChartState, Guest, Locale, Table, Violation } from './types';

let state: ChartState = spreadOverlappingTables(loadChart() ?? createEmptyChart('en'));
let query = '';
let editingGuestId: string | null = null;
let dragGuestId: string | null = null;
let dragGhost: HTMLElement | null = null;
let dragTable: { id: string; dx: number; dy: number } | null = null;

export function startApp(root: HTMLElement): void {
  render(root);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
}

function persist(): void {
  saveChart(state);
}

function spreadOverlappingTables(chart: ChartState): ChartState {
  const overlap = chart.tables.some((table, index) =>
    chart.tables.slice(index + 1).some(
      (other) => Math.abs(table.x - other.x) < 40 && Math.abs(table.y - other.y) < 40,
    ),
  );
  if (!overlap) return chart;
  return {
    ...chart,
    tables: chart.tables.map((table, index) => ({
      ...table,
      x: 3 + (index % 2) * 48,
      y: 3 + Math.floor(index / 2) * 47,
    })),
  };
}

function setState(next: ChartState, root: HTMLElement): void {
  state = next;
  persist();
  render(root);
}

function render(root: HTMLElement): void {
  const locale = state.locale;
  document.documentElement.lang = locale;
  document.title = `${t(locale, 'appName')} · ${state.eventName}`;
  applyStaticCopy(locale);

  const violations = findViolations(state);
  const unassigned = filteredGuests(state.guests.filter((guest) => !guest.tableId));

  root.innerHTML = `
    <header class="topbar no-print">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true"></span>
        <div>
          <strong>${escapeHtml(t(locale, 'appName'))}</strong>
          <p>${escapeHtml(t(locale, 'privacy'))}</p>
        </div>
      </div>
      <div class="topbar-actions">
        <label class="locale">
          <span>${escapeHtml(t(locale, 'language'))}</span>
          <select data-action="locale">
            <option value="en" ${locale === 'en' ? 'selected' : ''}>${escapeHtml(t(locale, 'english'))}</option>
            <option value="ru" ${locale === 'ru' ? 'selected' : ''}>${escapeHtml(t(locale, 'russian'))}</option>
          </select>
        </label>
        <button type="button" class="btn ghost" data-action="print">${escapeHtml(t(locale, 'print'))}</button>
      </div>
    </header>

    <section class="hero no-print">
      <p class="eyebrow">${escapeHtml(t(locale, 'saved'))}</p>
      <h1>${escapeHtml(t(locale, 'appName'))}</h1>
      <p class="lede">${escapeHtml(t(locale, 'tagline'))}</p>
    </section>

    <section class="planner" id="planner">
      <div class="toolbar no-print">
        <label class="event-name">
          <span>${escapeHtml(t(locale, 'eventName'))}</span>
          <input data-action="event-name" value="${escapeHtml(state.eventName)}" />
        </label>
        <div class="toolbar-buttons">
          <button type="button" class="btn primary" data-action="auto">${escapeHtml(t(locale, 'autoArrange'))}</button>
          <button type="button" class="btn" data-action="sample">${escapeHtml(t(locale, 'loadSample'))}</button>
          <button type="button" class="btn" data-action="export-json">${escapeHtml(t(locale, 'exportJson'))}</button>
          <label class="btn file-btn">${escapeHtml(t(locale, 'importJson'))}<input type="file" accept="application/json" data-action="import-json" hidden /></label>
          <button type="button" class="btn" data-action="export-csv">${escapeHtml(t(locale, 'exportCsv'))}</button>
          <button type="button" class="btn ghost" data-action="clear">${escapeHtml(t(locale, 'clearChart'))}</button>
        </div>
        <p class="counts">${escapeHtml(t(locale, 'guestsCount', { count: state.guests.length }))} · ${escapeHtml(t(locale, 'tablesCount', { count: state.tables.length }))}</p>
      </div>

      <div class="workspace">
        <aside class="panel no-print">
          <h2>${escapeHtml(t(locale, 'guests'))}</h2>
          <form class="stack" data-form="guest">
            <input name="name" required placeholder="${escapeHtml(t(locale, 'guestName'))}" />
            <div class="row">
              <input name="group" placeholder="${escapeHtml(t(locale, 'group'))}" />
              <input name="meal" placeholder="${escapeHtml(t(locale, 'meal'))}" />
            </div>
            <input name="notes" placeholder="${escapeHtml(t(locale, 'notes'))}" />
            <button class="btn primary" type="submit">${escapeHtml(t(locale, 'addGuest'))}</button>
          </form>
          <form class="stack" data-form="paste">
            <label>${escapeHtml(t(locale, 'pasteList'))}</label>
            <textarea name="list" rows="4" placeholder="${escapeHtml(t(locale, 'pasteHint'))}"></textarea>
            <button class="btn" type="submit">${escapeHtml(t(locale, 'pasteList'))}</button>
          </form>
          <label class="btn file-btn">${escapeHtml(t(locale, 'importCsv'))}<input type="file" accept=".csv,text/csv" data-action="import-csv" hidden /></label>
          <p class="hint">${escapeHtml(t(locale, 'csvHint'))}</p>
          <input class="search" data-action="search" value="${escapeHtml(query)}" placeholder="${escapeHtml(t(locale, 'searchGuests'))}" />
          <div class="guest-list" data-drop="unassigned">
            <h3>${escapeHtml(t(locale, 'unassigned'))}</h3>
            ${unassigned.length ? unassigned.map((guest) => guestChip(guest, locale)).join('') : `<p class="empty">${escapeHtml(t(locale, 'emptyGuests'))}</p>`}
          </div>
          ${editingGuestId ? guestEditor(locale) : ''}
        </aside>

        <div class="stage-wrap">
          <div class="stage-head">
            <h2>${escapeHtml(t(locale, 'floorPlan'))}</h2>
            <p class="hint no-print">${escapeHtml(t(locale, 'dragHint'))}</p>
          </div>
          <form class="table-form no-print" data-form="table">
            <input name="name" placeholder="${escapeHtml(t(locale, 'tableName'))}" />
            <select name="shape">
              <option value="round">${escapeHtml(t(locale, 'round'))}</option>
              <option value="rect">${escapeHtml(t(locale, 'rect'))}</option>
            </select>
            <input name="capacity" type="number" min="1" max="20" value="8" aria-label="${escapeHtml(t(locale, 'capacity'))}" />
            <button class="btn" type="submit">${escapeHtml(t(locale, 'addTable'))}</button>
          </form>
          <div class="floor" data-floor style="min-height:${Math.max(720, 80 + Math.ceil(Math.max(state.tables.length, 1) / 2) * 430)}px">
            ${state.tables.length ? state.tables.map((table) => tableCard(table, locale, violations)).join('') : `<p class="empty floor-empty">${escapeHtml(t(locale, 'emptyTables'))}</p>`}
          </div>
        </div>

        <aside class="panel no-print">
          <h2>${escapeHtml(t(locale, 'rules'))}</h2>
          <form class="stack" data-form="rule">
            <select name="kind">
              <option value="together">${escapeHtml(t(locale, 'mustTogether'))}</option>
              <option value="apart">${escapeHtml(t(locale, 'mustApart'))}</option>
            </select>
            <select name="guestA">${guestOptions(t(locale, 'guestA'))}</select>
            <select name="guestB">${guestOptions(t(locale, 'guestB'))}</select>
            <button class="btn" type="submit">${escapeHtml(t(locale, 'addRule'))}</button>
          </form>
          <ul class="rule-list">
            ${
              state.rules.length
                ? state.rules
                    .map(
                      (rule) => `
              <li>
                <span>${escapeHtml(rule.kind === 'together' ? t(locale, 'mustTogether') : t(locale, 'mustApart'))}: ${escapeHtml(guestName(state, rule.guestIds[0]))} · ${escapeHtml(guestName(state, rule.guestIds[1]))}</span>
                <button type="button" class="icon-btn" data-action="delete-rule" data-id="${rule.id}" aria-label="${escapeHtml(t(locale, 'delete'))}">×</button>
              </li>`,
                    )
                    .join('')
                : `<li class="empty">${escapeHtml(t(locale, 'emptyRules'))}</li>`
            }
          </ul>
          <h2>${escapeHtml(t(locale, 'violations'))}</h2>
          <ul class="violation-list ${violations.length ? 'has-issues' : ''}">
            ${
              violations.length
                ? violations.map((violation) => `<li>${escapeHtml(describeViolation(violation, locale))}</li>`).join('')
                : `<li class="ok">${escapeHtml(t(locale, 'noViolations'))}</li>`
            }
          </ul>
        </aside>
      </div>
    </section>

    <section class="print-lists">
      <h2>${escapeHtml(state.eventName)} — ${escapeHtml(t(locale, 'tableLists'))}</h2>
      ${state.tables.map((table) => printTable(table, locale)).join('')}
      ${
        state.guests.some((guest) => !guest.tableId)
          ? `<article><h3>${escapeHtml(t(locale, 'unassigned'))}</h3><ul>${state.guests
              .filter((guest) => !guest.tableId)
              .map((guest) => `<li>${escapeHtml(guest.name)}</li>`)
              .join('')}</ul></article>`
          : ''
      }
    </section>

    <section class="support no-print">
      <article class="donate">
        <h2>${escapeHtml(t(locale, 'donateTitle'))}</h2>
        <p>${escapeHtml(t(locale, 'donateBody'))}</p>
        <div class="row">
          ${supportLink(KO_FI_URL, t(locale, 'donateKofi'), true)}
          ${supportLink(BUY_ME_A_COFFEE_URL, t(locale, 'donateCoffee'))}
          ${supportLink(GITHUB_SPONSORS_URL, t(locale, 'donateGithub'))}
        </div>
      </article>
      <article class="pro">
        <h2>${escapeHtml(t(locale, 'proTitle'))}</h2>
        <p>${escapeHtml(t(locale, 'proBody'))}</p>
        ${supportLink(GUMROAD_PRO_URL, t(locale, 'proCta'))}
      </article>
    </section>
  `;

  bind(root);
}

function bind(root: HTMLElement): void {
  root.querySelector<HTMLSelectElement>('[data-action="locale"]')?.addEventListener('change', (event) => {
    const locale = (event.target as HTMLSelectElement).value as Locale;
    setState({ ...state, locale }, root);
  });

  root.querySelector('[data-action="print"]')?.addEventListener('click', () => window.print());
  root.querySelector('[data-action="auto"]')?.addEventListener('click', () => setState(autoArrange(state), root));
  root.querySelector('[data-action="sample"]')?.addEventListener('click', () => {
    if (state.guests.length && !window.confirm(t(state.locale, 'confirmSample'))) return;
    setState(createSampleChart(state.locale), root);
  });
  root.querySelector('[data-action="clear"]')?.addEventListener('click', () => {
    if (!window.confirm(t(state.locale, 'confirmClear'))) return;
    query = '';
    editingGuestId = null;
    setState(createEmptyChart(state.locale), root);
  });
  root.querySelector('[data-action="export-json"]')?.addEventListener('click', () => {
    download('seating-chart.json', serializeChart(state), 'application/json');
  });
  root.querySelector('[data-action="export-csv"]')?.addEventListener('click', () => {
    download('seating-chart.csv', exportChartCsv(state), 'text/csv');
  });
  root.querySelector<HTMLInputElement>('[data-action="event-name"]')?.addEventListener('change', (event) => {
    setState({ ...state, eventName: (event.target as HTMLInputElement).value.trim() || state.eventName }, root);
  });
  root.querySelector<HTMLInputElement>('[data-action="search"]')?.addEventListener('input', (event) => {
    query = (event.target as HTMLInputElement).value;
    render(root);
    root.querySelector<HTMLInputElement>('[data-action="search"]')?.focus();
  });

  root.querySelector<HTMLInputElement>('[data-action="import-json"]')?.addEventListener('change', async (event) => {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      setState(parseChartJson(await file.text()), root);
    } catch {
      window.alert(t(state.locale, 'importError'));
    }
  });

  root.querySelector<HTMLInputElement>('[data-action="import-csv"]')?.addEventListener('change', async (event) => {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const parsed = parseCsvGuests(await file.text());
    setState(addParsedGuests(state, parsed.guests, parsed.rules), root);
  });

  root.querySelector<HTMLFormElement>('[data-form="guest"]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    const name = String(data.get('name') ?? '').trim();
    if (!name) return;
    setState(
      addParsedGuests(state, [
        {
          name,
          group: String(data.get('group') ?? '').trim(),
          meal: String(data.get('meal') ?? '').trim(),
          notes: String(data.get('notes') ?? '').trim(),
        },
      ]),
      root,
    );
  });

  root.querySelector<HTMLFormElement>('[data-form="paste"]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const list = String(new FormData(form).get('list') ?? '');
    setState(addParsedGuests(state, parsePastedGuests(list)), root);
  });

  root.querySelector<HTMLFormElement>('[data-form="table"]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    setState(
      addTable(
        state,
        String(data.get('name') ?? ''),
        String(data.get('shape') ?? 'round') === 'rect' ? 'rect' : 'round',
        Number(data.get('capacity') ?? 8),
      ),
      root,
    );
  });

  root.querySelector<HTMLFormElement>('[data-form="rule"]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (state.guests.length < 2) {
      window.alert(t(state.locale, 'needTwoGuests'));
      return;
    }
    const data = new FormData(event.target as HTMLFormElement);
    const next = addRule(
      state,
      String(data.get('kind')) === 'apart' ? 'apart' : 'together',
      String(data.get('guestA') ?? ''),
      String(data.get('guestB') ?? ''),
    );
    if (!next) {
      window.alert(t(state.locale, 'ruleExists'));
      return;
    }
    setState(next, root);
  });

  root.querySelector<HTMLFormElement>('[data-form="edit-guest"]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!editingGuestId) return;
    const data = new FormData(event.target as HTMLFormElement);
    const guests = state.guests.map((guest) =>
      guest.id === editingGuestId
        ? {
            ...guest,
            name: String(data.get('name') ?? guest.name).trim() || guest.name,
            group: String(data.get('group') ?? '').trim(),
            meal: String(data.get('meal') ?? '').trim(),
            notes: String(data.get('notes') ?? '').trim(),
          }
        : guest,
    );
    editingGuestId = null;
    setState({ ...state, guests }, root);
  });

  root.querySelector('[data-action="cancel-edit"]')?.addEventListener('click', () => {
    editingGuestId = null;
    render(root);
  });

  root.querySelectorAll<HTMLElement>('[data-guest-id]').forEach((chip) => {
    chip.addEventListener('pointerdown', (event) => {
      if ((event.target as HTMLElement).closest('button')) return;
      dragGuestId = chip.dataset.guestId ?? null;
      chip.classList.add('dragging');
      chip.setPointerCapture(event.pointerId);
      dragGhost = chip.cloneNode(true) as HTMLElement;
      dragGhost.classList.add('drag-ghost');
      dragGhost.style.left = `${event.clientX + 12}px`;
      dragGhost.style.top = `${event.clientY + 12}px`;
      document.body.append(dragGhost);
      event.preventDefault();
    });
  });

  root.querySelectorAll<HTMLElement>('[data-table-handle]').forEach((handle) => {
    handle.addEventListener('pointerdown', (event) => {
      const card = handle.closest<HTMLElement>('[data-table-id]');
      const floor = root.querySelector<HTMLElement>('[data-floor]');
      if (!card || !floor) return;
      const rect = card.getBoundingClientRect();
      dragTable = {
        id: card.dataset.tableId ?? '',
        dx: event.clientX - rect.left,
        dy: event.clientY - rect.top,
      };
      handle.setPointerCapture(event.pointerId);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-action="edit-guest"]').forEach((button) => {
    button.addEventListener('click', () => {
      editingGuestId = button.dataset.id ?? null;
      render(root);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-action="delete-guest"]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.id;
      setState(
        {
          ...state,
          guests: state.guests.filter((guest) => guest.id !== id),
          rules: state.rules.filter((rule) => !rule.guestIds.includes(id ?? '')),
        },
        root,
      );
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-action="delete-table"]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.id;
      setState(
        {
          ...state,
          tables: state.tables.filter((table) => table.id !== id),
          guests: state.guests.map((guest) => (guest.tableId === id ? { ...guest, tableId: null } : guest)),
        },
        root,
      );
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-action="delete-rule"]').forEach((button) => {
    button.addEventListener('click', () => {
      setState({ ...state, rules: state.rules.filter((rule) => rule.id !== button.dataset.id) }, root);
    });
  });
}

function onPointerMove(event: PointerEvent): void {
  if (dragGhost) {
    dragGhost.style.left = `${event.clientX + 12}px`;
    dragGhost.style.top = `${event.clientY + 12}px`;
  }
  if (dragTable) {
    const floor = document.querySelector<HTMLElement>('[data-floor]');
    const card = document.querySelector<HTMLElement>(`[data-table-id="${dragTable.id}"]`);
    if (!floor || !card) return;
    const bounds = floor.getBoundingClientRect();
    const x = ((event.clientX - bounds.left - dragTable.dx) / bounds.width) * 100;
    const y = ((event.clientY - bounds.top - dragTable.dy) / bounds.height) * 100;
    card.style.left = `${clamp(x, 0, 78)}%`;
    card.style.top = `${clamp(y, 0, 72)}%`;
  }
}

function onPointerUp(event: PointerEvent): void {
  const root = document.querySelector<HTMLElement>('#app');
  if (!root) return;

  if (dragTable) {
    const card = document.querySelector<HTMLElement>(`[data-table-id="${dragTable.id}"]`);
    const x = Number.parseFloat(card?.style.left ?? '0');
    const y = Number.parseFloat(card?.style.top ?? '0');
    const tables = state.tables.map((table) => (table.id === dragTable?.id ? { ...table, x, y } : table));
    dragTable = null;
    setState({ ...state, tables }, root);
    return;
  }

  if (!dragGuestId) return;
  dragGhost?.remove();
  dragGhost = null;
  const target = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
  const tableDrop = target?.closest<HTMLElement>('[data-drop-table]');
  const unassignedDrop = target?.closest<HTMLElement>('[data-drop="unassigned"]');
  const guestId = dragGuestId;
  dragGuestId = null;
  document.querySelectorAll('.dragging').forEach((node) => node.classList.remove('dragging'));

  if (tableDrop?.dataset.dropTable) {
    setState(
      {
        ...state,
        guests: state.guests.map((guest) =>
          guest.id === guestId ? { ...guest, tableId: tableDrop.dataset.dropTable ?? null } : guest,
        ),
      },
      root,
    );
    return;
  }

  if (unassignedDrop) {
    setState(
      {
        ...state,
        guests: state.guests.map((guest) => (guest.id === guestId ? { ...guest, tableId: null } : guest)),
      },
      root,
    );
  }
}

function guestChip(guest: Guest, locale: Locale): string {
  return `
    <article class="guest-chip" data-guest-id="${guest.id}" title="${escapeHtml([guest.group, guest.meal, guest.notes].filter(Boolean).join(' · '))}">
      <div>
        <strong>${escapeHtml(guest.name)}</strong>
        <p>${escapeHtml([guest.group, guest.meal].filter(Boolean).join(' · ') || t(locale, 'dropHere'))}</p>
      </div>
      <div class="chip-actions no-print">
        <button type="button" class="icon-btn" data-action="edit-guest" data-id="${guest.id}" aria-label="${escapeHtml(t(locale, 'edit'))}">✎</button>
        <button type="button" class="icon-btn" data-action="delete-guest" data-id="${guest.id}" aria-label="${escapeHtml(t(locale, 'delete'))}">×</button>
      </div>
    </article>
  `;
}

function guestEditor(locale: Locale): string {
  const guest = state.guests.find((item) => item.id === editingGuestId);
  if (!guest) return '';
  return `
    <form class="stack editor" data-form="edit-guest">
      <input name="name" value="${escapeHtml(guest.name)}" required />
      <input name="group" value="${escapeHtml(guest.group)}" placeholder="${escapeHtml(t(locale, 'group'))}" />
      <input name="meal" value="${escapeHtml(guest.meal)}" placeholder="${escapeHtml(t(locale, 'meal'))}" />
      <input name="notes" value="${escapeHtml(guest.notes)}" placeholder="${escapeHtml(t(locale, 'notes'))}" />
      <div class="row">
        <button class="btn primary" type="submit">${escapeHtml(t(locale, 'save'))}</button>
        <button class="btn" type="button" data-action="cancel-edit">${escapeHtml(t(locale, 'cancel'))}</button>
      </div>
    </form>
  `;
}

function tableCard(table: Table, locale: Locale, violations: Violation[]): string {
  const seated = filteredGuests(state.guests.filter((guest) => guest.tableId === table.id));
  const over = seated.length > table.capacity || violations.some((item) => item.kind === 'capacity' && item.tableId === table.id);
  const apart = violations.some((item) => item.kind === 'apart' && item.tableId === table.id);
  return `
    <article class="table-card ${table.shape} ${over || apart ? 'warn' : ''}" data-table-id="${table.id}" data-drop-table="${table.id}" style="left:${table.x}%;top:${table.y}%">
      <header data-table-handle>
        <div>
          <strong>${escapeHtml(table.name)}</strong>
          <p>${escapeHtml(t(locale, table.shape === 'round' ? 'round' : 'rect'))} · ${escapeHtml(t(locale, 'seats', { count: state.guests.filter((guest) => guest.tableId === table.id).length, capacity: table.capacity }))}</p>
        </div>
        <button type="button" class="icon-btn no-print" data-action="delete-table" data-id="${table.id}" aria-label="${escapeHtml(t(locale, 'delete'))}">×</button>
      </header>
      <div class="table-guests">
        ${seated.map((guest) => guestChip(guest, locale)).join('') || `<p class="empty">${escapeHtml(t(locale, 'dropHere'))}</p>`}
      </div>
    </article>
  `;
}

function printTable(table: Table, locale: Locale): string {
  const seated = state.guests.filter((guest) => guest.tableId === table.id);
  return `
    <article>
      <h3>${escapeHtml(table.name)}</h3>
      <ul>
        ${seated
          .map(
            (guest) =>
              `<li><strong>${escapeHtml(guest.name)}</strong>${guest.meal ? ` · ${escapeHtml(t(locale, 'mealLabel'))}: ${escapeHtml(guest.meal)}` : ''}${guest.notes ? ` · ${escapeHtml(guest.notes)}` : ''}</li>`,
          )
          .join('')}
      </ul>
    </article>
  `;
}

function guestOptions(placeholder: string): string {
  return `<option value="">${escapeHtml(placeholder)}</option>${state.guests
    .map((guest) => `<option value="${guest.id}">${escapeHtml(guest.name)}</option>`)
    .join('')}`;
}

function describeViolation(violation: Violation, locale: Locale): string {
  if (violation.kind === 'together' || violation.kind === 'apart') {
    return t(locale, violation.kind === 'together' ? 'violationTogether' : 'violationApart', {
      a: guestName(state, violation.guestIds[0] ?? ''),
      b: guestName(state, violation.guestIds[1] ?? ''),
    });
  }
  if (violation.kind === 'capacity') {
    const table = state.tables.find((item) => item.id === violation.tableId);
    return t(locale, 'violationCapacity', {
      table: table?.name ?? '',
      count: violation.guestIds.length,
      capacity: table?.capacity ?? 0,
    });
  }
  return violation.guestIds.length === 1
    ? t(locale, 'violationUnseatedOne')
    : t(locale, 'violationUnseated', { count: violation.guestIds.length });
}

function filteredGuests(guests: Guest[]): Guest[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return guests;
  return guests.filter((guest) =>
    [guest.name, guest.group, guest.meal, guest.notes].some((value) => value.toLowerCase().includes(needle)),
  );
}

function applyStaticCopy(locale: Locale): void {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n as MessageKey | undefined;
    if (key) node.textContent = t(locale, key);
  });
}

function supportLink(url: string, label: string, primary = false): string {
  const href = url.trim();
  if (!href) return '';
  return `<a class="btn${primary ? ' primary' : ''}" href="${escapeHtml(href)}" rel="noopener noreferrer" target="_blank">${escapeHtml(label)}</a>`;
}

function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
