"""Vergelijk twee onafhankelijke praktijktoetsen met dezelfde 838 bronvoorbeelden."""
import argparse
from decimal import Decimal
import json
import math
from pathlib import Path


VOLUME_NOISE = Decimal("1e-8")  # m³, op de verandering in absolute fout
STATIONS = {"sectionThicknessMm": ("stationMm",), "probeThicknessMm": ("xMm", "yMm"), "boreBoundaryMm": ("xMm",)}


def load_report(path):
    report = json.loads(path.read_text(encoding="utf-8-sig"))
    cases = report["cases"]
    by_id = {case["id"]: case for case in cases}
    if len(cases) != 838 or len(by_id) != 838 or report["summary"].get("total") != len(cases):
        raise ValueError(f"{path} moet precies 838 unieke voorbeelden en een overeenkomstig totaal bevatten")
    for identifier, case in by_id.items():
        if case["internalStatus"] not in ("pass", "refused") or case["internalErrors"]:
            raise ValueError(f"{path}: {identifier} heeft geen geslaagde interne toets of verklaarde weigering")
    return by_id


def paired_measurement(old, new, context):
    for item in (old, new):
        for key in ("expected", "tolerance", "actual"):
            value = item[key]
            if value is None and key == "actual":
                continue
            if type(value) not in (int, float) or not math.isfinite(value):
                raise ValueError(f"{context}: ongeldige meetwaarde {key}")
        if item["tolerance"] < 0 or type(item["match"]) is not bool:
            raise ValueError(f"{context}: ongeldige tolerantie of toetsuitkomst")
    if old["expected"] != new["expected"] or old["tolerance"] != new["tolerance"]:
        raise ValueError(f"{context}: bronwaarde of tolerantie verschilt")
    return {"expected": old["expected"], "tolerance": old["tolerance"],
            "previous": old["actual"], "updated": new["actual"],
            "previousMatch": old["match"], "updatedMatch": new["match"]}


def measurements_by_station(items, coordinates, context):
    result = {}
    for item in items:
        station = tuple(item[key] for key in coordinates)
        if not all(type(v) in (float, int) and math.isfinite(v) for v in station) or station in result:
            raise ValueError(f"{context}: ongeldig of dubbel meetstation {station}")
        result[station] = item
    return result


def change(previous_error, updated_error, noise=0):
    if previous_error - updated_error > noise:
        return "improved"
    if updated_error - previous_error > noise:
        return "worse"
    return "unchanged"


def station_summary():
    return {"count": 0, "previousMatches": 0, "updatedMatches": 0,
            "improved": 0, "worse": 0, "unchanged": 0,
            "casesByMatchCount": {"improved": 0, "worse": 0, "unchanged": 0}}


def compare_stations(old, new, kind, stats, context):
    coords = STATIONS[kind]
    left = measurements_by_station(old, coords, context)
    right = measurements_by_station(new, coords, context)
    if left.keys() != right.keys():
        raise ValueError(f"{context}: meetstations verschillen")
    rows = []
    for station in sorted(left):
        item = paired_measurement(left[station], right[station], f"{context} {station}")
        if kind=="boreBoundaryMm":
            contour=left[station]["sourceSectionYZ"]
            if contour != right[station]["sourceSectionYZ"]:
                raise ValueError(f"{context} {station}: de getoetste Y,Z-broncontour verschilt")
            item["sourceSectionYZ"]=contour
        item.update(zip(coords, station))
        # A station improves when it starts passing its original tolerance.
        stats[change(int(not item["previousMatch"]), int(not item["updatedMatch"]))] += 1
        rows.append(item)
    previous = sum(r["previousMatch"] for r in rows)
    updated = sum(r["updatedMatch"] for r in rows)
    stats["count"] += len(rows)
    stats["previousMatches"] += previous
    stats["updatedMatches"] += updated
    if rows:
        stats["casesByMatchCount"][change(len(rows)-previous, len(rows)-updated)] += 1
    return rows, previous, updated


def compare(previous, updated, versions):
    if previous.keys() != updated.keys():
        raise ValueError("De twee metingen hebben verschillende voorbeeldnummers")
    volumes = {"compared": 0, "improved": 0, "worse": 0, "unchanged": 0, "no-volume": 0}
    amounts = {side: {"totalAbsoluteErrorLitres": Decimal(0), "exactMatches": 0,
                      "matchesWithinSourceTolerance": 0, "withinOnePercent": 0}
               for side in ("previous", "updated")}
    sections, probes, bores = station_summary(), station_summary(), station_summary()
    cases = []
    for identifier in sorted(previous):
        old, new = previous[identifier], updated[identifier]
        left, right = old["sourceComparison"], new["sourceComparison"]
        if left.keys() != right.keys():
            raise ValueError(f"{identifier}: beschikbare bronmetingen verschillen")
        scalars = {key: paired_measurement(left[key], right[key], f"{identifier} {key}")
                   for key in sorted(left.keys() - STATIONS.keys())}
        record = {"id": identifier, "previousStatus": old["internalStatus"], "updatedStatus": new["internalStatus"],
                  "previousVolume": old.get("meshVolumeM3"), "updatedVolume": new.get("meshVolumeM3"),
                  "expectedVolume": None, "volumeTolerance": None, "change": "no-volume"}
        volume = scalars.pop("volumeM3", None)
        if volume is not None:
            target = Decimal(str(volume["expected"]))
            if target <= 0:
                raise ValueError(f"{identifier}: verwacht positief bronvolume")
            errors = []
            for side in amounts:
                if volume[side] is None or volume[side] != record[side+"Volume"]:
                    raise ValueError(f"{identifier}: {side} volume ontbreekt of verschilt van het gemeten meshvolume")
                error = abs(Decimal(str(volume[side])) - target)
                errors.append(error)
                totals = amounts[side]
                totals["totalAbsoluteErrorLitres"] += error * 1000
                totals["exactMatches"] += int(error == 0)
                totals["matchesWithinSourceTolerance"] += int(volume[side+"Match"])
                totals["withinOnePercent"] += int(error <= target / 100)
                record[side+"AbsoluteErrorLitres"] = float(error * 1000)
                record[side+"VolumeMatch"] = volume[side+"Match"]
            record.update(expectedVolume=volume["expected"], volumeTolerance=volume["tolerance"],
                          change=change(*errors, noise=VOLUME_NOISE))
            volumes["compared"] += 1
        volumes[record["change"]] += 1
        for kind, prefix, stats in [("sectionThicknessMm", "Section", sections), ("probeThicknessMm", "Probe", probes),
                                    ("boreBoundaryMm", "Bore", bores)]:
            if kind=="boreBoundaryMm" and kind not in left:
                continue
            rows, before, after = compare_stations(left.get(kind, []), right.get(kind, []), kind, stats, f"{identifier} {kind}")
            record[prefix.lower()+"Count"] = len(rows)
            record["previous"+prefix+"Matches"] = before
            record["updated"+prefix+"Matches"] = after
            if rows:
                record[prefix.lower()+"Readings"] = rows
        if scalars:
            record["otherMeasurements"] = scalars
        cases.append(record)
    for values in amounts.values():
        values["totalAbsoluteErrorLitres"] = float(values["totalAbsoluteErrorLitres"])
    volumes.update(amounts, errorChangeNoiseM3=float(VOLUME_NOISE))
    return {"versions": versions, "summary": {"total": len(cases), "volume": volumes,
            "sections": sections, "probes": probes, "boreSections":bores}, "cases": cases}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("old", "new", "output"):
        parser.add_argument(name, type=Path)
    parser.add_argument("--versions",nargs=2,required=True,metavar=("OLD","NEW"),
                        help="version identifiers corresponding to the two actual editor runs")
    args = parser.parse_args()
    if args.output.resolve() in (args.old.resolve(), args.new.resolve()):
        parser.error("Het vergelijkingsbestand moet een ander pad hebben dan de twee meetrapporten")
    try:
        result = compare(load_report(args.old), load_report(args.new), args.versions)
    except (ValueError, KeyError, TypeError) as exc:
        parser.error(str(exc))
    args.output.write_text(json.dumps(result, indent=2, ensure_ascii=False, allow_nan=False)+"\n", encoding="utf-8")
    print(json.dumps(result["summary"], ensure_ascii=False))


if __name__ == "__main__":
    main()
