import { autoArrange, findViolations } from './arrange';
import { addParsedGuests, addRule, addTable, createEmptyChart, guestName, parseCapacity, ruleProblem } from './chart';
import { BUY_ME_A_COFFEE_URL, GITHUB_SPONSORS_URL, DONATE_URL, PAYMENT_SCHEDULE_URL, WEDDING_PLANNER_URL } from './config';
import { t, type MessageKey } from './i18n';
import { parseCsvGuests, parsePastedGuests } from './parse';
import { guestMatchesQuery } from './search';
import { createSampleChart } from './sample';
import { exportChartCsv, loadChart, parseChartJson, saveChart, serializeChart } from './storage';
import type { ChartState, Guest, Locale, Table, Violation } from './types';

let state: ChartState = loadChart() ?? createEmptyChart('en');
let query = '';
let editingGuestId: string | null = null;
let editingTableId: string | null = null;
let status: { key: MessageKey; vars?: Record<string, string | number> } | null = null;
let dragGuestId: string | null = null;
let dragGhost: HTMLElement | null = null;
let dragTable: { id: string; dx: number; dy: number } | null = null;
const undoStack: ChartState[] = [];

export function startApp(root: HTMLElement): void {
  render(root);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('beforeprint', fitPrintFloor);
  window.addEventListener('afterprint', resetPrintFloor);
}

function persist(): void {
  saveChart(state);
}

function remember(): void {
  undoStack.push(structuredClone(state));
  if (undoStack.length > 40) undoStack.shift();
}

function setState(next: ChartState, root: HTMLElement, trackUndo = true, keepStatus = false): void {
  if (trackUndo) remember();
  if (!keepStatus) status = null;
  state = next;
  persist();
  render(root);
}

function render(root: HTMLElement): void {
  const locale = state.locale;
  document.documentElement.lang = locale;
  document.title =
    locale === 'ru'
      ? `${t(locale, 'appName')} | ${state.eventName}`
      : `Free Wedding Seating Chart Planner | ${state.eventName}`;
  applyStaticCopy(locale);

  const violations = findViolations(state);
  const unassignedAll = state.guests.filter((guest) => !guest.tableId);
  const unassigned = unassignedAll.filter((guest) => guestMatchesQuery(guest, query));
  const matchCount = state.guests.filter((guest) => guestMatchesQuery(guest, query)).length;
  const chartEmpty = state.guests.length === 0 && state.tables.length === 0;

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
          <select data-action="locale" aria-label="${escapeHtml(t(locale, 'language'))}">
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
      ${chartEmpty ? `<p class="first-run">${escapeHtml(t(locale, 'firstRun'))}</p>` : ''}
    </section>

    <main class="planner" id="planner">
      <div class="toolbar no-print">
        <label class="event-name">
          <span>${escapeHtml(t(locale, 'eventName'))}</span>
          <input data-action="event-name" value="${escapeHtml(state.eventName)}" />
        </label>
        <div class="toolbar-buttons">
          <button type="button" class="btn primary" data-action="auto">${escapeHtml(t(locale, 'autoArrange'))}</button>
          <button type="button" class="btn" data-action="sample">${escapeHtml(t(locale, 'loadSample'))}</button>
          <button type="button" class="btn" data-action="undo" ${undoStack.length ? '' : 'disabled'}>${escapeHtml(t(locale, 'undo'))}</button>
          <button type="button" class="btn" data-action="export-json">${escapeHtml(t(locale, 'exportJson'))}</button>
          <label class="btn file-btn">${escapeHtml(t(locale, 'importJson'))}<input type="file" accept="application/json,.json" data-action="import-json" hidden /></label>
          <button type="button" class="btn" data-action="export-csv">${escapeHtml(t(locale, 'exportCsv'))}</button>
          <button type="button" class="btn ghost" data-action="clear">${escapeHtml(t(locale, 'clearChart'))}</button>
        </div>
        <p class="counts">${escapeHtml(countLabel(locale, 'guest', state.guests.length))} · ${escapeHtml(countLabel(locale, 'table', state.tables.length))}</p>
        ${status ? `<p class="status" role="status">${escapeHtml(t(locale, status.key, status.vars))}</p>` : ''}
      </div>

      <div class="workspace">
        <aside class="panel no-print">
          <h2>${escapeHtml(t(locale, 'guests'))}</h2>
          ${editingGuestId ? guestEditor(locale) : ''}
          <form class="stack" data-form="guest">
            <label>${escapeHtml(t(locale, 'guestName'))}<input name="name" required autocomplete="name" /></label>
            <div class="row">
              <label>${escapeHtml(t(locale, 'group'))}<input name="group" /></label>
              <label>${escapeHtml(t(locale, 'meal'))}<input name="meal" /></label>
            </div>
            <label>${escapeHtml(t(locale, 'notes'))}<input name="notes" /></label>
            <button class="btn primary" type="submit">${escapeHtml(t(locale, 'addGuest'))}</button>
          </form>
          <form class="stack" data-form="paste">
            <label>${escapeHtml(t(locale, 'pasteList'))}
              <textarea name="list" rows="4" placeholder="${escapeHtml(t(locale, 'pasteHint'))}"></textarea>
            </label>
            <button class="btn" type="submit">${escapeHtml(t(locale, 'pasteList'))}</button>
          </form>
          <label class="btn file-btn">${escapeHtml(t(locale, 'importCsv'))}<input type="file" accept=".csv,text/csv" data-action="import-csv" hidden /></label>
          <p class="hint">${escapeHtml(t(locale, 'csvHint'))}</p>
          <label class="search-label">${escapeHtml(t(locale, 'searchGuests'))}
            <input class="search" data-action="search" value="${escapeHtml(query)}" />
          </label>
          ${
            query.trim()
              ? `<p class="hint">${escapeHtml(
                  matchCount === 1
                    ? t(locale, 'searchHitsOne')
                    : matchCount
                      ? t(locale, 'searchHits', { count: matchCount })
                      : t(locale, 'emptySearch'),
                )}</p>`
              : ''
          }
          <div class="guest-list" data-drop="unassigned">
            <h3>${escapeHtml(t(locale, 'unassigned'))}</h3>
            ${unassignedList(unassigned, unassignedAll, locale)}
          </div>
        </aside>

        <div class="stage-wrap">
          <div class="stage-head">
            <h2>${escapeHtml(t(locale, 'floorPlan'))}</h2>
            <p class="hint no-print">${escapeHtml(t(locale, 'dragHint'))}</p>
          </div>
          <form class="table-form no-print" data-form="table">
            <label>${escapeHtml(t(locale, 'tableName'))}<input name="name" /></label>
            <label>${escapeHtml(t(locale, 'shape'))}
              <select name="shape">
                <option value="round">${escapeHtml(t(locale, 'round'))}</option>
                <option value="rect">${escapeHtml(t(locale, 'rect'))}</option>
              </select>
            </label>
            <label>${escapeHtml(t(locale, 'capacity'))}<input name="capacity" type="number" min="1" max="20" value="8" required /></label>
            <button class="btn" type="submit">${escapeHtml(t(locale, 'addTable'))}</button>
          </form>
          ${editingTableId ? tableEditor(locale) : ''}
          <div class="floor" data-floor>
            ${state.tables.length ? state.tables.map((table) => tableCard(table, locale, violations)).join('') : `<p class="empty floor-empty">${escapeHtml(t(locale, 'emptyTables'))}</p>`}
          </div>
        </div>

        <aside class="panel no-print">
          <h2>${escapeHtml(t(locale, 'rules'))}</h2>
          <form class="stack" data-form="rule">
            <label>${escapeHtml(t(locale, 'rules'))}
              <select name="kind">
                <option value="together">${escapeHtml(t(locale, 'mustTogether'))}</option>
                <option value="apart">${escapeHtml(t(locale, 'mustApart'))}</option>
              </select>
            </label>
            <label>${escapeHtml(t(locale, 'guestA'))}<select name="guestA">${guestOptions(t(locale, 'guestA'))}</select></label>
            <label>${escapeHtml(t(locale, 'guestB'))}<select name="guestB">${guestOptions(t(locale, 'guestB'))}</select></label>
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
    </main>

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
          ${supportLink(DONATE_URL, t(locale, 'donateTip'), true)}
          ${supportLink(BUY_ME_A_COFFEE_URL, t(locale, 'donateCoffee'))}
          ${supportLink(GITHUB_SPONSORS_URL, t(locale, 'donateGithub'))}
        </div>
      </article>
      <article class="pro">
        <h2>${escapeHtml(t(locale, 'proTitle'))}</h2>
        <p>${escapeHtml(t(locale, 'proBody'))}</p>
        <div class="row">
          ${supportLink(PAYMENT_SCHEDULE_URL, t(locale, 'proFree'), true)}
          ${supportLink(WEDDING_PLANNER_URL, t(locale, 'proCta'))}
        </div>
      </article>
    </section>
  `;

  bind(root);
  if (editingGuestId) root.querySelector<HTMLElement>('[data-form="edit-guest"]')?.scrollIntoView({ block: 'nearest' });
}

function bind(root: HTMLElement): void {
  root.querySelector<HTMLSelectElement>('[data-action="locale"]')?.addEventListener('change', (event) => {
    const locale = (event.target as HTMLSelectElement).value as Locale;
    setState({ ...state, locale }, root, false);
  });

  root.querySelector('[data-action="print"]')?.addEventListener('click', () => window.print());
  root.querySelector('[data-action="undo"]')?.addEventListener('click', () => {
    const previous = undoStack.pop();
    if (!previous) return;
    status = null;
    setState(previous, root, false);
  });
  root.querySelector('[data-action="auto"]')?.addEventListener('click', () => {
    if (state.tables.length === 0) {
      window.alert(t(state.locale, 'noTables'));
      return;
    }
    if (state.guests.some((guest) => guest.tableId) && !window.confirm(t(state.locale, 'confirmArrange'))) return;
    setState(autoArrange(state), root);
  });
  root.querySelector('[data-action="sample"]')?.addEventListener('click', () => {
    if ((state.guests.length || state.tables.length) && !window.confirm(t(state.locale, 'confirmSample'))) return;
    status = null;
    setState(createSampleChart(state.locale), root);
  });
  root.querySelector('[data-action="clear"]')?.addEventListener('click', () => {
    if (!state.guests.length && !state.tables.length && !state.rules.length) return;
    if (!window.confirm(t(state.locale, 'confirmClear'))) return;
    query = '';
    editingGuestId = null;
    editingTableId = null;
    status = null;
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
    status = null;
    const cursor = (event.target as HTMLInputElement).selectionStart ?? query.length;
    render(root);
    const input = root.querySelector<HTMLInputElement>('[data-action="search"]');
    input?.focus();
    input?.setSelectionRange(cursor, cursor);
  });

  root.querySelector<HTMLInputElement>('[data-action="import-json"]')?.addEventListener('change', async (event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const next = parseChartJson(await file.text());
      if ((state.guests.length || state.tables.length) && !window.confirm(t(state.locale, 'confirmImport'))) return;
      status = null;
      setState(next, root);
    } catch {
      window.alert(t(state.locale, 'importError'));
    }
  });

  root.querySelector<HTMLInputElement>('[data-action="import-csv"]')?.addEventListener('change', async (event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const parsed = parseCsvGuests(await file.text());
    const before = state.guests.length;
    const next = addParsedGuests(state, parsed.guests, parsed.rules);
    setImportStatus(before, next.guests.length, parsed.guests.length);
    setState(next, root, true, true);
  });

  root.querySelector<HTMLFormElement>('[data-form="guest"]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    const name = String(data.get('name') ?? '').trim();
    if (!name) return;
    const before = state.guests.length;
    const next = addParsedGuests(state, [
      {
        name,
        group: String(data.get('group') ?? '').trim(),
        meal: String(data.get('meal') ?? '').trim(),
        notes: String(data.get('notes') ?? '').trim(),
      },
    ]);
    if (next.guests.length === before) status = { key: 'importedNone' };
    setState(next, root, true, next.guests.length === before);
  });

  root.querySelector<HTMLFormElement>('[data-form="paste"]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const list = String(new FormData(form).get('list') ?? '');
    const before = state.guests.length;
    const parsed = parsePastedGuests(list);
    const next = addParsedGuests(state, parsed);
    setImportStatus(before, next.guests.length, parsed.length);
    setState(next, root, true, true);
  });

  root.querySelector<HTMLFormElement>('[data-form="table"]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const capacity = parseCapacity(data.get('capacity'));
    if (capacity === null) {
      window.alert(t(state.locale, 'capacityInvalid'));
      return;
    }
    setState(
      addTable(
        state,
        String(data.get('name') ?? ''),
        String(data.get('shape') ?? 'round') === 'rect' ? 'rect' : 'round',
        capacity,
        state.locale,
      ),
      root,
    );
  });

  root.querySelector<HTMLFormElement>('[data-form="rule"]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const kind = String(data.get('kind')) === 'apart' ? 'apart' : 'together';
    const guestA = String(data.get('guestA') ?? '');
    const guestB = String(data.get('guestB') ?? '');
    const problem = ruleProblem(state, kind, guestA, guestB);
    if (problem) {
      window.alert(t(state.locale, problem));
      return;
    }
    const next = addRule(state, kind, guestA, guestB);
    if (next) setState(next, root);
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
            tableId: String(data.get('tableId') ?? '') || null,
          }
        : guest,
    );
    editingGuestId = null;
    setState({ ...state, guests }, root);
  });

  root.querySelector<HTMLFormElement>('[data-form="edit-table"]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!editingTableId) return;
    const data = new FormData(event.target as HTMLFormElement);
    const capacity = parseCapacity(data.get('capacity'));
    if (capacity === null) {
      window.alert(t(state.locale, 'capacityInvalid'));
      return;
    }
    const tables = state.tables.map((table) =>
      table.id === editingTableId
        ? {
            ...table,
            name: String(data.get('name') ?? table.name).trim() || table.name,
            shape: String(data.get('shape')) === 'rect' ? 'rect' as const : 'round' as const,
            capacity,
          }
        : table,
    );
    editingTableId = null;
    setState({ ...state, tables }, root);
  });

  root.querySelector('[data-action="cancel-edit"]')?.addEventListener('click', () => {
    editingGuestId = null;
    render(root);
  });
  root.querySelector('[data-action="cancel-table-edit"]')?.addEventListener('click', () => {
    editingTableId = null;
    render(root);
  });

  root.querySelectorAll<HTMLElement>('[data-guest-id]').forEach((chip) => {
    chip.addEventListener('pointerdown', (event) => {
      if ((event.target as HTMLElement).closest('button, select, option')) return;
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

  root.querySelectorAll<HTMLSelectElement>('[data-action="seat-guest"]').forEach((select) => {
    select.addEventListener('change', () => {
      const guestId = select.dataset.id;
      const tableId = select.value || null;
      setState(
        {
          ...state,
          guests: state.guests.map((guest) => (guest.id === guestId ? { ...guest, tableId } : guest)),
        },
        root,
      );
    });
    select.addEventListener('pointerdown', (event) => event.stopPropagation());
  });

  root.querySelectorAll<HTMLElement>('[data-table-handle]').forEach((handle) => {
    handle.addEventListener('pointerdown', (event) => {
      if ((event.target as HTMLElement).closest('button')) return;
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

  root.querySelectorAll<HTMLButtonElement>('[data-action="edit-table"]').forEach((button) => {
    button.addEventListener('click', () => {
      editingTableId = button.dataset.id ?? null;
      render(root);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-action="delete-guest"]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.id;
      const guest = state.guests.find((item) => item.id === id);
      if (!guest || !window.confirm(t(state.locale, 'confirmDeleteGuest', { name: guest.name }))) return;
      if (editingGuestId === id) editingGuestId = null;
      setState(
        {
          ...state,
          guests: state.guests.filter((item) => item.id !== id),
          rules: state.rules.filter((rule) => !rule.guestIds.includes(id ?? '')),
        },
        root,
      );
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-action="delete-table"]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      const id = button.dataset.id;
      const table = state.tables.find((item) => item.id === id);
      if (!table || !window.confirm(t(state.locale, 'confirmDeleteTable', { name: table.name }))) return;
      if (editingTableId === id) editingTableId = null;
      setState(
        {
          ...state,
          tables: state.tables.filter((item) => item.id !== id),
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
    autoScroll(event.clientY);
  }
  if (dragTable) {
    const floor = document.querySelector<HTMLElement>('[data-floor]');
    const card = document.querySelector<HTMLElement>(`[data-table-id="${dragTable.id}"]`);
    if (!floor || !card) return;
    const bounds = floor.getBoundingClientRect();
    const maxX = Math.max(0, 100 - (card.offsetWidth / bounds.width) * 100);
    const maxY = Math.max(0, 100 - (card.offsetHeight / bounds.height) * 100);
    const x = ((event.clientX - bounds.left - dragTable.dx) / bounds.width) * 100;
    const y = ((event.clientY - bounds.top - dragTable.dy) / bounds.height) * 100;
    card.style.left = `${clamp(x, 0, maxX)}%`;
    card.style.top = `${clamp(y, 0, maxY)}%`;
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

function fitPrintFloor(): void {
  const floor = document.querySelector<HTMLElement>('[data-floor]');
  const stage = floor?.parentElement;
  if (!floor || !stage) return;
  resetPrintFloor();
  const maxHeight = 920;
  const scale = Math.min(1, maxHeight / Math.max(floor.scrollHeight, 1));
  if (scale < 0.999) {
    floor.style.transform = `scale(${scale})`;
    floor.style.width = `${100 / scale}%`;
    stage.style.height = `${floor.scrollHeight * scale}px`;
  }
}

function resetPrintFloor(): void {
  const floor = document.querySelector<HTMLElement>('[data-floor]');
  const stage = floor?.parentElement;
  if (floor) {
    floor.style.transform = '';
    floor.style.width = '';
  }
  if (stage) stage.style.height = '';
}

function autoScroll(clientY: number): void {
  const edge = 72;
  if (clientY < edge) window.scrollBy(0, -18);
  else if (clientY > window.innerHeight - edge) window.scrollBy(0, 18);
}

function unassignedList(visible: Guest[], all: Guest[], locale: Locale): string {
  if (state.guests.length === 0) return `<p class="empty">${escapeHtml(t(locale, 'emptyGuests'))}</p>`;
  if (all.length === 0) return `<p class="empty">${escapeHtml(t(locale, 'emptyUnassigned'))}</p>`;
  if (visible.length === 0) return `<p class="empty">${escapeHtml(query.trim() ? t(locale, 'emptySearch') : t(locale, 'emptyUnassigned'))}</p>`;
  return visible.map((guest) => guestChip(guest, locale)).join('');
}

function guestChip(guest: Guest, locale: Locale, compact = false): string {
  const match = query.trim() && guestMatchesQuery(guest, query);
  return `
    <article class="guest-chip ${compact ? 'compact' : ''} ${match ? 'match' : ''}" data-guest-id="${guest.id}" title="${escapeHtml([guest.group, guest.meal, guest.notes].filter(Boolean).join(' · '))}">
      <div>
        <strong>${escapeHtml(guest.name)}</strong>
        ${guest.group && !compact ? `<p>${escapeHtml(guest.group)}</p>` : ''}
        <div class="badges">
          ${guest.meal ? `<span class="badge meal" title="${escapeHtml(t(locale, 'mealBadge'))}">${escapeHtml(guest.meal)}</span>` : ''}
          ${guest.notes ? `<span class="badge note" title="${escapeHtml(guest.notes)}">${escapeHtml(guest.notes)}</span>` : ''}
        </div>
        <label class="seat-label no-print ${compact ? 'compact' : ''}">${compact ? '' : escapeHtml(t(locale, 'seatAt'))}
          <select data-action="seat-guest" data-id="${guest.id}" aria-label="${escapeHtml(t(locale, 'seatAt'))}">
            <option value="">${escapeHtml(t(locale, 'unseat'))}</option>
            ${state.tables
              .map(
                (table) =>
                  `<option value="${table.id}" ${guest.tableId === table.id ? 'selected' : ''}>${escapeHtml(table.name)}</option>`,
              )
              .join('')}
          </select>
        </label>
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
      <label>${escapeHtml(t(locale, 'guestName'))}<input name="name" value="${escapeHtml(guest.name)}" required /></label>
      <label>${escapeHtml(t(locale, 'group'))}<input name="group" value="${escapeHtml(guest.group)}" /></label>
      <label>${escapeHtml(t(locale, 'meal'))}<input name="meal" value="${escapeHtml(guest.meal)}" /></label>
      <label>${escapeHtml(t(locale, 'notes'))}<input name="notes" value="${escapeHtml(guest.notes)}" /></label>
      <label>${escapeHtml(t(locale, 'seatAt'))}
        <select name="tableId">
          <option value="">${escapeHtml(t(locale, 'unseat'))}</option>
          ${state.tables
            .map(
              (table) =>
                `<option value="${table.id}" ${guest.tableId === table.id ? 'selected' : ''}>${escapeHtml(table.name)}</option>`,
            )
            .join('')}
        </select>
      </label>
      <div class="row">
        <button class="btn primary" type="submit">${escapeHtml(t(locale, 'save'))}</button>
        <button class="btn" type="button" data-action="cancel-edit">${escapeHtml(t(locale, 'cancel'))}</button>
      </div>
    </form>
  `;
}

function tableEditor(locale: Locale): string {
  const table = state.tables.find((item) => item.id === editingTableId);
  if (!table) return '';
  return `
    <form class="stack editor no-print" data-form="edit-table">
      <strong>${escapeHtml(t(locale, 'editTable'))}</strong>
      <label>${escapeHtml(t(locale, 'tableName'))}<input name="name" value="${escapeHtml(table.name)}" /></label>
      <label>${escapeHtml(t(locale, 'shape'))}
        <select name="shape">
          <option value="round" ${table.shape === 'round' ? 'selected' : ''}>${escapeHtml(t(locale, 'round'))}</option>
          <option value="rect" ${table.shape === 'rect' ? 'selected' : ''}>${escapeHtml(t(locale, 'rect'))}</option>
        </select>
      </label>
      <label>${escapeHtml(t(locale, 'capacity'))}<input name="capacity" type="number" min="1" max="20" value="${table.capacity}" required /></label>
      <div class="row">
        <button class="btn primary" type="submit">${escapeHtml(t(locale, 'save'))}</button>
        <button class="btn" type="button" data-action="cancel-table-edit">${escapeHtml(t(locale, 'cancel'))}</button>
      </div>
    </form>
  `;
}

function tableCard(table: Table, locale: Locale, violations: Violation[]): string {
  const seated = state.guests.filter((guest) => guest.tableId === table.id);
  const over = seated.length > table.capacity || violations.some((item) => item.kind === 'capacity' && item.tableId === table.id);
  const apart = violations.some((item) => item.kind === 'apart' && item.tableId === table.id);
  return `
    <article class="table-card ${table.shape} ${over || apart ? 'warn' : ''}" data-table-id="${table.id}" data-drop-table="${table.id}">
      <header data-table-handle>
        <div>
          <strong>${escapeHtml(table.name)}</strong>
          <p>${escapeHtml(t(locale, table.shape === 'round' ? 'round' : 'rect'))} · ${escapeHtml(t(locale, 'seats', { count: seated.length, capacity: table.capacity }))}</p>
        </div>
        <div class="chip-actions no-print">
          <button type="button" class="icon-btn" data-action="edit-table" data-id="${table.id}" aria-label="${escapeHtml(t(locale, 'editTable'))}">✎</button>
          <button type="button" class="icon-btn" data-action="delete-table" data-id="${table.id}" aria-label="${escapeHtml(t(locale, 'delete'))}">×</button>
        </div>
      </header>
      <div class="table-guests">
        ${seated.map((guest) => guestChip(guest, locale, true)).join('') || `<p class="empty">${escapeHtml(t(locale, 'dropHere'))}</p>`}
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
              `<li><strong>${escapeHtml(guest.name)}</strong>${guest.group ? ` · ${escapeHtml(guest.group)}` : ''}${guest.meal ? ` · ${escapeHtml(t(locale, 'mealLabel'))}: ${escapeHtml(guest.meal)}` : ''}${guest.notes ? ` · ${escapeHtml(guest.notes)}` : ''}</li>`,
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
  if (violation.kind === 'family') {
    const group = state.guests.find((guest) => guest.id === violation.guestIds[0])?.group ?? '';
    return t(locale, 'violationFamily', { group });
  }
  return violation.guestIds.length === 1
    ? t(locale, 'violationUnseatedOne')
    : t(locale, 'violationUnseated', { count: violation.guestIds.length });
}

function setImportStatus(before: number, after: number, attempted: number): void {
  const added = after - before;
  const skipped = Math.max(0, attempted - added);
  if (!added) status = { key: 'importedNone' };
  else if (skipped === 1) status = { key: 'importedGuestsSkippedOne', vars: { count: added } };
  else if (skipped > 1) status = { key: 'importedGuestsSkipped', vars: { count: added, skipped } };
  else if (added === 1) status = { key: 'importedGuestsOne' };
  else status = { key: 'importedGuests', vars: { count: added } };
}

function countLabel(locale: Locale, kind: 'guest' | 'table', count: number): string {
  if (kind === 'guest') return count === 1 ? t(locale, 'guestsCountOne') : t(locale, 'guestsCount', { count });
  return count === 1 ? t(locale, 'tablesCountOne') : t(locale, 'tablesCount', { count });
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
