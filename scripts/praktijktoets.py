"""Audit the editor's saved IFC and SVG outputs against each other and published quantities."""
import argparse
from collections import Counter
import json
import math
from pathlib import Path
import re

import ifcopenshell
import ifcopenshell.geom
from ifcopenshell.util import element, shape, unit
import numpy as np
from shapely import LineString, Polygon, union_all
from shapely.ops import polygonize


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def local_numbers(label):
    return [float(token.replace(".", "").replace(",", ".")) for token in
            re.findall(r"-?\d[\d.]*(?:,\d+)?", label.split(" m")[0])]


def measurement(actual, expected, tolerance):
    if actual is None or expected is None:
        return {"actual": actual, "expected": expected, "delta": None,
                "tolerance": tolerance, "match": actual is None and expected is None}
    delta = actual - expected
    return {"actual": round(actual, 9), "expected": expected, "delta": round(delta, 9),
            "tolerance": tolerance, "match": abs(delta) <= tolerance}


def section_from_body(triangles, x):
    """Cut triangle edges at x and polygonize the resulting Y,Z boundary in mm."""
    segments = []
    for triangle in triangles:
        yz = []
        for a,b in zip(triangle, np.roll(triangle, -1, axis=0)):
            if abs(a[0] - x) <= 1e-8:
                yz.append(a[1:])
            if (a[0] < x < b[0]) or (b[0] < x < a[0]):
                yz.append((a + (b-a)*((x-a[0])/(b[0]-a[0])))[1:])
        pts = np.unique(np.round(yz, 6), axis=0)
        if len(pts) == 2:
            segments.append(LineString(pts))
    return union_all(list(polygonize(union_all(segments, grid_size=.000001))))


def signed_mesh_volume(triangles):
    # Positive face winding, closed oriented manifold. Coordinates already in mm.
    t = triangles - triangles[0,0]
    return float(np.sum(np.einsum("ij,ij->i", t[:,0], np.cross(t[:,1],t[:,2])))/6e9)


def projected_footprint(triangles):
    projected = [Polygon(t[:,:2]) for t in triangles]
    return union_all([p for p in projected if p.area > 1e-8], grid_size=.000001)


def svg_polygon(points, horizontal_dimension, target, invert_vertical=False):
    """A drawing may move and scale uniformly; preserve its orientation and aspect ratio."""
    p = np.array(points, dtype=float)
    if invert_vertical:
        p[:,1] *= -1
    scale = horizontal_dimension / np.ptp(p[:,0])
    p = (p - p.min(axis=0)) * scale + np.asarray(target.bounds[:2])
    return Polygon(p)


def section_thickness(section, station):
    if section.is_empty:
        return None
    _, low, _, high = section.bounds
    cut = section.intersection(LineString([(station,low-1), (station,high+1)]))
    if cut.is_empty or cut.length <= 1e-7:
        return None
    return float(cut.length)


def source_comparison(s, extents, volume, area, section):
    checks = {}
    for prop, actual in (("length",extents[0]),("depth",extents[1]),("envelopeHeight",extents[2])):
        if prop in s:
            checks[prop+"Mm"] = measurement(float(actual), s[prop], .1)
    if "volume" in s or "expectedVolumeM3" in s:
        expected = s["volume"] if "volume" in s else s["expectedVolumeM3"]
        # Three-decimal test tolerance is fixed for the survey; each delta is retained.
        checks["volumeM3"] = measurement(volume, expected, .00051)
    if "sourceArea" in s:
        checks["planAreaM2"] = measurement(area, s["sourceArea"], .00001)
    if "thickEnd" in s and "thinEnd" in s:
        # A manufacturer's thick/thin pair does not establish a facade direction.
        ends = sorted(section_thickness(section, y) for y in (section.bounds[0],section.bounds[2]))
        checks["thickEndMm"] = measurement(ends[1],s["thickEnd"],.1)
        checks["thinEndMm"] = measurement(ends[0],s["thinEnd"],.1)
    if s.get("sections"):
        cuts = []
        for station, expected in s["sections"]:
            actual = section_thickness(section, station)
            # None in the source means the source ray failed to yield two unique levels.
            # This may indicate zero or multiple spans. A source comparison is then unavailable.
            if expected is not None:
                cuts.append(dict(stationMm=station, **measurement(actual,expected,.1)))
        checks["sectionThicknessMm"] = cuts
    return checks


def classify_refusal(sample, reason):
    # Distinguish an explicit published value beyond a field limit from any other
    # failure in our translation or in the import flow. Use the actual UI message.
    for prop, label in (("length","Lengte"),("depth","Diepte"),("thickness","Plaatdikte aan gevel")):
        limits = re.search(re.escape(label)+r" \(mm\) moet tussen (\d+) en (\d+) liggen", reason)
        if not limits:
            continue
        given = sample["input"].get(prop)
        if given == sample.get("sourceData",{}).get(prop) and isinstance(given,(int,float)):
            lo,hi = map(float,limits.groups())
            if not lo <= given <= hi:
                return "sourceOutsideRange"
    return "unexplainedImportFailure"


def audit(sample, screen, path, settings):
    result = {"id": sample["id"], "internalStatus":"pass", "internalErrors":[]}
    def check(value, message):
        if not value:
            result["internalErrors"].append(message)
    if "refused" in screen:
        classification = classify_refusal(sample, screen["refused"])
        result.update(internalStatus="refused" if classification=="sourceOutsideRange" else "fail",
                      refusal=screen["refused"], refusalClass=classification, sourceComparison={})
        if classification=="unexplainedImportFailure":
            result["internalErrors"].append(screen["refused"])
        return result
    model = ifcopenshell.open(str(path))
    state = screen["state"]
    check(model.schema == "IFC4", "IFC-schema")
    check(unit.calculate_unit_scale(model) == 1, "IFC-eenheid")
    slab, = model.by_type("IfcSlab")
    check(slab.Tag == sample["id"] and state["mark"] == sample["id"], "Elementmerk")
    check(slab.Name == ("Galerijplaat" if sample["type"]=="gallery" else "Balkonplaat"), "Elementtype")
    obj = ifcopenshell.geom.create_shape(settings, slab)
    vertices = shape.get_vertices(obj.geometry) * 1000
    faces = shape.get_faces(obj.geometry)
    triangles = vertices[faces]
    directed = Counter((int(a),int(b)) for face in faces for a,b in zip(face,np.roll(face,-1)))
    check(all(count == 1 and directed[(b,a)] == 1 for (a,b),count in directed.items()),
          "Open of inconsistent georiënteerde IFC-mesh")
    volume = signed_mesh_volume(triangles)
    check(volume > 0 and math.isclose(volume, shape.get_volume(obj.geometry),abs_tol=1e-8), "Meshvolume")
    sets = element.get_psets(slab)
    quantities, design = sets["Qto_SlabBaseQuantities"], sets["OpenPrecast_Ontwerp"]
    result["meshVolumeM3"] = round(volume,9)
    check(math.isclose(quantities["NetVolume"],volume,rel_tol=1e-7,abs_tol=1e-9),"IFC NetVolume")
    check(math.isclose(quantities["NetWeight"],volume*state["density"],rel_tol=1e-7),"IFC NetWeight")
    check(abs(local_numbers(screen["screenVolume"])[0] - volume) <= .00050001, "Schermvolume")
    x_min, y_min, _ = vertices.min(axis=0)
    extents = np.ptp(vertices,axis=0)
    check(np.allclose(extents[:2], [state["length"],state["depth"]],atol=.00001,rtol=0), "IFC-buitenmaten")
    footprint = projected_footprint(triangles)
    area = footprint.area / 1e6
    check(math.isclose(area, design["Horizontaal projectieoppervlak"],abs_tol=1e-9), "IFC-projectieoppervlak")
    section = section_from_body(triangles,x_min+state["length"]/2)
    if section.is_empty or not section.is_valid or section.geom_type != "Polygon":
        raise ValueError("A–A levert geen gesloten plaatdoorsnede op")
    # Actual project SVGs contain browser float32 coordinates; tolerate 0.015 mm.
    for name,points,size,target,invert in [
        ("Plattegrond",screen["plan"],state["length"],footprint,False),
        ("Doorsnede",screen["screen"],state["depth"],section,True)
    ]:
        actual = svg_polygon(points,size,target,invert)
        check(actual.is_valid and not actual.is_empty, name+" SVG-polygoon")
        error = actual.boundary.hausdorff_distance(target.boundary)
        result["planDeltaMm" if not invert else "sectionDeltaMm"] = round(error,6)
        check(error < .015, name+" SVG versus IFC")
        check(actual.symmetric_difference(target).area <= target.length*.015, name+" vlak SVG versus IFC")
    # Compare full unscaled numeric section properties with the actual IFC body at its world ordinate.
    ring = Polygon([(y*1000,z*1000) for y,z in zip(design["Doorsnede A-A Y"],design["Doorsnede A-A Z"],strict=True)])
    check(ring.is_valid and ring.boundary.hausdorff_distance(section.boundary) < .001, "IFC-eigenschap doorsnede")
    ends = [section_thickness(section,y) for y in (y_min,y_min+state["depth"])]
    labels = local_numbers(screen["endDimensions"])
    check(len(labels)==2 and all(a is not None and abs(a-b)<=.0501 for a,b in zip(ends,labels)),
          "Eindmaten scherm versus IFC")
    result["sourceComparison"] = source_comparison(sample.get("sourceData",{}),extents,volume,area,section)
    if result["internalErrors"]:
        result["internalStatus"]="fail"
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inventory",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--report",type=Path)
    args = parser.parse_args()
    inventory = read_json(args.inventory)
    screens = read_json(args.output/"screen.json")
    by_id = {s["id"]:s for s in screens}
    ids = {s["id"] for s in inventory}
    if set(by_id) != ids or len(by_id) != len(screens) or len(ids) != len(inventory):
        parser.error("Inventory en screen.json moeten precies één rij per identiek geval bevatten.")
    settings = ifcopenshell.geom.settings()
    results=[]
    for sample in inventory:
        sid = sample["id"]
        try:
            record=audit(sample,by_id[sid],args.output/(sid+".ifc"),settings)
        except Exception as exc:
            record=dict(id=sid,internalStatus="fail",internalErrors=[f"{type(exc).__name__}: {exc}"],sourceComparison={})
        results.append(record)
    counts = dict(Counter(r["internalStatus"] for r in results))
    summary = {"total":len(results), **{label:counts.get(label,0) for label in ("pass","fail","refused")}}
    for key in ["volumeM3","planAreaM2","lengthMm","depthMm","envelopeHeightMm",
                "thickEndMm","thinEndMm","sectionThicknessMm"]:
        checks = [r["sourceComparison"][key] for r in results if key in r["sourceComparison"]]
        if key=="sectionThicknessMm":
            checks=[v for samples in checks for v in samples]
        summary[key]={"compared":len(checks),"match":sum(1 for c in checks if c["match"])}
    report=args.report or args.output/"results.json"
    report.write_text(json.dumps({"summary":summary,"cases":results},ensure_ascii=False,indent=2,allow_nan=False)+"\n",encoding="utf8")
    print(json.dumps(summary,ensure_ascii=False))
    return int(summary["fail"]>0)


if __name__=="__main__":
    raise SystemExit(main())
