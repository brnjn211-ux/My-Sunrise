// Booking page: four choices, then a filled-in WhatsApp message. Nothing is sent or stored on a server.
(() => {
    const WHATSAPP = '18682962467';
    const OVERNIGHT_MAX = 12;
    const INCLUDED = 6;
    const STORE = 'ms-booking';

    // days: allowed arrival days, 0 = Sunday. null = any day.
    const TRIPS = {
        weekend: { name: 'Weekend stay', message: 'Weekend stay (Fri-Sun)', days: [5], nights: 2, price: 'TTD 3,000', rule: 'Weekend stays start on a Friday.' },
        weekday: { name: 'Weekday stay', message: 'Weekday stay (Mon-Thu)', days: [1], nights: 3, price: 'TTD 3,000', rule: 'Weekday stays start on a Monday.' },
        night: { name: 'Single night', message: 'Single night', days: null, nights: 1, price: 'TTD 2,000', rule: "We'll confirm which nights are open." },
        daypass: { name: 'Day pass', message: 'Day pass', days: [1, 2, 3, 4], nights: 0, price: 'TTD 1,000', rule: 'Day passes run Monday to Thursday.' }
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

    const state = { trip: '', date: '', flexible: false, month: '', adults: 2, children: 0, pets: 'No' };
    let note = '';

    // ---- Restore answers, then apply ?trip= from the link that was tapped ----
    try {
        const saved = JSON.parse(read(STORE)) || {};
        if (TRIPS[saved.trip]) state.trip = saved.trip;
        if (/^\d{4}-\d\d-\d\d$/.test(saved.date)) state.date = saved.date;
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

    const dateOk = () => {
        const trip = TRIPS[state.trip];
        return Boolean(trip && state.date && state.date >= today() && state.date <= lastDate() && allowed(trip, state.date));
    };
    const dropBadDate = () => { if (state.trip && state.date && !dateOk()) state.date = ''; };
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
    const groupMax = () => (isOvernight() ? OVERNIGHT_MAX : 99);
    const groupText = () => {
        const adults = `${state.adults} ${state.adults === 1 ? 'adult' : 'adults'}`;
        return state.children ? `${adults}, ${state.children} ${state.children === 1 ? 'child' : 'children'}` : adults;
    };
    const datesText = () => {
        if (state.flexible) {
            if (!state.month) return '';
            const [y, m] = state.month.split('-').map(Number);
            return `Flexible, ${MONTHS[m - 1]} ${y}`;
        }
        if (!dateOk()) return '';
        const { nights } = TRIPS[state.trip];
        if (!nights) return show(state.date);
        const end = addDays(state.date, nights);
        return `${show(state.date, state.date.slice(0, 4) !== end.slice(0, 4))} to ${show(end)}`;
    };
    const message = () => {
        const lines = [
            "Hi! I'd like to check My Sunrise.",
            `Trip: ${TRIPS[state.trip].message}`,
            `Dates: ${datesText()}`,
            `Group: ${groupText()}`,
            `Pets: ${state.pets}`
        ];
        const source = SOURCES[read('ms-from')];
        if (source) lines.push(`Found you on: ${source}`);
        return lines.join('\n');
    };

    const tripInputs = [...document.querySelectorAll('input[name="trip"]')];
    const petInputs = [...document.querySelectorAll('input[name="pets"]')];
    const dateInput = $('start-date');

    const setText = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };

    const setAttr = (name, value) => { if (dateInput.getAttribute(name) !== value) dateInput.setAttribute(name, value); };

    function render() {
        const trip = TRIPS[state.trip];
        tripInputs.forEach((i) => { i.checked = i.value === state.trip; });
        petInputs.forEach((i) => { i.checked = i.value === state.pets; });

        // step=7 lets browsers that support it grey out every other day
        // Only touched when they change: setting them again restarts a date that is being typed.
        setAttr('min', trip ? firstDate(trip) : today());
        setAttr('max', lastDate());
        setAttr('step', trip && trip.days && trip.days.length === 1 ? '7' : '1');
        if (dateInput.value !== state.date && document.activeElement !== dateInput) dateInput.value = state.date;
        setText('start-label', state.trip === 'daypass' ? 'Day' : 'Arrival date');

        $('flexible').checked = state.flexible;
        $('date-row').hidden = state.flexible;
        $('month-row').hidden = !state.flexible;
        monthSelect.value = state.month;

        let end = '';
        if (!state.flexible && dateOk() && trip.nights) {
            end = state.trip === 'night'
                ? `Check-out: ${show(addDays(state.date, 1))}, 5:30 pm`
                : `Until ${show(addDays(state.date, trip.nights))}`;
        }
        setText('date-end', end);
        setText('date-hint', note || (trip ? trip.rule : ''));

        const total = people();
        const over = total > groupMax();
        setText('adults', String(state.adults));
        setText('children', String(state.children));
        document.querySelectorAll('[data-count]').forEach((b) => {
            const down = b.dataset.by === '-1';
            const stop = down ? state[b.dataset.count] <= (b.dataset.count === 'adults' ? 1 : 0) : total >= groupMax();
            b.setAttribute('aria-disabled', String(stop));
        });
        // The 6-person allowance is not confirmed for a single night, so no rate is promised there.
        const extra = Boolean(trip) && state.trip !== 'night' && total > INCLUDED;
        const hints = [];
        if (extra) hints.push('Extra guests: TTD 100 per person per day.');
        if (state.trip === 'night' && total > INCLUDED) hints.push("We'll confirm the price for your group size.");
        if (isOvernight() && total === OVERNIGHT_MAX) hints.push('12 people is the most we can take overnight.');
        setText('group-hint', hints.join(' '));
        setText('group-error', over ? 'Overnight stays are for up to 12 people. Please lower the number.' : '');

        setText('sum-trip', trip ? trip.name : 'Not chosen yet');
        setText('sum-dates', datesText() || 'Not chosen yet');
        setText('sum-group', groupText());
        setText('sum-pets', state.pets);
        setText('sum-rental', trip ? trip.price : '');
        $('sum-rental-row').hidden = !trip;
        $('sum-extra-row').hidden = !extra;

        if (trip) setText('trip-error', '');
        if (datesText()) setText('date-error', '');
        dateInput.setAttribute('aria-invalid', String(Boolean($('date-error').textContent)));
        monthSelect.setAttribute('aria-invalid', String(Boolean($('date-error').textContent)));

        const ready = trip && datesText() && !over;
        $('whatsapp-btn').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(ready ? message() : "Hi! I'd like to check My Sunrise.")}`;
        write(STORE, JSON.stringify(state));
    }

    // ---- Changes ----
    tripInputs.forEach((input) => input.addEventListener('change', () => {
        state.trip = input.value;
        note = '';
        const had = state.date;
        dropBadDate();
        if (had && !state.date) {
            dateInput.value = '';
            if (!state.flexible) note = `${TRIPS[state.trip].rule} Please choose your date again.`;
        }
        render();
    }));

    // Moving the date while someone is still typing it would fight them, so typed dates move on leaving the field.
    let typing = false;
    const takeDate = () => {
        const picked = dateInput.value;
        const trip = TRIPS[state.trip];
        note = '';
        state.date = '';
        if (picked && picked >= '2000') { // while a year is being typed, browsers report years like 0002
            if (picked < today()) note = 'That date has passed. Please choose a later one.';
            else if (picked > lastDate()) note = 'Please choose a date within the next two years.';
            else if (!trip || allowed(trip, picked)) state.date = picked;
            else if (!typing) {
                state.date = nearest(trip, picked);
                dateInput.value = state.date;
                note = `${trip.rule} We've set ${show(state.date)}.`;
            }
        }
        render();
    };
    dateInput.addEventListener('keydown', () => { typing = true; });
    dateInput.addEventListener('pointerdown', () => { typing = false; });
    dateInput.addEventListener('change', takeDate);
    dateInput.addEventListener('blur', () => {
        if (typing) { typing = false; if (dateInput.value !== state.date) takeDate(); }
    });

    $('flexible').addEventListener('change', (e) => { state.flexible = e.target.checked; note = ''; setText('date-error', ''); render(); });
    monthSelect.addEventListener('change', () => { state.month = monthSelect.value; render(); });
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
            target.closest('fieldset').scrollIntoView({ block: 'start' });
        }
    });

    render();
})();
