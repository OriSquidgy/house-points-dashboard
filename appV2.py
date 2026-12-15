import gspread
import json
import argparse
from pathlib import Path
from datetime import datetime, timezone
from validation import (
    validate,
    read_records,
    points,
    HOUSE_HEADERS,
    EVENT_HEADERS
)

# ---------------- CONFIGURATION ----------------

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

SPREADSHEETS = {
    2025: "180Mc_d-qgf0juVqv3O6ORBffixqyvNuWABs7kSpxfPk",
    2026: "1xjScSCFZOAyxlV65F2Siei2GRdugB8gK8ENvMmp7HAA"
}

VALID_HOUSES = {"Joy", "Peace", "Faith", "Hope"}

# ---------------- GOOGLE SHEETS ----------------

client = gspread.service_account(
    filename=str(BASE_DIR / "service_account_key.json")
)

# ---------------- DATA RETRIEVAL ----------------

def get_houses(sheet):
    rows = read_records(sheet.worksheet("Houses"), HOUSE_HEADERS)
    houses = []

    for row in rows:
        houses.append({
            "house": row["House"],
            "totalPoints": points(row["Points"], row["House"], allow_blank=True),
            "lostPoints": points(row["Lost"], row["House"], allow_blank=True),
            "color": "#" + str(row["Color"]).lstrip("#"),
            "link": row["Link"]
        })

    return houses


def get_events(sheet):
    rows = read_records(sheet.worksheet("Events"), EVENT_HEADERS)
    events = []

    for row in rows:

        # Ignore completely empty rows
        if not row["Event"]:
            continue

        # Ignore results that have not been entered yet
        if not row["House"] or row["Points"] == "":
            if row["House"] or row["Points"] != "":
                print(
                    f"WARNING: Incomplete result: "
                    f"{row['Event']} - {row['Category']} "
                    f"- {row['Girls/Boys']}"
                )
            continue

        events.append({
            "date": row["Date"] or None,
            "event": row["Event"],
            "category": row["Category"],
            "gender": row["Girls/Boys"],
            "house": row["House"],
            "points": points(row["Points"], row["Event"]),
            "place": row["Place"],
            "type": row["Type"]
        })

    return events

# ---------------- JSON EXPORT ----------------

def export_year(year):
    print(f"\nRetrieving data for {year}...")

    sheet = client.open_by_key(SPREADSHEETS[year])

    print(f"Spreadsheet: {sheet.title}")

    houses = get_houses(sheet)
    events = get_events(sheet)

    errors, warnings = validate(houses, events)

    for warning in warnings:
        print(f"WARNING: {warning}")

    for error in errors:
        print(f"ERROR: {error}")

    if errors:
        raise ValueError(
            f"Validation failed for {year}. "
            "Existing JSON has not been overwritten."
        )

    print(
        f"Validation passed with "
        f"{len(warnings)} warning(s)."
    )

    data = {
        "year": year,
        "houses": houses,
        "events": events
    }

    DATA_DIR.mkdir(exist_ok=True)
    output_file = DATA_DIR / f"{year}.json"

    # Avoid changing the timestamp if the data is unchanged
    if output_file.exists():
        with open(output_file, "r", encoding="utf-8") as file:
            previous = json.load(file)

        previous.pop("lastUpdated", None)

        if previous == data:
            print("No changes detected.")
            return

    data["lastUpdated"] = datetime.now(
        timezone.utc
    ).isoformat()

    # Write to a temporary file before replacing the old data
    temp_file = output_file.with_suffix(".tmp")

    with open(temp_file, "w", encoding="utf-8") as file:
        json.dump(data, file, indent=4, ensure_ascii=False)

    temp_file.replace(output_file)

    print(f"Houses: {len(houses)}")
    print(f"Event results: {len(events)}")
    print(f"Saved to: {output_file}")

# ---------------- COMMAND LINE ----------------

if __name__ == "__main__":
    parser = argparse.ArgumentParser()

    parser.add_argument(
        "year",
        nargs="?",
        type=int,
        choices=sorted(SPREADSHEETS)
    )

    parser.add_argument(
        "--all",
        action="store_true"
    )

    args = parser.parse_args()

    if args.all:
        for year in sorted(SPREADSHEETS):
            export_year(year)

    elif args.year is not None:
        export_year(args.year)

    else:
        parser.error("Specify a year or use --all.")
