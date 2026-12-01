"""Reconstruct footprint cuts and cross sections directly from the cited balcony sources."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

import ifcopenshell
import ifcopenshell.geom
from ifcopenshell.util import shape
import numpy as np
from shapely import LineString, MultiPoint, Point, Polygon, box, union_all


def load_script(name):
    source = Path(__file__).with_name(name + ".py")
    spec = importlib.util.spec_from_file_location(name, source)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


audit = load_script("praktijktoets")


def mm(value):
    return round(float(value), 4) + 0.0


def projection(triangles):
    projected = (Polygon(t[:, :2]) for t in triangles)
    return union_all([p for p in projected if p.area > 1e-8], grid_size=0.001)


def plate_coordinates(vertices, faces, manufacturer):
    if manufacturer:
        # Published Hi-Con orientation, X along the facade and Y towards the free edge.
        xy = vertices[:, :2] - [vertices[:, 0].min(), vertices[:, 1].max()]
        xy[:, 1] *= -1
    else:
        # Same reference axes as the baseline source audit, including mirrored instances.
        corners = np.array(projection(vertices[faces]).minimum_rotated_rectangle.exterior.coords[:4])
        edges = np.roll(corners, -1, axis=0) - corners
        lengths = np.linalg.norm(edges, axis=1)
        i = int(np.argmax(lengths))
        axes = np.stack((edges[i] / lengths[i], edges[(i+1) % 4] / lengths[(i+1) % 4]))
        xy = (vertices[:, :2] - corners[i]) @ axes.T
    xyz = np.column_stack((xy, vertices[:, 2] - vertices[:, 2].min()))
    return xyz[faces]


def rect_opening(bounds):
    x0, y0, x1, y1 = bounds
    return dict(kind="rect", x=mm((x0+x1)/2), y=mm((y0+y1)/2), width=mm(x1-x0), depth=mm(y1-y0))


def cutouts(footprint, length, depth):
    """Split orthogonal re-entrant plans into disjoint through-cut rectangles.

    The 0.02 mm simplification only removes tessellation noise. A diagonal, arc,
    or other residual over 0.02 mm * perimeter disqualifies the reconstruction.
    """
    ring = footprint.simplify(.02).exterior.coords
    limits = sorted({0., length} | {mm(x) for x, _ in ring if .02 < x < length-.02})
    stations = [limits[0]]
    for x in limits[1:]:
        if x-stations[-1] > .02:
            stations.append(x)
    active, completed = {}, []
    for x0, x1 in zip(stations, stations[1:]):
        strip = box(x0, 0, x1, depth)
        gap = strip.difference(footprint)
        parts = gap.geoms if hasattr(gap, "geoms") else [gap]
        current = {}
        for part in parts:
            if part.geom_type != "Polygon" or part.is_empty:
                continue
            a, b, c, d = part.bounds
            if c-a < .02 or d-b < .02 or part.area < .02*(x1-x0):
                continue
            if max(abs(x0-a), abs(x1-c)) > .02 or abs(part.area-(x1-x0)*(d-b)) > .02*strip.length:
                return None
            y0, y1 = (0 if b < .02 else mm(b)), (depth if d > depth-.02 else mm(d))
            key = (round(y0, 2), round(y1, 2))
            current[key] = (active.get(key, (x0,))[0], y0, x1, y1)
        completed.extend(bounds for key, bounds in active.items() if key not in current)
        active = current
    completed.extend(active.values())
    reconstructed = box(0, 0, length, depth).difference(union_all([box(*b) for b in completed]))
    if footprint.symmetric_difference(reconstructed).area > .02*footprint.length:
        return None
    return [rect_opening(bounds) for bounds in completed]


def upper_profile(triangles, x, depth):
    """Read the actual surface polygon at a source station, including slopes and lips."""
    section = audit.section_from_body(triangles, x)
    if section.geom_type != "Polygon" or section.is_empty or section.interiors:
        return None
    path = list(section.simplify(.01).exterior.coords)[:-1]
    bottom = [i for i, (_, z) in enumerate(path) if abs(z) < .01]
    if len(bottom) != 2 or not (abs(path[bottom[0]][0] - path[bottom[1]][0]) > depth-.02):
        return None
    path = path[bottom[0]:] + path[:bottom[0]]
    points = [[mm(y), mm(z)] for y, z in path if z > .01]
    if points[0][0] > points[-1][0]:
        points.reverse()
    if abs(points[0][0]) > .02 or abs(points[-1][0] - depth) > .02:
        return None
    if any(b[0] < a[0]-.0001 for a, b in zip(points, points[1:])):
        return None
    points[0][0], points[-1][0] = 0, depth
    return points


def probe(triangles, x, y):
    # Intersect an independent vertical line with source triangles. Count material
    # through separated layers, and record a true hole as a zero-thickness result.
    a = triangles[:, 0]
    b, c = triangles[:, 1]-a, triangles[:, 2]-a
    det = b[:, 0]*c[:, 1] - b[:, 1]*c[:, 0]
    use = np.abs(det) > 1e-8
    a, b, c, det = a[use], b[use], c[use], det[use]
    dx, dy = x-a[:, 0], y-a[:, 1]
    u, v = (dx*c[:, 1]-dy*c[:, 0])/det, (b[:, 0]*dy-b[:, 1]*dx)/det
    hit = (u >= -1e-9) & (v >= -1e-9) & (u+v <= 1+1e-9)
    z = np.unique(np.round((a[:, 2]+u*b[:, 2]+v*c[:, 2])[hit], 4))
    if len(z) % 2:
        raise ValueError(f"Ambiguous source ray at {x},{y}")
    return dict(x=mm(x), y=mm(y), thickness=mm((z[1::2]-z[::2]).sum()))


def building_details(s, triangles):
    length, depth = s["length"], s["depth"]
    footprint = projection(triangles)
    openings = cutouts(footprint, length, depth)
    inp, methods, notes = {}, [], []
    if openings:
        inp["openings"] = openings
        methods.append("Rechthoekige randuitsparingen uit de geprojecteerde broncontour.")
    if openings is None:
        notes.append("De grondvorm heeft schuine of gebogen kanten die buiten deze rechthoekige uitsparingen vallen.")
    station = None
    if "thickness" not in s and s["source"].startswith("Krijnen"):
        for fraction in [.41, .61, .31, .71, .21, .81]:
            x = mm(length*fraction)
            profile = upper_profile(triangles, x, depth)
            if profile:
                station = x
                inp.update(thicknessMode="custom", sectionProfile=profile, slope=0, drain=False)
                methods.append("Bovenzijde uit één dwarssnede van het bronlichaam op een aangegeven X buiten het midden. Vlakke onderzijde als nulpunt.")
                notes.append("Het profiel wordt in de editor over de plaatlengte herhaald. Afwijkende koppen en lokale aansluitingen kunnen een verschil geven.")
                break
    if not inp:
        return None
    samples = [(length*fx, depth*fy) for fx in [.237, .837] for fy in [.113, .436, .782]]
    for opening in openings or []:
        samples.append((opening["x"], opening["y"]))
    data = dict(input=inp, method=" ".join(methods), probeSections=[probe(triangles, x, y) for x, y in samples])
    if station is not None:
        data["profileStationX"] = station
    if notes:
        data["notes"] = " ".join(notes)
    return data


def hanger_details(s, triangles):
    length, depth = s["length"], s["depth"]
    footprint = projection(triangles)
    holes = [Polygon(ring) for ring in footprint.interiors if Polygon(ring).area > 1]
    assert len(holes) == 2
    openings, profiles, checks = [], [], []
    for hole in sorted(holes, key=lambda p:p.centroid.x):
        assert abs(hole.area-hole.envelope.area) < .01
        x0, y0, x1, y1 = hole.bounds
        opening = rect_opening(hole.bounds)
        x = opening["x"]
        openings.append(opening)
        # Start from actual BRep corner vertices on the sides of each slot. In
        # the concrete the inboard opening wall is inclined towards the top.
        side_vertices = triangles.reshape(-1, 3)
        side_vertices = side_vertices[np.abs(side_vertices[:, 0]-x0) < .002]
        at_bottom = side_vertices[np.abs(side_vertices[:, 1]-y0) < .002]
        neighbors = side_vertices[(side_vertices[:, 1] < y0-.01) & (side_vertices[:, 1] > y0-200)]
        assert len(at_bottom) and len(neighbors)
        shoulder_y = mm(neighbors[:, 1].max())
        # Measure the adjacent uninterrupted slab at the end of the ramp.
        z = probe(triangles, x0-3.123, y0)["thickness"]
        profiles.append(dict(side="free", face="top", inset=mm(depth-y0), startX=mm(x0), endX=mm(x1),
                             width=mm(y0-shoulder_y), height=z, profile="bevel", operation="remove"))
        for y in [shoulder_y-2.37, (shoulder_y+y0)/2, (y0+y1)/2, y1+2.37]:
            checks.append(probe(triangles, x, y))
    # The BRep also exposes horizontal bores on the two ends of the plate.
    # Read the hexagonal boundary shared by an end face and its blind end cap.
    v = np.unique(np.round(triangles.reshape(-1, 3), 4), axis=0)
    window = v[(v[:, 1] > 1970) & (v[:, 1] < 2050) & (v[:, 2] > 35) & (v[:, 2] < 70)]
    def bore_cap(x):
        hull = MultiPoint(window[np.abs(window[:, 0]-x) < .001, 1:]).convex_hull
        corners = list(hull.exterior.coords)[:-1]
        # IFC triangulation also splits the six straight sides at intermediate vertices.
        return Polygon([point for i, point in enumerate(corners)
                        if Point(point).distance(LineString([corners[i-1], corners[(i+1) % len(corners)]])) > .001])

    end = bore_cap(0)
    assert len(end.exterior.coords) == 7
    cy, cz = end.centroid.coords[0]
    ymin = end.bounds[0]
    stations = window[(np.abs(window[:, 1] - ymin) < .001) & (np.abs(window[:, 2] - cz) < .001), 0]
    bore_depth = mm(max(stations[stations < length/2]))
    assert abs(min(stations[stations > length/2]) - (length-bore_depth)) < .001
    cap = bore_cap(bore_depth)
    assert end.hausdorff_distance(cap) < .001
    overlap = sum(op["width"] for op in openings)
    omitted = dict(sectionYZ=[[mm(y), mm(z)] for y, z in list(end.exterior.coords)[:-1]],
                   xIntervals=[[0, bore_depth], [mm(length-bore_depth), length]],
                   sectionAreaMm2=mm(end.area), netVolumeM3=round(end.area*(2*bore_depth-overlap)/1e9, 9))
    for x in [bore_depth*.421, bore_depth+7.13, length-bore_depth*.421, length-bore_depth-7.13]:
        checks.append(probe(triangles, x, cy))
    return dict(input=dict(openings=openings, localProfiles=profiles), probeSections=checks,
                method="Vrije projectie én schuine snijwand van beide doorvoeren uit het grootste primaire betonlichaam van het trekstangmodel.",
                omittedSideBores=omitted,
                notes="De lokale afschuining sluit aan op de rechthoekige doorgang. Twee horizontale zeskantige boringen lopen elk 400 mm vanaf een koprand naar binnen. Na aftrek van de overlap met de doorvoeren verklaren ze circa 0,494 liter ontbrekende uitsparing. Deze boringen en de kleinere blinde gaten zijn buiten de modelinvoer gelaten.")


def catalogue(s):
    if s.get("cutoutLength") != 600 or s.get("cutoutDepth") != 600:
        return None
    exact = "cutoutOffsetX" in s and "cutoutOffsetY" in s
    x = s.get("cutoutOffsetX", 450)+300
    y = s.get("cutoutOffsetY", 445)+300
    return dict(input=dict(openings=[dict(kind="rect", x=x, y=y, width=600, depth=600)]),
                method="Fabriekstabel en principeschets voor een linkse uitvoering, blad 56 (gedrukt 54).",
                notes=("Linkse plaatsing bemaat op de getekende plaat van 3580 mm." if exact else
                       "Aangenomen positie voor dit type: linkse uitvoering op dezelfde randafstanden als het getekende 3580 mm-type; de tabel specificeert voor dit merk wel 600 × 600 mm."),
                positionSource="dimensioned" if exact else "assumed")


def hoco(s):
    marks = {"A01": (51, 415), "A04": (74, 415), "A06": (95, s["length"]-415)}
    mark = s["title"].split()[-1]
    page, x = marks[mark]
    return dict(input=dict(openings=[dict(kind="round", x=x, y=300, diameter=80)]),
                method=f"Hoco productietekening {mark}, pdf-blad {page}, onderdelenlijst 06-080-TG en HWA-maatketen.",
                notes="Hart 415 mm vanaf zijrand (A06 rechts), 300 mm vanaf betonnen gevelrand. Bij A01/A06 bevat de zijdelingse maatketen 35 + 80 + 300 mm, bij A04 115 + 300 mm. De uitstekende EPS behoort buiten de betonmaat. De berekening op blad 50 noemt een nog te verplaatsen HWA; de modelpositie volgt de getoonde tekening.")


def update_inventory(path, details):
    """Keep the original bytes of every row outside this targeted update."""
    data = path.read_bytes()
    text = data.decode("utf-8-sig")
    updates = {d["id"]: d for d in details}
    decoder = json.JSONDecoder()
    chunks = []
    cursor = 0
    i = text.index("[")+1
    count = 0
    while True:
        while text[i].isspace() or text[i] == ",":
            i += 1
        if text[i] == "]":
            break
        row, stop = decoder.raw_decode(text, i)
        if row["id"] in updates:
            detail = updates.pop(row["id"])
            original = json.loads(text[i:stop])
            row["input"].update(detail["input"])
            row["modelBasis"] = " ".join(v for v in (detail["method"], detail.get("notes")) if v)
            if "probeSections" in detail:
                row["probeSections"] = detail["probeSections"]
            if row != original:
                chunks.extend([text[cursor:i], json.dumps(row, ensure_ascii=False, separators=(",", ":"))])
                cursor = stop
                count += 1
        i = stop
    if updates:
        raise ValueError(f"Unknown example IDs in detail data: {list(updates)}")
    if count:
        chunks.append(text[cursor:])
        encoding = "utf-8-sig" if data.startswith(b"\xef\xbb\xbf") else "utf-8"
        path.write_bytes("".join(chunks).encode(encoding))
    return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("raw", type=Path, help="directory with the original IFC files")
    parser.add_argument("inventory", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--update-inventory", action="store_true", help="apply the detailed inputs and independent probes to the given inventory")
    args = parser.parse_args()
    rows = json.loads(args.inventory.read_text(encoding="utf-8-sig"))
    files, hashes = {}, {}
    settings = ifcopenshell.geom.settings()
    details = []
    for row in rows:
        s = row["sourceData"]
        if "fileHash" in s:
            maker = s["source"] == "Hi-Con"
            if maker and "trekstang" not in s["title"].lower():
                continue
            name = Path(s["url"]).name if maker else s["title"].split(" · ")[0]
            if name not in files:
                path = args.raw/name
                hashes[name] = hashlib.sha256(path.read_bytes()).hexdigest()
                files[name] = ifcopenshell.open(str(path))
            assert hashes[name] == s["fileHash"], name
            model = files[name]
            obj = model.by_guid(s["guid"])
            assert obj.id() == s["ifcId"]
            geometry = ifcopenshell.geom.create_shape(settings, model.by_id(s["itemId"]) if maker else obj)
            mesh = geometry if maker else geometry.geometry
            triangles = plate_coordinates(shape.get_vertices(mesh)*1000, shape.get_faces(mesh), maker)
            data = hanger_details(s, triangles) if maker else building_details(s, triangles)
            if data:
                data["sourceHash"] = hashes[name]
                data["orientation"] = "Hi-Con gevel als y=0" if maker else "Assen van de kleinste omschreven rechthoek, zoals in de oorspronkelijke bronmeting. y=0 dient als meetreferentie."
        elif "Hoco" in s["source"] and "De Waterkanten" in s["title"]:
            data = hoco(s)
        else:
            data = catalogue(s)
        if data:
            details.append(dict(id=row["id"], **data))
    args.output.write_text(json.dumps(details, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    print(f"{len(details)} gedetailleerde invoeren: {args.output}")
    if args.update_inventory:
        print(f"{update_inventory(args.inventory, details)} inventarisrijen bijgewerkt.")


if __name__ == "__main__":
    main()
