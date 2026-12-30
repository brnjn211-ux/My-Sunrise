// Booking page: a request that My Sunrise approves by hand. A few choices, then a filled-in WhatsApp message. Nothing is sent or stored on a server.
(() => {
    const WHATSAPP = '18682962467';
    const OVERNIGHT_MAX = 12;
    const DAY_MAX = 50;
    const INCLUDED = 6;
    const STORE = 'ms-booking';

    // days: allowed arrival days, 0 = Sunday. null = any day.
    const TRIPS = {
        weekend: { name: 'Weekend stay', message: 'Weekend stay (Fri-Sun)', days: [5], nights: 2, price: 'TTD 3,000', deposit: 'TTD 1,500', rule: 'Weekend stays start on a Friday.' },
        weekday: { name: 'Weekday stay', message: 'Weekday stay (Mon-Thu)', days: [1], nights: 3, price: 'TTD 3,000', deposit: 'TTD 1,500', rule: 'Weekday stays start on a Monday.' },
        night: { name: 'Single night', message: 'Single night', days: null, nights: 1, price: 'TTD 2,000', deposit: 'TTD 1,000', rule: "Pick any night. We'll confirm it's open." },
        daypass: { name: 'Day pass', message: 'Day pass', days: [1, 2, 3, 4], nights: 0, price: 'TTD 1,000', deposit: 'TTD 1,000', rule: 'Day passes run Monday to Thursday.' }
    };
    const SOURCES = { ig: 'Instagram', fb: 'Facebook', tt: 'TikTok' };
    const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    const $ = (id) => document.getElementById(id);
    const read = (key) => { try { return sessionStorage.getItem(key); } catch { return null; } };
    const write = (key, value) => { try { sessionStorage.setItem(key, value); } catch { /* storage blocked: the form still works */ } };

    // ---- Dates are plain YYYY-MM-DD strings, worked out in UTC so no time zone can shift the day ----
    const addDays = (iso, n) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);
    const weekday = (iso) => new Date(iso).getUTCDay();
    const today = () => new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10); // Trinidad is UTC-4 all year
    const show = (iso, withYear = true) => {
        const d = new Date(iso);
        return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)}${withYear ? ` ${d.getUTCFullYear()}` : ''}`;
    };
    const allowed = (trip, iso) => !trip.days || trip.days.includes(weekday(iso));
    const firstDate = (trip) => { let d = today(); while (!allowed(trip, d)) d = addDays(d, 1); return d; };
    const lastDate = () => addDays(today(), 730);
    // A day inside a stay means that stay (Saturday gives its Friday). Otherwise, or if that has passed, the next one.
    const nearest = (trip, iso) => {
        for (let back = 1; back <= trip.nights; back++) {
            const d = addDays(iso, -back);
            if (allowed(trip, d) && d >= today()) return d;
        }
        let d = iso;
        while (!allowed(trip, d)) d = addDays(d, 1);
        return d;
    };

    // adults = age 11 and up, children = 10 and under (free on the boat). second = optional second-choice date.
    const state = { trip: '', date: '', second: '', flexible: false, month: '', adults: 2, children: 0, pets: 'No', name: '' };
    const notes = { date: '', second: '' };

    // ---- Restore answers, then apply ?trip= from the link that was tapped ----
    try {
        const saved = JSON.parse(read(STORE)) || {};
        if (TRIPS[saved.trip]) state.trip = saved.trip;
        if (/^\d{4}-\d\d-\d\d$/.test(saved.date)) state.date = saved.date;
        if (/^\d{4}-\d\d-\d\d$/.test(saved.second)) state.second = saved.second;
        if (typeof saved.name === 'string') state.name = saved.name.slice(0, 60);
        if (/^\d{4}-\d\d$/.test(saved.month)) state.month = saved.month;
        state.flexible = saved.flexible === true;
        if (Number.isInteger(saved.adults) && saved.adults >= 1 && saved.adults <= 99) state.adults = saved.adults;
        if (Number.isInteger(saved.children) && saved.children >= 0 && saved.children <= 99) state.children = saved.children;
        if (saved.pets === 'Yes') state.pets = 'Yes';
    } catch { /* unreadable: start fresh */ }

    const url = new URL(window.location.href);
    const asked = url.searchParams.get('trip');
    if (asked !== null) {
        if (Object.hasOwn(TRIPS, asked)) state.trip = asked;
        // Used once. Otherwise coming back from WhatsApp would undo a different choice made on the page.
        url.searchParams.delete('trip');
        history.replaceState(null, '', url);
    }

    const dateOk = (key = 'date') => {
        const trip = TRIPS[state.trip];
        const iso = state[key];
        return Boolean(trip && iso && iso >= today() && iso <= lastDate() && allowed(trip, iso));
    };
    const dropBadDate = () => ['date', 'second'].forEach((key) => { if (state.trip && state[key] && !dateOk(key)) state[key] = ''; });
    dropBadDate();

    // ---- Month list: this month and the next 12 ----
    const monthSelect = $('flex-month');
    monthSelect.add(new Option('Choose a month', ''));
    for (let i = 0, [y, m] = today().split('-').map(Number); i < 13; i++, m++) {
        if (m > 12) { m = 1; y++; }
        monthSelect.add(new Option(`${MONTHS[m - 1]} ${y}`, `${y}-${String(m).padStart(2, '0')}`));
    }
    if (![...monthSelect.options].some((o) => o.value === state.month)) state.month = '';

    const people = () => state.adults + state.children;
    const isOvernight = () => Boolean(state.trip) && TRIPS[state.trip].nights > 0;
    const groupMax = () => (state.trip && !isOvernight() ? DAY_MAX : OVERNIGHT_MAX);
    const groupText = () => {
        const all = `${people()} ${people() === 1 ? 'person' : 'people'}`;
        return state.children ? `${all} (${state.children} aged 10 and under)` : all;
    };
    const stayText = (key) => {
        if (!dateOk(key)) return '';
        const start = state[key];
        const { nights } = TRIPS[state.trip];
        if (!nights) return show(start);
        const end = addDays(start, nights);
        return `${show(start, start.slice(0, 4) !== end.slice(0, 4))} to ${show(end)}`;
    };
    const datesText = () => {
        if (state.flexible) {
            if (!state.month) return '';
            const [y, m] = state.month.split('-').map(Number);
            return `Flexible, ${MONTHS[m - 1]} ${y}`;
        }
        return stayText('date');
    };
    const secondText = () => (state.flexible || state.second === state.date ? '' : stayText('second'));
    const cleanName = () => state.name.trim().replace(/\s+/g, ' ');
    const message = () => {
        const trip = TRIPS[state.trip];
        const lines = [
            "Hi! I'd like to request My Sunrise.",
            `Name: ${cleanName()}`,
            `Trip: ${trip.message}`,
            `Dates: ${datesText()}`
        ];
        if (secondText()) lines.push(`Second choice: ${secondText()}`);
        lines.push(
            `Group: ${groupText()}`,
            `Pets: ${state.pets}`,
            `Rental: ${trip.price}${people() > INCLUDED ? ', plus TTD 100 per extra person per day' : ''}`,
            `Deposit once approved: ${trip.deposit}, non-refundable`
        );
        const source = SOURCES[read('ms-from')];
        if (source) lines.push(`Found you on: ${source}`);
        return lines.join('\n');
    };

    const tripInputs = [...document.querySelectorAll('input[name="trip"]')];
    const petInputs = [...document.querySelectorAll('input[name="pets"]')];
    const dateInput = $('start-date');
    const secondInput = $('second-date');
    const nameInput = $('guest-name');

    const setText = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };

    const setAttr = (name, value) => [dateInput, secondInput].forEach((input) => { if (input.getAttribute(name) !== value) input.setAttribute(name, value); });

    function render() {
        const trip = TRIPS[state.trip];
        tripInputs.forEach((i) => { i.checked = i.value === state.trip; });
        petInputs.forEach((i) => { i.checked = i.value === state.pets; });

        // step=7 lets browsers that support it grey out every other day
        // Only touched when they change: setting them again restarts a date that is being typed.
        setAttr('min', trip ? firstDate(trip) : today());
        setAttr('max', lastDate());
        setAttr('step', trip && trip.days && trip.days.length === 1 ? '7' : '1');
        [[dateInput, 'date'], [secondInput, 'second']].forEach(([input, key]) => {
            if (input.value !== state[key] && document.activeElement !== input) input.value = state[key];
        });
        if (nameInput.value !== state.name) nameInput.value = state.name;
        setText('start-label', state.trip === 'daypass' ? 'Day' : 'Arrival date');

        $('flexible').checked = state.flexible;
        $('date-row').hidden = state.flexible;
        $('month-row').hidden = !state.flexible;
        monthSelect.value = state.month;

        const endText = (key) => {
            if (!dateOk(key) || !trip.nights) return '';
            return state.trip === 'night'
                ? `Check-out: ${show(addDays(state[key], 1))}, 5:30 pm`
                : `Until ${show(addDays(state[key], trip.nights))}`;
        };
        setText('date-end', endText('date'));
        setText('second-end', endText('second'));
        setText('date-hint', notes.date || (trip ? trip.rule : ''));
        const same = state.second && state.second === state.date;
        setText('second-hint', notes.second || (same ? 'That is the same as your first choice.' : ''));

        const total = people();
        const over = total > groupMax();
        setText('adults', String(state.adults));
        setText('children', String(state.children));
        document.querySelectorAll('[data-count]').forEach((b) => {
            const down = b.dataset.by === '-1';
            const stop = down ? state[b.dataset.count] <= (b.dataset.count === 'adults' ? 1 : 0) : total >= groupMax();
            b.setAttribute('aria-disabled', String(stop));
        });
        const extra = Boolean(trip) && total > INCLUDED;
        const hints = [];
        if (extra) hints.push('Extra guests: TTD 100 per person per day.');
        if (isOvernight() && total === OVERNIGHT_MAX) hints.push('12 people is the most we can take overnight.');
        if (state.trip === 'daypass' && total === DAY_MAX) hints.push('50 people is the most we can take for the day.');
        setText('group-hint', hints.join(' '));
        setText('group-error', over ? `${isOvernight() ? 'Overnight stays are' : 'Day passes are'} for up to ${groupMax()} people. Please lower the number.` : '');

        setText('sum-trip', trip ? trip.name : 'Not chosen yet');
        setText('sum-dates', datesText() || 'Not chosen yet');
        setText('sum-second', secondText());
        $('sum-second-row').hidden = !secondText();
        setText('sum-group', groupText());
        setText('sum-pets', state.pets);
        setText('sum-rental', trip ? trip.price : '');
        $('sum-rental-row').hidden = !trip;
        setText('sum-deposit', trip ? trip.deposit : '');
        $('sum-deposit-row').hidden = !trip;
        $('sum-extra-row').hidden = !extra;

        if (trip) setText('trip-error', '');
        if (datesText()) setText('date-error', '');
        if (cleanName()) setText('name-error', '');
        nameInput.setAttribute('aria-invalid', String(Boolean($('name-error').textContent)));
        dateInput.setAttribute('aria-invalid', String(Boolean($('date-error').textContent)));
        monthSelect.setAttribute('aria-invalid', String(Boolean($('date-error').textContent)));

        const ready = trip && datesText() && !over && cleanName();
        $('whatsapp-btn').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(ready ? message() : "Hi! I'd like to request My Sunrise.")}`;
        write(STORE, JSON.stringify(state));
    }

    // ---- Changes ----
    tripInputs.forEach((input) => input.addEventListener('change', () => {
        state.trip = input.value;
        const had = { ...state };
        dropBadDate();
        [[dateInput, 'date'], [secondInput, 'second']].forEach(([input, key]) => {
            notes[key] = '';
            if (!had[key] || state[key]) return;
            input.value = '';
            notes[key] = `${key === 'date' ? `${TRIPS[state.trip].rule} ` : ''}Please choose your ${key === 'date' ? '' : 'second '}date again.`;
        });
        render();
    }));

    // Moving the date while someone is still typing it would fight them, so typed dates move on leaving the field.
    const wireDate = (input, key) => {
        let typing = false;
        const takeDate = () => {
            const picked = input.value;
            const trip = TRIPS[state.trip];
            notes[key] = '';
            state[key] = '';
            if (picked && picked >= '2000') { // while a year is being typed, browsers report years like 0002
                if (picked < today()) notes[key] = 'That date has passed. Please choose a later one.';
                else if (picked > lastDate()) notes[key] = 'Please choose a date within the next two years.';
                else if (!trip || allowed(trip, picked)) state[key] = picked;
                else if (!typing) {
                    state[key] = nearest(trip, picked);
                    input.value = state[key];
                    notes[key] = `${trip.rule} We've set ${show(state[key])}.`;
                }
            }
            render();
        };
        input.addEventListener('keydown', () => { typing = true; });
        input.addEventListener('pointerdown', () => { typing = false; });
        input.addEventListener('change', takeDate);
        input.addEventListener('blur', () => {
            if (typing) { typing = false; if (input.value !== state[key]) takeDate(); }
        });
    };
    wireDate(dateInput, 'date');
    wireDate(secondInput, 'second');

    $('flexible').addEventListener('change', (e) => { state.flexible = e.target.checked; notes.date = ''; notes.second = ''; setText('date-error', ''); render(); });
    monthSelect.addEventListener('change', () => { state.month = monthSelect.value; render(); });
    nameInput.addEventListener('input', () => { state.name = nameInput.value; render(); });
    petInputs.forEach((input) => input.addEventListener('change', () => { state.pets = input.value; render(); }));
    document.querySelectorAll('[data-count]').forEach((button) => button.addEventListener('click', () => {
        if (button.getAttribute('aria-disabled') === 'true') return;
        state[button.dataset.count] += Number(button.dataset.by);
        render();
    }));

    $('booking-form').addEventListener('submit', (e) => e.preventDefault());
    $('whatsapp-btn').addEventListener('click', (e) => {
        dropBadDate(); // the page may have been open since yesterday
        let target = null;
        if (!cleanName()) { setText('name-error', 'Add your name so we know who is asking.'); target = nameInput; }
        if (people() > groupMax()) target = document.querySelector('[data-count="adults"][data-by="-1"]');
        if (!datesText()) {
            setText('date-error', state.flexible ? 'Choose a month.' : 'Choose a date, or tick "I\'m flexible".');
            target = state.flexible ? monthSelect : dateInput;
        }
        if (!state.trip) { setText('trip-error', 'Choose a trip first.'); target = tripInputs[0]; }
        render();
        if (target) {
            e.preventDefault();
            target.focus({ preventScroll: true });
            target.closest('fieldset, #step-name').scrollIntoView({ block: 'start' });
        }
    });

    render();
})();
