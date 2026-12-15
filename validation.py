from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation

VALID_HOUSES = {'Joy', 'Peace', 'Faith', 'Hope'}
VALID_PLACES = {'1st', '2nd', '3rd', '4th'}
HOUSE_HEADERS = ['House', 'Points', 'Lost', 'Link', 'Color']
EVENT_HEADERS = ['Date', 'Event', 'Category', 'Girls/Boys', 'House', 'Points', 'Place', 'Type']


def read_records(sheet, required):
    headers = sheet.row_values(1)
    missing = set(required) - set(headers)
    if missing or len(headers) != len(set(headers)):
        raise ValueError(f'{sheet.title}: missing headers {sorted(missing)} or duplicate headers')
    return sheet.get_all_records()


def points(value, location, allow_blank=False):
    if allow_blank and value == '':
        return 0
    try:
        n = Decimal(str(value))
        if not n.is_finite() or n < 0 or n != n.to_integral_value():
            raise ValueError
        return int(n)
    except (InvalidOperation, ValueError, TypeError):
        raise ValueError(f'{location}: expected non-negative whole points, got {value!r}') from None


def validate(houses, events):
    errors, warnings = [], []
    names = Counter(h['house'] for h in houses)
    if set(names) != VALID_HOUSES or any(n != 1 for n in names.values()):
        errors.append(f'Expected exactly one of each house; found {dict(names)}')
    tracked = Counter()
    seen = set()
    groups = defaultdict(set)
    variants = defaultdict(set)
    for h in houses:
        if h['lostPoints'] > h['totalPoints']:
            errors.append(f"{h['house']}: lost points exceed total points")
    for i, e in enumerate(events, 1):
        label = f"Result {i} ({e['event']}, {e['category']}, {e['gender']})"
        if e['house'] not in VALID_HOUSES:
            errors.append(f'{label}: invalid house {e["house"]!r}')
        if e['place'] not in VALID_PLACES:
            errors.append(f'{label}: invalid place {e["place"]!r}')
        key = tuple(e[k] for k in ('date','event','category','gender','house','points','place','type'))
        if key in seen:
            errors.append(f'{label}: identical duplicate result')
        seen.add(key)
        tracked[e['house']] += e['points']
        groups[(e['date'], e['event'].strip().casefold(), e['category'], e['gender'], e['type'], e['place'])].add(e['points'])
        variants[e['event'].strip().casefold()].add(e['event'])
    for key, values in groups.items():
        if len(values) > 1:
            warnings.append(f'Same place with different points: {key[1:]} -> {sorted(values)}')
    for values in variants.values():
        if len(values) > 1:
            warnings.append(f'Inconsistent event names: {sorted(values)}')
    return errors, warnings
