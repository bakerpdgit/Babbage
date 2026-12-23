import { display10 } from '../core/machine.js';
import { columns, expression, noteG, symbol, validate } from '../core/program.js';
import { reference } from '../core/reference.js';
import './deck.css';

const presets = [
  { corrected: false, negate: true },
  { corrected: true, negate: true },
  { corrected: false, negate: false },
  { corrected: true, negate: false },
].map((config) => ({ ...config, cards: noteG(config) }));

const sameCard = (left, right) =>
  left.op === right.op &&
  left.a.id === right.a.id && left.a.restore === right.a.restore &&
  left.b.id === right.b.id && left.b.restore === right.b.restore &&
  left.dest.length === right.dest.length && left.dest.every((id, index) => id === right.dest[index]);

const axisOptions = columns.map((id) => `<option value="${id}">V${id}</option>`).join('');
const routingText = card => expression(card)
  .replace(/V\d+/, v=>v+(card.a.restore?'ᴿ':'ᶜ'))
  .replace(/( [×÷+−] V\d+)/, v=>v+(card.b.restore?'ᴿ':'ᶜ'));
const numberLabel = (number) => String(number).padStart(2, '0');
const strokeLabels = {
  width: 'Check product width',
  signs: 'Read operand signs',
  guard: 'Test rounding guard',
  stamp: 'Set minus sign',
  zero: 'Test result for zero',
  sense: 'Test counter pin',
  compare: 'Compare magnitudes',
  number: 'Read number card',
  load: 'Set initial wheels',
  index: 'Index card',
  read: 'Transfer digits',
  write: 'Set result wheels',
  add: 'Add',
  subtract: 'Subtract',
  count: 'Count turn',
  shift: 'Shift by a decade',
  clear: 'Clear wheels',
};

export function deck(container, onChange, onSkip) {
  let cards = noteG();
  let bootstrap = false;
  let editing = null;
  let current = null;

  const panel = document.createElement('section');
  panel.className = 'note-deck';
  panel.setAttribute('aria-label', 'Note G programme');
  panel.innerHTML = `
    <div class="eyebrow"><span></span> The Bernoulli programme</div>
    <h1>Note G</h1>
    <p class="deck-intro">The published table reverses the operands of operation 4. Compare the two divisions on the Engine.</p>

    <div class="deck-segments" role="group" aria-label="Run mode">
      <button type="button" data-mode="single" aria-description="Use prepared values for B₁, B₃ and B₅" title="Use prepared values for B₁, B₃ and B₅">Single pass</button>
      <button type="button" data-mode="bootstrap" aria-description="Calculate B₁, B₃ and B₅ before B₇" title="Calculate B₁, B₃ and B₅ before B₇">Bootstrap</button>
    </div>
    <div class="deck-controls">
      <div class="deck-control">
        <div class="deck-control-title"><span>Op 04</span> <b data-ratio-label>A₀ ratio</b></div>
        <div class="deck-segments" role="group" aria-label="Operation 4 division order">
          <button type="button" data-ratio="published">Published</button>
          <button type="button" data-ratio="corrected">Corrected</button>
        </div>
      </div>
      <div class="deck-control">
        <div class="deck-control-title"><span>Op 24</span> <b data-sign-label>Result sign</b></div>
        <div class="deck-segments" role="group" aria-label="Operation 24 result sign">
          <button type="button" data-sign="negate">Negate</button>
          <button type="button" data-sign="literal">Literal</button>
        </div>
      </div>
    </div>

    <div class="deck-readout">
      <div class="deck-readout-status"><span data-active>Ready</span><span data-stroke></span></div>
      <div class="deck-values">
        <div><span>V24 · Wheels</span><strong data-wheel>0.0000000000</strong></div>
        <div><span>Exact reference</span><strong data-exact></strong></div>
      </div>
      <div class="deck-values" data-limit style="display:none">
        <div><span>Trip source</span><strong data-source></strong></div>
        <div><span>Keeper</span><strong data-keeper></strong></div>
      </div>
    </div>

    <div class="deck-toolbar">
      <h2>Operation cards</h2>
      <button type="button" data-reset>Reset deck</button>
    </div>
    <div class="deck-table-wrap">
      <table class="deck-table" aria-label="Note G operation cards">
        <thead><tr><th scope="col">Op</th><th scope="col">Store routing · R restore / C clear</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>
    <div class="deck-footer">
      <label>Skip to operation
        <select name="skip">${cards.map(({ number }) => `<option value="${number}">${numberLabel(number)}</option>`).join('')}</select>
      </label>
      <button type="button" data-skip>Go</button>
    </div>
    <p class="deck-credit">Operation sequence from Lovelace’s 1843 table. Executable cards and wheel readings are a reconstruction.</p>

    <dialog class="deck-dialog" aria-labelledby="deck-edit-title">
      <form>
        <div class="eyebrow"><span></span> Variable card</div>
        <h2 id="deck-edit-title"></h2>
        <p class="deck-annotation"></p>
        <label class="deck-form-field">Arithmetic
          <select name="operation">${['+', '-', '*', '/'].map((op) => `<option value="${op}">${symbol(op)}</option>`).join('')}</select>
        </label>
        <div class="deck-form-operands">
          ${['left', 'right'].map((side) => `
            <fieldset>
              <legend>${side === 'left' ? 'Left operand' : 'Right operand'}</legend>
              <select name="${side}" aria-label="${side === 'left' ? 'Left' : 'Right'} Store column">${axisOptions}</select>
              <label class="deck-restore"><input type="checkbox" name="${side}Restore"> Restore after read</label>
            </fieldset>
          `).join('')}
        </div>
        <label class="deck-form-field">Destinations
          <input name="destinations" type="text" required aria-describedby="deck-destination-help" autocomplete="off">
        </label>
        <small id="deck-destination-help">Separate Store columns with commas, such as V4, V5, V6.</small>
        <p class="deck-form-error" role="alert" hidden></p>
        <div class="deck-dialog-actions">
          <button type="button" data-cancel>Cancel</button>
          <button type="submit" class="deck-save">Save card</button>
        </div>
      </form>
    </dialog>`;
  container.replaceChildren(panel);

  const tbody = panel.querySelector('tbody');
  const dialog = panel.querySelector('dialog');
  const form = dialog.querySelector('form');
  const fields = form.elements;
  const error = form.querySelector('.deck-form-error');
  const active = panel.querySelector('[data-active]');
  const stroke = panel.querySelector('[data-stroke]');
  const wheel = panel.querySelector('[data-wheel]');
  const programmeValues = panel.querySelector('.deck-values');
  const limitValues = panel.querySelector('[data-limit]');
  const tripSource = panel.querySelector('[data-source]');
  const keeper = panel.querySelector('[data-keeper]');
  const exact = panel.querySelector('[data-exact]');
  const ratioLabel = panel.querySelector('[data-ratio-label]');
  const signLabel = panel.querySelector('[data-sign-label]');

  const rows = cards.map(({ number }) => {
    const row = document.createElement('tr');
    row.innerHTML = `<th scope="row">${numberLabel(number)}</th><td><button type="button"><span></span><span aria-hidden="true">›</span></button></td>`;
    const button = row.querySelector('button');
    button.addEventListener('click', () => edit(number));
    tbody.append(row);
    return { row, button, routing: button.firstElementChild };
  });

  function config() {
    return {
      cards: structuredClone(cards),
      bootstrap,
      corrected: sameCard(cards[3], presets[1].cards[3]),
      negate: !sameCard(cards[23], presets[2].cards[23]),
    };
  }

  function renderControls() {
    const ratio = ['published', 'corrected'].find((_, index) => sameCard(cards[3], presets[index].cards[3]));
    const sign = ['negate', 'literal'].find((_, index) => sameCard(cards[23], presets[2 * index].cards[23]));
    for (const button of panel.querySelectorAll('[data-mode], [data-ratio], [data-sign]')) {
      const selected = button.dataset.mode
        ? button.dataset.mode === (bootstrap ? 'bootstrap' : 'single')
        : button.dataset.ratio ? button.dataset.ratio === ratio : button.dataset.sign === sign;
      button.setAttribute('aria-pressed', String(selected));
    }
    panel.querySelector('[aria-label="Operation 4 division order"]').dataset.custom = String(!ratio);
    panel.querySelector('[aria-label="Operation 24 result sign"]').dataset.custom = String(!sign);
    ratioLabel.textContent = ratio ? 'A₀ ratio' : 'Custom ratio';
    signLabel.textContent = sign ? 'Result sign' : 'Custom sign';

    const preset = presets.find((candidate) => cards.every((card, index) => sameCard(card, candidate.cards[index])));
    exact.textContent = preset ? reference({ ...preset, bootstrap }).at(-1) : 'Custom deck';
    exact.classList.toggle('deck-custom-result', !preset);
    exact.title = preset ? 'Independent exact result for the selected run' : 'Exact reference applies to the preset card decks';

    for (const [index, card] of cards.entries()) {
      const { button, routing } = rows[index];
      routing.textContent = routingText(card);
      button.setAttribute('aria-label', `Edit operation ${card.number}, ${routing.textContent}`);
      button.title = card.description;
    }
  }

  function setText(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }

  function update(machine) {
    const number = machine && !machine.done ? machine.card?.number : null;
    if (current !== number) {
      if (current) rows[current - 1].routing.textContent = routingText(cards[current - 1]);
      rows[current - 1]?.button.removeAttribute('aria-current');
      rows[number - 1]?.button.setAttribute('aria-current', 'step');
      current = number;
      const target = rows[number - 1]?.row;
      if (target) {
        const list = panel.querySelector('.deck-table-wrap');
        const y = target.getBoundingClientRect().top - list.getBoundingClientRect().top;
        if (y < 25 || y > list.clientHeight - 30) list.scrollTop += y - 35;
      }
    }

    if (number) setText(rows[number - 1].routing, routingText(machine.card));
    let status = machine?.config.limitTrial ? 'Limit test' : 'Ready';
    if (machine?.fault) status = 'Stopped';
    else if (machine?.done) status = 'Complete';
    else if (machine?.stroke.numberPress) status = 'Number ' + numberLabel(machine.stroke.numberPress.number);
    else if (number) status = `Operation ${numberLabel(number)}`;
    setText(active, status);
    setText(stroke, machine?.fault || (machine && !machine.done ? strokeLabels[machine.stroke.kind] || machine.stroke.kind : ''));
    const trial = machine?.config.limitTrial;
    programmeValues.style.display = trial ? 'none' : '';
    limitValues.style.display = trial ? '' : 'none';
    if (trial) {
      const { probe, counter, safety } = machine.stroke;
      const source = trial === 'carry' ? 'A end wire' :
        trial === 'product' ? (machine.stroke.width ? 'P[' + probe.place + '] vs 0' : 'P width') :
          (counter?.trial ? 'Q[' + counter.row + '] vs 9' : 'Q counter');
      setText(tripSource, source);
      const recovery=machine.stroke.recovery
      setText(keeper, recovery&&machine.phi>=342?'Open':recovery&&machine.phi>315?'Withdrawing':safety?.locked ? 'Locked' : safety?.armed ? 'Entering' : 'Open');
      return;
    }
    const result = machine?.axes.V24;
    setText(wheel, result ? display10(result) : '0.0000000000');
  }

  function changed() {
    renderControls();
    update(null);
    onChange();
  }

  function edit(number) {
    editing = number - 1;
    const card = cards[editing];
    dialog.querySelector('h2').textContent = `Operation ${numberLabel(number)}`;
    const printed = {4:'²V₅ ÷ ²V₄ → ¹V₁₁',24:'⁴V₁₃ + ⁰V₂₄ → ¹V₂₄'}[number];
    dialog.querySelector('.deck-annotation').textContent = (printed ? '1843 table · '+printed+'. ' : '') + card.description;
    fields.operation.value = card.op;
    fields.left.value = String(card.a.id);
    fields.right.value = String(card.b.id);
    fields.leftRestore.checked = card.a.restore;
    fields.rightRestore.checked = card.b.restore;
    fields.destinations.value = card.dest.map((id) => `V${id}`).join(', ');
    error.hidden = true;
    dialog.showModal();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const dest = fields.destinations.value.split(',').map((token) => {
      const match = /^V?(\d+)$/i.exec(token.trim());
      return match ? Number(match[1]) : NaN;
    });
    if (!dest.every((id) => columns.includes(id)) || new Set(dest).size !== dest.length) {
      error.textContent = 'Enter distinct Store columns from V1–V13 or V21–V24.';
      error.hidden = false;
      fields.destinations.focus();
      return;
    }

    const next = cards.slice();
    next[editing] = {
      ...cards[editing],
      op: fields.operation.value,
      a: { id: Number(fields.left.value), restore: fields.leftRestore.checked },
      b: { id: Number(fields.right.value), restore: fields.rightRestore.checked },
      dest,
    };
    validate(next);
    dialog.close();
    if (!sameCard(cards[editing], next[editing])) {
      cards = next;
      changed();
    }
  });

  panel.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { mode, ratio, sign, reset, cancel, skip } = button.dataset;
    if (cancel !== undefined) {
      dialog.close();
    } else if (skip !== undefined) {
      onSkip(Number(panel.querySelector('[name="skip"]').value));
    } else if (mode && bootstrap !== (mode === 'bootstrap')) {
      bootstrap = mode === 'bootstrap';
      changed();
    } else if (ratio) {
      const card = presets[Number(ratio === 'corrected')].cards[3];
      if (!sameCard(cards[3], card)) {
        cards[3] = structuredClone(card);
        changed();
      }
    } else if (sign) {
      const card = presets[2 * Number(sign === 'literal')].cards[23];
      if (!sameCard(cards[23], card)) {
        cards[23] = structuredClone(card);
        changed();
      }
    } else if (reset !== undefined && cards.some((card, index) => !sameCard(card, presets[0].cards[index]))) {
      cards = noteG();
      changed();
    }
  });

  renderControls();
  return { update, config };
}
