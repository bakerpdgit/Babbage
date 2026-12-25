import { display10 } from '../core/machine.js';
import { address, addresses, mostDestinations, noteG, symbol, validate } from '../core/program.js';
import { reference } from '../core/reference.js';
import { punchNumber, seeds } from '../core/number.js';
import { blank, examples, holes as orders, read, rehearse, write } from './programmes.js';
import { cardPair, numberCard } from './punched.js';
import './deck.css';

// Note G as it was printed, with either correction, and with both.
const presets = [
  { corrected: false, negate: false },
  { corrected: true, negate: false },
  { corrected: false, negate: true },
  { corrected: true, negate: true },
].map((config) => ({ ...config, cards: noteG(config) }));

const sameCard = (left, right) =>
  left.op === right.op &&
  left.a.id === right.a.id && left.a.restore === right.a.restore &&
  left.b.id === right.b.id && left.b.restore === right.b.restore &&
  left.dest.length === right.dest.length && left.dest.every((id, index) => id === right.dest[index]) &&
  [...left.control].sort().join() === [...right.control].sort().join();

// The control holes of a card: short form for the list, full form for the editor.
const short = {
  exit: 'skip on if 0', back: 'back unless 0', landF: 'skips land here', landB: 'loop starts here',
  sweep: 'clear working columns', limit: 'stop unless V3 is 1–4', stop: 'stop', print: 'print',
};
const holes = Object.fromEntries(Object.keys(short).map((k) => [k, [short[k], orders[k][1]]]));
const holeText = (card) => card.control.map((k) => holes[k]?.[0]).filter(Boolean).join(' · ');

const axisOptions = addresses.map((id) => `<option value="${id}">${address(id)}</option>`).join('');
const operandText = ({ id, restore }) => address(id) + (restore ? 'ᴿ' : 'ᶜ');
export const cardText = card => operandText(card.a) + ' ' + symbol(card.op) + ' ' + operandText(card.b) +
  ' → ' + card.dest.map(address).join(', ');
const routingText = cardText;
// A destination is a Store column, or one of the two moving addresses.
const parseAddress = token => addresses.find(id => address(id).toLowerCase() === token.toLowerCase().replace(/\s/g, '')) ??
  addresses.find(id => String(id) === token.replace(/^v/i, '') && address(id) === 'V' + id);
const numberLabel = (number) => String(number).padStart(2, '0');
const strokeLabels = {
  width: 'Check product width',
  address: 'Read Store address',
  signs: 'Read operand signs',
  guard: 'Test rounding guard',
  stamp: 'Set minus sign',
  zero: 'Test result for zero',
  sense: 'Test counter pin',
  compare: 'Compare magnitudes',
  judge: 'Choose next card',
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

// Programmes of the user's own, newest first, kept by this browser alone.
const shelf = 'babbage.programmes', kept = 12;
function recent() {
  try {
    const list = JSON.parse(localStorage.getItem(shelf)) ?? [];
    return list.filter((p) => typeof p?.name === 'string' && typeof p.text === 'string');
  } catch {
    return [];
  }
}
function keep(list) {
  try { localStorage.setItem(shelf, JSON.stringify(list.slice(0, kept))); return true; } catch { return false; }
}
const html = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function deck(container, onChange, onSkip, onGuide) {
  let cards = structuredClone(presets[0].cards);
  let bootstrap = false;
  // Null for Note G, else the name, note and numbers of another programme.
  let own = null;
  let editing = null;
  let current = null;

  const panel = document.createElement('section');
  panel.className = 'note-deck';
  panel.setAttribute('aria-label', 'Programme');
  panel.innerHTML = `
    <div class="eyebrow"><span></span> Programme</div>
    <label class="deck-chooser"><select name="programme" aria-label="Programme"></select></label>
    <div class="deck-files">
      <button type="button" data-new>New</button>
      <button type="button" data-text>Edit text</button>
      <button type="button" data-cards>Punched cards</button>
      <button type="button" data-open>Open</button>
      <button type="button" data-save>Save</button>
      <button type="button" data-forget hidden>Forget</button>
      <input type="file" accept=".txt,text/plain" hidden>
    </div>
    <p class="deck-notice" role="status" hidden></p>
    <h1>Note G</h1>
    <p class="deck-intro"><span></span> <button type="button" class="deck-info" data-about aria-label="More about Note G and its corrections" title="More about Note G and its corrections">i</button></p>

    <div data-note-g>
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
          <button type="button" data-sign="published">Published</button>
          <button type="button" data-sign="corrected">Corrected</button>
        </div>
      </div>
    </div>
    </div>

    <div class="deck-readout">
      <div class="deck-readout-status"><span data-active>Ready</span><span data-stroke></span></div>
      <div class="deck-values">
        <div><span data-wheel-label>V24 · Wheels</span><strong data-wheel>0.0000000000</strong></div>
        <div><span data-exact-label>Exact reference</span><strong data-exact></strong></div>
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
      <table class="deck-table" aria-label="Operation cards">
        <thead><tr><th scope="col">Op</th><th scope="col">Store routing · R restore / C clear</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>
    <div class="deck-footer">
      <label>Skip to operation
        <select name="skip"></select>
      </label>
      <button type="button" data-skip>Go</button>
    </div>
    <p class="deck-credit"></p>
    <section class="deck-sheet" aria-label="Printout">
      <div class="deck-toolbar"><h2>Printout</h2><span data-lines></span></div>
      <p data-unprinted></p>
      <ol tabindex="0" aria-label="Printed lines" hidden></ol>
    </section>

    <dialog class="deck-dialog deck-writer" aria-labelledby="deck-writer-title">
      <form>
        <div class="eyebrow"><span></span> Instructions</div>
        <h2 id="deck-writer-title">Write a programme</h2>
        <p class="deck-annotation">One line makes one pair of cards. A <b>c</b> after a column clears it as it is read. A column must be clear before it receives a result.</p>
        <div class="deck-desk">
          <div>
            <textarea name="programme-text" rows="19" spellcheck="false" wrap="off" aria-label="Programme text"></textarea>
            <p class="deck-verdict" role="status"></p>
          </div>
          <div class="deck-preview">
            <div class="deck-sample" aria-live="off"></div>
            <details><summary>Orders after a card</summary><p>Put these after a semicolon.</p><dl>${Object.values(orders).map(([word, text]) => `<dt>${word}</dt><dd>${text}</dd>`).join('')}</dl></details>
          </div>
        </div>
        <div class="deck-dialog-actions">
          <button type="button" data-guide>Programming guide</button>
          <button type="button" data-cancel>Cancel</button>
          <button type="submit" class="deck-save">Punch and load</button>
        </div>
      </form>
    </dialog>

    <dialog class="deck-dialog deck-about" aria-labelledby="deck-about-title">
      <div class="eyebrow"><span></span> Note G, 1843</div>
      <h2 id="deck-about-title">Two small corrections</h2>
      <p>Ada Lovelace’s table finds the Bernoulli number she calls B₇, which is −1/30. The Engine prints that answer once operations 4 and 24 are both set to Corrected.</p>
      <h3>Operation 4 is a real mistake</h3>
      <p>The table prints V5 ÷ V4. The result written in the same row, (2n − 1) ÷ (2n + 1), needs V4 ÷ V5. We can’t tell if the slip was Lovelace’s, Babbage’s or the printer’s. It is often called the first bug in a published programme.</p>
      <h3>Operation 24 leaves out a minus sign on purpose</h3>
      <p>The table adds V13 to V24, which gives the right size but not the minus sign. That is neither a bug nor a printing error. Lovelace explains that “we are not considering the signs of any of the B’s, merely their numerical magnitude”. Our Engine does print signs, so the corrected card subtracts V13 instead.</p>
      <table>
        <thead><tr><th scope="col">Operation 4</th><th scope="col">Operation 24</th><th scope="col">B₇, single pass</th></tr></thead>
        <tbody>
          <tr><td>Published</td><td>Published</td><td>−0.2206349206</td></tr>
          <tr><td>Corrected</td><td>Published</td><td>0.0333333333</td></tr>
          <tr><td>Published</td><td>Corrected</td><td>0.2206349206</td></tr>
          <tr><td><b>Corrected</b></td><td><b>Corrected</b></td><td><b>−0.0333333333</b></td></tr>
        </tbody>
      </table>
      <h3>Single pass or Bootstrap?</h3>
      <p><b>Single pass</b> is the calculation in the table. It finds only B₇. The three numbers before it, B₁, B₃ and B₅, are put in on number cards.</p>
      <p><b>Bootstrap</b> puts in none of them. The Engine finds B₁, B₃, B₅ and B₇ in turn and uses each answer to work out the next. Lovelace’s text describes this way of going on from one number to the next. A mistake then grows, because every wrong answer spoils the ones after it. With both operations as published, B₇ comes out near −287.7.</p>
      <p class="deck-annotation">Today’s numbering differs. Lovelace’s B₁, B₃, B₅ and B₇ are now called B₂, B₄, B₆ and B₈.</p>
      <div class="deck-dialog-actions"><button type="button" class="deck-save" data-cancel>Close</button></div>
    </dialog>

    <dialog class="deck-dialog deck-chain" aria-labelledby="deck-chain-title">
      <div class="eyebrow"><span></span> Punched cards</div>
      <h2 id="deck-chain-title"></h2>
      <p class="deck-annotation">Every hole is where a feeler of the engine drops through. Rings mark places left whole. On a number card, a nine and a minus need no hole.</p>
      <div class="deck-cards" tabindex="0"></div>
      <div class="deck-dialog-actions"><button type="button" class="deck-save" data-cancel>Close</button></div>
    </dialog>

    <dialog class="deck-dialog deck-card" aria-labelledby="deck-edit-title">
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
        <small id="deck-destination-help">Separate Store columns with commas, such as V4, V5, V6. V20+n follows the figure on V3. V22+k moves on one column after each use.</small>
        <fieldset class="deck-form-holes">
          <legend>After this card</legend>
          ${Object.entries(holes).map(([k, [, text]]) => `<label class="deck-restore"><input type="checkbox" name="control" value="${k}"> ${text}</label>`).join('')}
        </fieldset>
        <div class="deck-sample" data-edit-cards></div>
        <p class="deck-form-error" role="alert" hidden></p>
        <div class="deck-dialog-actions">
          <button type="button" data-cancel>Cancel</button>
          <button type="submit" class="deck-save">Save card</button>
        </div>
      </form>
    </dialog>`;
  container.replaceChildren(panel);

  const tbody = panel.querySelector('tbody');
  const dialog = panel.querySelector('.deck-card');
  const writer = panel.querySelector('.deck-writer');
  const chain = panel.querySelector('.deck-chain');
  const about = panel.querySelector('.deck-about');
  const chooser = panel.querySelector('[name="programme"]');
  const file = panel.querySelector('input[type="file"]');
  const text = writer.querySelector('textarea');
  const verdict = writer.querySelector('.deck-verdict');
  const notice = panel.querySelector('.deck-notice');
  const sheet = panel.querySelector('.deck-sheet');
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

  // The paper as it left the printer, turned so that each number runs across.
  // The zeros in front of a number are on the paper too, but printed faintly here.
  const paper = sheet.querySelector('ol'), lines = [];
  let laid = null;
  function print(machine) {
    const printed = machine?.printer?.lines ?? [];
    const prints = (number) => cards[number - 1]?.control.includes('print');
    const by = (machine?.trace ?? []).map((row) => row.number).filter(prints);
    let same = 0;
    while (same < lines.length && same < printed.length && lines[same] === printed[same]) same++;
    if (laid === cards && same === lines.length && same === printed.length) return;
    laid = machine && cards;
    lines.length = same;
    while (paper.children.length > same) paper.lastChild.remove();
    for (const line of printed.slice(same)) {
      const [, sign, zeros, rest] = line.match(/^(.)(0*(?=\d))?(.*)$/) ?? [, ' ', '', line];
      const card = by[lines.length] ?? (prints(machine.card?.number) ? machine.card.number : 0);
      const item = document.createElement('li');
      item.innerHTML = `<b>${html(sign.replace('-', '−'))}<i>${zeros ?? ''}</i>${html(rest)}</b>` +
        (card ? `<small>Card ${numberLabel(card)} → ${html(cards[card - 1].dest.map(address).join(', '))}</small>` : '');
      paper.append(item);
      lines.push(line);
    }
    paper.hidden = !lines.length;
    paper.scrollTop = paper.scrollHeight;
    setText(sheet.querySelector('[data-lines]'), lines.length ? lines.length + (lines.length === 1 ? ' line' : ' lines') : '');
    const first = cards.find((card) => card.control.includes('print'));
    const empty = sheet.querySelector('[data-unprinted]');
    empty.hidden = lines.length > 0;
    setText(empty, first ? `Nothing printed yet. Card ${numberLabel(first.number)} prints its result.` : 'No card in this programme prints its result.');
  }

  let rows = [];
  function lace() {
    current = null;
    tbody.replaceChildren();
    rows = cards.map(({ number }) => {
      const row = document.createElement('tr');
      row.innerHTML = `<th scope="row">${numberLabel(number)}</th><td><button type="button"><span></span><small></small><span aria-hidden="true">›</span></button></td>`;
      const button = row.querySelector('button');
      button.addEventListener('click', () => edit(number));
      tbody.append(row);
      return { row, button, routing: button.firstElementChild, holes: button.querySelector('small') };
    });
    panel.querySelector('[name="skip"]').innerHTML = cards.map(({ number }) => `<option value="${number}">${numberLabel(number)}</option>`).join('');
  }

  function config() {
    if (own) return { cards: structuredClone(cards), numberCards: own.numbers.map(([id, value]) => punchNumber(id, value)), cardLimit: 1000 };
    return {
      cards: structuredClone(cards),
      bootstrap,
      corrected: sameCard(cards[3], presets[1].cards[3]),
      negate: !sameCard(cards[23], presets[0].cards[23]),
    };
  }

  // The programme as text, whichever it is.
  const written = () => write(own ? { ...own, cards } : { name: 'Note G', note: 'Bernoulli numbers, from Lovelace’s table of 1843.', numbers: seeds(bootstrap), cards });
  function renderChooser() {
    const mine = recent();
    const option = (value, label) => `<option value="${value}">${html(label)}</option>`;
    const lesson = own?.source && !examples.includes(own.source);
    chooser.innerHTML = `<optgroup label="Ada Lovelace, 1843">${option('note', 'Note G · Bernoulli numbers')}</optgroup>` +
      `<optgroup label="Examples">${examples.map((p, i) => option('example ' + i, p.name)).join('')}</optgroup>` +
      (lesson ? `<optgroup label="Programming guide">${option('lesson', own.name)}</optgroup>` : '') +
      (mine.length || own?.mine ? `<optgroup label="Your programmes">${mine.map((p, i) => option('mine ' + i, p.name)).join('')}</optgroup>` : '');
    const index = own?.mine ? mine.findIndex((p) => p.name === own.name) : examples.findIndex((p) => p.name === own?.name);
    chooser.value = !own ? 'note' : lesson ? 'lesson' : (own.mine ? 'mine ' : 'example ') + index;
    panel.querySelector('[data-forget]').hidden = !own?.mine || index < 0;
  }
  function tell(message) {
    notice.textContent = message;
    notice.hidden = !message;
  }
  // Put a programme on the engine. One of the user's own goes to the head of
  // the shelf.
  function load(programme, mine) {
    // An example or a lesson keeps its own text, remarks and all.
    own = programme && { name: programme.name, note: programme.note, numbers: programme.numbers, mine, source: mine ? null : programme };
    cards = structuredClone((programme ?? presets[0]).cards);
    tell('');
    if (mine) shelve();
    lace();
    renderChooser();
    changed();
  }
  function shelve() {
    const list = recent().filter((p) => p.name !== own.name);
    if (!keep([{ name: own.name, text: written() }, ...list])) tell('This browser does not keep programmes. Use Save to make a file.');
  }

  function renderControls() {
    panel.querySelector('[data-note-g]').hidden = !!own;
    panel.classList.toggle('deck-own', !!own);
    panel.querySelector('[data-reset]').hidden = !!own?.mine;
    panel.querySelector('h1').textContent = own?.name ?? 'Note G';
    panel.querySelector('.deck-intro span').textContent = own ? own.note :
      'Ada Lovelace’s published programme needs two small corrections, in operations 4 and 24. Switch both to Corrected to fix them.';
    panel.querySelector('[data-about]').hidden = !!own;
    panel.querySelector('.deck-credit').textContent = own
      ? 'Numbers loaded first: ' + own.numbers.map(([id, value]) => 'V' + id + ' = ' + value.replace('-', '−')).join(', ') + '.'
      : 'Operation sequence from Lovelace’s 1843 table. The punched cards and the machine that reads them are our own construction.';
    panel.querySelector('[data-wheel-label]').textContent = own ? 'Last result' : 'V24 · Wheels';
    panel.querySelector('[data-exact-label]').textContent = own ? 'Cards obeyed' : 'Exact reference';
    const ratio = own ? 'published' : ['published', 'corrected'].find((_, index) => sameCard(cards[3], presets[index].cards[3]));
    const sign = own ? 'published' : ['published', 'corrected'].find((_, index) => sameCard(cards[23], presets[2 * index].cards[23]));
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

    const preset = own ? null : presets.find((candidate) => cards.every((card, index) => sameCard(card, candidate.cards[index])));
    if (!own) exact.textContent = preset ? reference({ ...preset, bootstrap }).at(-1) : 'Custom deck';
    exact.classList.toggle('deck-custom-result', !own && !preset);
    exact.title = own ? 'Cards which the engine has finished' : preset ? 'Independent exact result for the selected run' : 'Exact reference applies to the preset card decks';

    for (const [index, card] of cards.entries()) {
      const { button, routing, holes: note } = rows[index];
      routing.textContent = routingText(card);
      note.textContent = holeText(card);
      button.setAttribute('aria-label', `Edit operation ${card.number}, ${routing.textContent}${note.textContent && ', ' + note.textContent}`);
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
    print(machine);
    if (own) {
      setText(wheel, machine?.trace.at(-1)?.result ?? '—');
      setText(exact, String(machine?.trace.length ?? 0));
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
    const printed = own ? '' : {4:'²V₅ ÷ ²V₄ → ¹V₁₁',24:'⁴V₁₃ + ⁰V₂₄ → ¹V₂₄'}[number];
    dialog.querySelector('.deck-annotation').textContent = (printed ? '1843 table · '+printed+'. ' : '') + card.description;
    fields.operation.value = card.op;
    fields.left.value = String(card.a.id);
    fields.right.value = String(card.b.id);
    fields.leftRestore.checked = card.a.restore;
    fields.rightRestore.checked = card.b.restore;
    fields.destinations.value = card.dest.map(address).join(', ');
    for (const box of fields.control) box.checked = card.control.includes(box.value);
    error.hidden = true;
    sample();
    dialog.showModal();
  }

  // The card as the open form describes it.
  function drafted() {
    const dest = fields.destinations.value.split(',').map((token) => parseAddress(token.trim())).filter((id) => id !== undefined);
    return {
      ...cards[editing],
      op: fields.operation.value,
      a: { id: Number(fields.left.value), restore: fields.leftRestore.checked },
      b: { id: Number(fields.right.value), restore: fields.rightRestore.checked },
      dest: [...new Set(dest)].slice(0, mostDestinations),
      control: [...fields.control].filter((box) => box.checked).map((box) => box.value),
    };
  }
  function sample() {
    const card = drafted();
    form.querySelector('[data-edit-cards]').innerHTML = card.dest.length ? cardPair(card) : '';
  }
  form.addEventListener('input', sample);

  function refuse(text, field) {
    error.textContent = text;
    error.hidden = false;
    field.focus();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const dest = fields.destinations.value.split(',').map((token) => parseAddress(token.trim()));
    if (!dest.every((id) => addresses.includes(id)) || new Set(dest).size !== dest.length) {
      refuse('Enter distinct Store columns from V1–V13 or V21–V24, V20+n or V22+k.', fields.destinations);
      return;
    }
    if (dest.length > mostDestinations) {
      refuse(`A card has room for ${mostDestinations} destinations.`, fields.destinations);
      return;
    }

    const next = cards.slice();
    next[editing] = { ...drafted(), dest };
    try {
      validate(next);
    } catch (reason) {
      refuse(reason.message + '.', fields.control[0]);
      return;
    }
    dialog.close();
    if (!sameCard(cards[editing], next[editing])) {
      cards = next;
      if (own) {
        // An example stays as it is. The change goes to a copy.
        if (!own.mine) own = { ...own, name: 'My ' + own.name.replace(/^The /, ''), mine: true, source: null };
        shelve();
        renderChooser();
      }
      changed();
    }
  });

  // The writing desk: the text, what it would print, and the card which the
  // cursor stands on.
  let draft = null;
  function review() {
    const line = text.value.slice(0, text.selectionStart).split('\n').length;
    const show = writer.querySelector('.deck-sample');
    verdict.className = 'deck-verdict';
    try {
      draft = read(text.value);
      const { lines, results, problem } = rehearse(draft);
      const tail = lines.length ? `Prints ${lines.length} line${lines.length > 1 ? 's' : ''}, the last ${lines.at(-1).trim().replace(/^(-?)0{1,2}(?=\d)/, '$1')}.` : 'It prints nothing: add “print” to a card.';
      verdict.textContent = problem ? 'The engine will stop. ' + problem + '.' : `Ready. ${results.length} cards to obey. ${tail}`;
      if (problem) verdict.classList.add('deck-warning');
    } catch (reason) {
      draft = null;
      verdict.textContent = reason.message + '.';
      verdict.classList.add('deck-error');
    }
    if (!draft) return;
    // Which card or number does this line make?
    const source = text.value.split('\n'), at = (heading) => source.findIndex((l) => new RegExp('^\\s*' + heading + '\\s*:?\\s*$', 'i').test(l)) + 1;
    const made = (from, to) => source.slice(from, to).filter((l) => l.replace(/#.*/, '').trim() && !/^\s*(name|note)\s*:/i.test(l)).length;
    const numbers = at('numbers'), first = at('cards');
    if (line > numbers && (line < first || first < numbers)) {
      const i = Math.max(0, Math.min(draft.numbers.length, made(numbers, line)) - 1);
      show.innerHTML = numberCard(draft.numbers[i], i, draft.numbers);
    } else {
      const i = Math.max(0, Math.min(draft.cards.length, line > first ? made(first, line) : 0) - 1);
      show.innerHTML = cardPair(draft.cards[i]);
    }
  }
  function desk(content) {
    text.value = content;
    writer.showModal();
    text.focus();
    text.setSelectionRange(0, 0);
    text.scrollTop = 0;
    review();
  }
  for (const type of ['input', 'keyup', 'click']) text.addEventListener(type, review);
  writer.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    review();
    if (!draft) { text.focus(); return; }
    // A changed example or Note G becomes a programme of the user's own.
    if (draft.name === 'Note G' || draft.name === own?.source?.name || examples.some((p) => p.name === draft.name)) draft.name = 'My ' + draft.name.replace(/^The /, '');
    writer.close();
    load(draft, true);
  });
  file.addEventListener('change', async () => {
    const [chosen] = file.files;
    file.value = '';
    if (!chosen) return;
    if (chosen.size > 1e5) { tell('That file is too long for a programme.'); return; }
    const content = await chosen.text();
    try {
      const programme = read(content);
      if (programme.name === 'Untitled') programme.name = chosen.name.replace(/\.txt$/i, '');
      load(programme, true);
    } catch (reason) {
      desk(content);
    }
  });
  chooser.addEventListener('change', () => {
    const [kind, index] = chooser.value.split(' ');
    if (kind === 'note') load(null);
    else if (kind === 'example') load(examples[index]);
    else {
      const { text: content } = recent()[index];
      try { load(read(content), true); } catch { desk(content); renderChooser(); }
    }
  });

  panel.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { mode, ratio, sign, reset, cancel, skip } = button.dataset;
    if (cancel !== undefined) {
      button.closest('dialog').close();
    } else if ('about' in button.dataset) {
      about.showModal();
      about.scrollTop = 0;
    } else if ('guide' in button.dataset) {
      onGuide();
    } else if ('new' in button.dataset) {
      desk(blank);
    } else if ('text' in button.dataset) {
      desk(own?.source?.text ?? written());
    } else if ('cards' in button.dataset) {
      const numbers = own?.numbers ?? seeds(bootstrap);
      chain.querySelector('h2').textContent = own?.name ?? 'Note G';
      chain.querySelector('.deck-cards').innerHTML = `<div class="deck-pack">${numbers.map(numberCard).join('')}</div>` +
        cards.map((card) => `<div class="deck-pair">${cardPair(card)}</div>`).join('');
      chain.showModal();
    } else if ('open' in button.dataset) {
      file.click();
    } else if ('save' in button.dataset) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([written()], { type: 'text/plain' }));
      link.download = (own?.name ?? 'Note G').replace(/[^\p{L}\p{N} _-]/gu, '').trim() + '.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } else if ('forget' in button.dataset) {
      if (!confirm('Remove “' + own.name + '” from this browser?')) return;
      keep(recent().filter((p) => p.name !== own.name));
      load(null);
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
      const card = presets[2 * Number(sign === 'corrected')].cards[23];
      if (!sameCard(cards[23], card)) {
        cards[23] = structuredClone(card);
        changed();
      }
    } else if (reset !== undefined && own) {
      load(own.source);
    } else if (reset !== undefined && cards.some((card, index) => !sameCard(card, presets[0].cards[index]))) {
      cards = structuredClone(presets[0].cards);
      changed();
    }
  });

  lace();
  renderChooser();
  renderControls();
  return { update, config, load };
}
