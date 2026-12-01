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
from shapely import LineString, Point, Polygon, box, build_area, union_all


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
    nearby=(triangles[:,:,0].min(axis=1)<=x+1e-8) & (triangles[:,:,0].max(axis=1)>=x-1e-8)
    for triangle in triangles[nearby]:
        yz = []
        for a,b in zip(triangle, np.roll(triangle, -1, axis=0)):
            if abs(a[0] - x) <= 1e-8:
                yz.append(a[1:])
            if (a[0] < x < b[0]) or (b[0] < x < a[0]):
                yz.append((a + (b-a)*((x-a[0])/(b[0]-a[0])))[1:])
        pts = np.unique(np.round(yz, 6), axis=0)
        if len(pts) == 2:
            segments.append(LineString(pts))
    # Build shells and their nested holes. Unioning polygonized faces would
    # fill a side bore and make an incorrect solid section appear to pass.
    return build_area(union_all(segments, grid_size=.000001))


def signed_mesh_volume(triangles):
    # Positive face winding, closed oriented manifold. Coordinates already in mm.
    t = triangles - triangles[0,0]
    return float(np.sum(np.einsum("ij,ij->i", t[:,0], np.cross(t[:,1],t[:,2])))/6e9)


def projected_footprint(triangles):
    projected = [Polygon(t[:,:2]) for t in triangles]
    # Keep shared IFC vertices at their measured precision. Snap rounding the
    # overlay of upper and lower triangles can introduce microscopic openings
    # at near-parallel crossings even when their real union is watertight.
    return union_all([p for p in projected if p.area > 1e-8])


def svg_footprint(screen, length, origin):
    p = np.asarray(screen["plan"], dtype=float)
    scale = length / np.ptp(p[:,0])
    def unproject(ring):
        return (np.asarray(ring)-p.min(axis=0))*scale + origin
    return Polygon(unproject(p)).difference(union_all([Polygon(unproject(hole)) for hole in screen.get("holes",[])]))


def input_footprint(state):
    """Plan dimensions come from the project, independently of the SVG and IFC."""
    length,depth,cut = (state[k] for k in ("length","depth","cut"))
    if state["shape"] == "trapezoid":
        outer = Polygon([(cut,0),(length-cut,0),(length,depth),(0,depth)])
    elif state["shape"] == "chamfer":
        outer = Polygon([(0,0),(length,0),(length,depth),(cut,depth),(0,depth-cut)])
    else:
        outer = box(0,0,length,depth)
    holes=[]
    for h in state.get("openings",[]):
        x,y = h["x"],h["y"]
        if h["kind"]=="round":
            holes.append(Point(x,y).buffer(h["diameter"]/2,quad_segs=1024))
        else:
            w,d=h["width"]/2,h["depth"]/2
            holes.append(box(x-w,y-d,x+w,y+d))
    return outer,holes


def section_properties(design):
    rings=[]
    count=int(design.get("Aantal doorsnedecontouren",1))
    for i in range(count):
        prefix = "Doorsnede A-A " + (f"{i+1} " if count>1 else "")
        def coords(key):
            return [(y*1000,z*1000) for y,z in zip(design[key+"Y"],design[key+"Z"],strict=True)]
        holes = [coords(f"Doorsnede A-A {i+1} gat {j+1} ")
                 for j in range(int(design.get(f"Aantal gaten doorsnede {i+1}",0)))]
        rings.append(Polygon(coords(prefix),holes))
    return union_all(rings)


def difference(a, b):
    """Boundary distance also detects shifted holes and gaps between disjoint pieces."""
    if a.is_empty and b.is_empty:
        return 0.
    if a.is_empty or b.is_empty or not (a.is_valid and b.is_valid):
        raise ValueError("Ontbrekende of ongeldige meetcontour")
    return a.boundary.hausdorff_distance(b.boundary)


def section_thickness(section, station):
    if section.is_empty:
        return None
    _, low, _, high = section.bounds
    cut = section.intersection(LineString([(station,low-1), (station,high+1)]))
    if cut.is_empty or cut.length <= 1e-7:
        return None
    return float(cut.length)


def material_at(triangles, x, y):
    """Total vertical concrete length in the IFC at the published XY test point."""
    a=triangles[:,0]
    ab=triangles[:,1]-a
    ac=triangles[:,2]-a
    det=ab[:,0]*ac[:,1]-ab[:,1]*ac[:,0]
    keep=np.abs(det)>1e-8
    a,ab,ac,det=a[keep],ab[keep],ac[keep],det[keep]
    dx,dy=x-a[:,0],y-a[:,1]
    u=(dx*ac[:,1]-dy*ac[:,0])/det
    v=(ab[:,0]*dy-ab[:,1]*dx)/det
    hit=(u>=-1e-9)&(v>=-1e-9)&(u+v<=1+1e-9)
    levels=np.unique(np.round((a[:,2]+u*ab[:,2]+v*ac[:,2])[hit],6))
    if len(levels)%2:
        return None
    return float(np.sum(levels[1::2]-levels[0::2]))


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
    extents = np.ptp(vertices,axis=0)
    footprint = projected_footprint(triangles)
    area = footprint.area / 1e6
    outer,holes = input_footprint(state)
    gross = outer.area/1e6
    check(math.isclose(gross, design["Horizontaal projectieoppervlak"],abs_tol=1e-9), "IFC-projectieoppervlak")
    if "Netto projectieoppervlak" in design or holes or state.get("localProfiles"):
        check(math.isclose(area, design["Netto projectieoppervlak"],abs_tol=1e-9), "IFC-netto-oppervlak")
        check(math.isclose(gross, design["Bruto projectieoppervlak"],abs_tol=1e-9), "IFC-bruto-oppervlak")
        check(design["Aantal sparingen"] == len(holes), "IFC-aantal sparingen")
        check(design["Aantal plaatselijke randprofielen"] == len(state.get("localProfiles",[])), "IFC-aantal randprofielen")
        check(math.isclose(design["Doorsnede A-A X"]*1000,state["length"]/2,abs_tol=.00001), "IFC X van A–A")
    if state.get("sideBores"):
        check(design["Aantal horizontale zijboringen"] == len(state["sideBores"]), "IFC-aantal zijboringen")
        known_cut = sample.get("boreVolumeM3")
        if known_cut is not None:
            check(math.isclose(design["Uitsparingsvolume zijboringen"],known_cut,abs_tol=1e-8),
                  "IFC-uitsparing versus netto volume van de zijboringen uit de bron")
    # Compare each raw plan hole with the specified shape at its absolute coordinates.
    # Polygon approximation of an entered circle allows up to 0.1 mm chord sagitta.
    expected_plan = outer.difference(union_all(holes))
    check(footprint.geom_type=="Polygon" and len(footprint.interiors)==len(expected_plan.interiors), "Aantal doorgaande sparingen in IFC")
    check(np.allclose(footprint.bounds,expected_plan.bounds,atol=.001,rtol=0), "IFC-buitenmaten")
    check(difference(expected_plan,footprint)<(.101 if any(h["kind"]=="round" for h in state.get("openings",[])) else .001),
          "IFC-contour en sparingsposities versus invoer")
    actual_plan = svg_footprint(screen,state["length"],np.array(outer.bounds[:2]))
    result["planDeltaMm"] = round(difference(actual_plan,footprint),6)
    check(result["planDeltaMm"]<.015 and actual_plan.symmetric_difference(footprint).area<=footprint.length*.015,
          "Plattegrond SVG versus IFC")
    section = section_from_body(triangles,state["length"]/2)
    result["sectionDeltaMm"] = 0.
    if "stations" in screen:
        xs=set()
        for reading in screen["stations"]:
            x=reading["x"]
            xs.add(x)
            measured = section if abs(x-state["length"]/2)<1e-8 else section_from_body(triangles,x)
            # Use the SVG's actual projection origin to preserve absolute elevations.
            origin,scale = np.asarray(reading["origin"]),reading["scale"]
            pieces=[Polygon((np.asarray(ring)-origin)*[1/scale,-1/scale]) for ring in reading["rings"]]
            cuts=[Polygon((np.asarray(ring)-origin)*[1/scale,-1/scale]) for ring in reading.get("voids",[])]
            drawn = union_all(pieces).difference(union_all(cuts))
            error = difference(drawn,measured)
            check(error < .015 and drawn.symmetric_difference(measured).area<=measured.length*.015,
                  f"Doorsnede SVG versus IFC op X={x:g} mm")
            components=measured.geoms if measured.geom_type=="MultiPolygon" else ([] if measured.is_empty else [measured])
            check(len(pieces) == len(components) and len(cuts)==sum(len(p.interiors) for p in components),
                  f"Aantal doorsnededelen op X={x:g} mm")
            result["sectionDeltaMm"]=max(result["sectionDeltaMm"],round(error,6))
        result["sectionStations"]=len(xs)
        check(len(xs)>=3 and any(abs(x-state["length"]/2)<1e-6 for x in xs),"Meetstations doorsnede")
    else:
        # Older saved benchmark runs contain a single uniformly scaled middle outline.
        p=np.array(screen["screen"],dtype=float)*[1,-1]
        drawn=Polygon((p-p.min(axis=0))*(state["depth"]/np.ptp(p[:,0]))+section.bounds[:2])
        result["sectionDeltaMm"]=round(difference(drawn,section),6)
        check(result["sectionDeltaMm"] < .015, "Doorsnede SVG versus IFC")
        result["sectionStations"]=1
    check(difference(section_properties(design),section)<.001, "IFC-eigenschap doorsnede")
    ends = [section_thickness(section,y) for y in (0,state["depth"])]
    labels = [next(iter(local_numbers(text)),None) for text in screen["endDimensions"].split("/")]
    check(len(labels)==2 and all((a is None and b is None) or (a is not None and b is not None and abs(a-b)<=.0501)
                                 for a,b in zip(ends,labels)),
          "Eindmaten scherm versus IFC")
    result["sourceComparison"] = source_comparison(sample.get("sourceData",{}),extents,volume,area,section)
    probes=sample.get("probeSections") or sample.get("sourceData",{}).get("probeSections",[])
    if probes:
        result["sourceComparison"]["probeThicknessMm"] = [
            dict(xMm=p["x"],yMm=p["y"],**measurement(material_at(triangles,p["x"],p["y"]),p["thickness"],.1))
            for p in probes if p.get("thickness") is not None
        ]
    # A vertical material measurement alone cannot detect a bore at the wrong
    # elevation. Compare complete independently sliced Y,Z void boundaries.
    if sample.get("sourceBoreSections"):
        distances=[]
        for ref in sample["sourceBoreSections"]:
            cut=section_from_body(triangles,ref["x"])
            components=cut.geoms if cut.geom_type=="MultiPolygon" else ([] if cut.is_empty else [cut])
            target=Polygon(ref["sectionYZ"]).boundary
            nearest=min((target.hausdorff_distance(ring) for p in components for ring in p.interiors),default=None)
            distances.append(dict(xMm=ref["x"],sourceSectionYZ=ref["sectionYZ"],**measurement(nearest,0,.1)))
        result["sourceComparison"]["boreBoundaryMm"]=distances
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
                "thickEndMm","thinEndMm","sectionThicknessMm","probeThicknessMm","boreBoundaryMm"]:
        checks = [r["sourceComparison"][key] for r in results if key in r["sourceComparison"]]
        if key in ("sectionThicknessMm","probeThicknessMm","boreBoundaryMm"):
            checks=[v for samples in checks for v in samples]
        summary[key]={"compared":len(checks),"match":sum(1 for c in checks if c["match"])}
    report=args.report or args.output/"results.json"
    report.write_text(json.dumps({"summary":summary,"cases":results},ensure_ascii=False,indent=2,allow_nan=False)+"\n",encoding="utf8")
    print(json.dumps(summary,ensure_ascii=False))
    return int(summary["fail"]>0)


if __name__=="__main__":
    raise SystemExit(main())
