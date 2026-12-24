
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => ctx.querySelectorAll(sel);
const money = v => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP' }).format(v);

const STORAGE_KEY = 'gastosMensuales';
const state = { items: [] };

// los ejemplos solo se cargan la primera vez; después se usa lo guardado
function load() {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) state.items = saved;
    else seed();
}

function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
}

function seed() {
    state.items = [
        mk('2025-10-01', 'Almuerzo', 'Alimentación', 'Tarjeta', 32000, false),
        mk('2025-10-02', 'Bus', 'Transporte', 'Efectivo', 3000, true),
        mk('2025-10-03', 'Luz', 'Servicios', 'Transferencia', 86000, true),
    ];
}

function mk(date, desc, category, pay, amount, recurring) {
    return { id: crypto.randomUUID(), date, desc, category, pay, amount, recurring };
}

function render(rows) {
    const tbody = $('#tbody');
    const tpl = $('#rowTpl');
    const frag = document.createDocumentFragment();
    rows.forEach(it => {
        const tr = tpl.content.firstElementChild.cloneNode(true);
        tr.dataset.id = it.id;
        tr.querySelector('.c-date').textContent = it.date;
        tr.querySelector('.c-desc').textContent = it.desc;
        tr.querySelector('.c-cat').textContent = it.category;
        tr.querySelector('.c-pay').textContent = it.pay;
        tr.querySelector('.c-amt').textContent = money(it.amount);
        tr.querySelector('.c-rec').textContent = it.recurring ? 'Sí' : 'No';
        frag.appendChild(tr);
    });
    tbody.replaceChildren(frag);
}

function applyFilters() {
    const fd = new FormData($('#filterForm'));
    const q = (fd.get('q') || '').toString().toLowerCase();
    const cat = (fd.get('category') || '').toString();
    // en su máximo el control muestra ∞, así que no hay límite
    const max = Number(fd.get('max')) >= 1_000_000 ? Infinity : Number(fd.get('max'));
    const onlyRec = !!fd.get('onlyRec');

    const out = state.items.filter(it =>
        (!q || it.desc.toLowerCase().includes(q)) &&
        (!cat || it.category === cat) &&
        it.amount <= max &&
        (!onlyRec || it.recurring)
    );
    render(out);
}

function toEditRow(tr, item) {
    const editTr = document.createElement('tr');
    editTr.className = 'row';
    editTr.setAttribute('data-id', item.id);
    editTr.innerHTML = `
    <td><input name="date" type="date" value="${item.date}"></td>
    <td><input name="desc" type="text"></td>
    <td>
      <select name="category">
        ${['Alimentación', 'Transporte', 'Servicios', 'Ocio', 'Salud'].map(c =>
        `<option ${c === item.category ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
    </td>
    <td>
      <select name="pay">
        ${['Efectivo', 'Tarjeta', 'Transferencia'].map(p =>
            `<option ${p === item.pay ? 'selected' : ''}>${p}</option>`).join('')}
      </select>
    </td>
    <td><input name="amount" type="number" min="0" step="0.01" value="${item.amount}"></td>
    <td><label><input name="recurring" type="checkbox" ${item.recurring ? 'checked' : ''}> Rec</label></td>
    <td>
      <button data-action="save">Guardar</button>
      <button data-action="cancel">Cancelar</button>
    </td>`;
    // se asigna aparte para que las comillas no corten el atributo value
    editTr.querySelector('[name="desc"]').value = item.desc;
    tr.replaceWith(editTr);
}

function saveEdit(tr) {
    const id = tr.dataset.id;
    const it = state.items.find(x => x.id === id);
    it.date = tr.querySelector('[name="date"]').value;
    it.desc = tr.querySelector('[name="desc"]').value.trim();
    it.category = tr.querySelector('[name="category"]').value;
    it.pay = tr.querySelector('[name="pay"]').value;
    it.amount = Number(tr.querySelector('[name="amount"]').value);
    it.recurring = tr.querySelector('[name="recurring"]').checked;
    save();
    applyFilters();
}

function initTheme() {
    $('#accent').addEventListener('input', e => {
        document.documentElement.style.setProperty('--accent', e.target.value);
    });
    $('#themeToggle').addEventListener('click', () => {
        document.body.classList.toggle('theme-dark');
    });
}

function init() {
    load();
    initTheme();
    render(state.items);

    const maxRange = $('#maxRange'), maxOut = $('#maxOut');
    maxRange.addEventListener('input', () => {
        const v = Number(maxRange.value);
        maxOut.textContent = v >= 1_000_000 ? '∞' : money(v);
    });

    $('#filterForm').addEventListener('submit', e => { e.preventDefault(); applyFilters(); });
    $('#filterForm').addEventListener('change', applyFilters);

    $('#createForm').addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        if (!fd.get('pay')) { e.currentTarget.reportValidity(); return; }
        const item = mk(
            fd.get('date').toString(),
            fd.get('desc').toString(),
            fd.get('category').toString(),
            fd.get('pay').toString(),
            Number(fd.get('amount')),
            !!fd.get('recurring')
        );
        state.items.unshift(item);
        save();
        applyFilters();
        e.currentTarget.reset();
    });

    $('#clearBtn').addEventListener('click', () => $('#createForm').reset());

    $('#tbody').addEventListener('click', e => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        e.preventDefault();

        const tr = btn.closest('tr');
        const id = tr.dataset.id;
        const item = state.items.find(x => x.id === id);
        const act = btn.dataset.action;

        if (act === 'del') {
            state.items = state.items.filter(x => x.id !== id);
            save();
            tr.remove();
        }

        if (act === 'clone') {
            const copy = { ...item, id: crypto.randomUUID(), desc: item.desc + ' (copia)' };
            const idx = state.items.findIndex(x => x.id === id);
            state.items.splice(idx + 1, 0, copy);
            save();
            const cloneNode = tr.cloneNode(true);
            cloneNode.dataset.id = copy.id;
            cloneNode.querySelector('.c-desc').textContent = copy.desc;
            tr.insertAdjacentElement('afterend', cloneNode);
        }

        if (act === 'edit') {
            toEditRow(tr, item);
        }

        if (act === 'save') {
            saveEdit(tr);
        }

        if (act === 'cancel') {
            applyFilters();
        }
    }, true);


    document.addEventListener('click', function (ev) { /* ev.target, ev.currentTarget */ });
}

document.addEventListener('DOMContentLoaded', init);
