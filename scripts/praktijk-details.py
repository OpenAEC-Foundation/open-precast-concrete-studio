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


def blind_pockets(triangles, datum, slope):
    """Measure the small blind top recesses separately from the axial bores."""
    normals=np.cross(triangles[:,1]-triangles[:,0],triangles[:,2]-triangles[:,0])
    # In the reflected manufacturer coordinates the upward inner bottom has
    # negative winding. Its small horizontal triangles form one floor per hole.
    floors=(np.ptp(triangles[:,:,2],axis=1)<.001) & (normals[:,2]<-.01)
    floors &= (np.ptp(triangles[:,:,0],axis=1)<20) & (np.ptp(triangles[:,:,1],axis=1)<20)
    footprint=union_all([Polygon(t[:,:2]) for t in triangles[floors]],grid_size=.00001)
    result=[]
    for floor in sorted(footprint.geoms,key=lambda f:f.bounds):
        x0,y0,x1,y1=floor.bounds
        x,y=floor.centroid.coords[0]
        assert abs(x1-x0-18)<.001 and 210.43<floor.area<210.46
        xy=triangles[:,:,:2]
        local=np.all((xy>=[x0-.001,y0-.001]) & (xy<=[x1+.001,y1+.001]),axis=(1,2))
        facets=triangles[local]
        assert len(facets)==16
        depths=datum+slope*facets[:,:,1]-facets[:,:,2]
        # Integrate the missing volume against the uninterrupted walking plane
        # over the XY projection of every real pocket facet (inclined walls).
        delta=-np.sum(depths.mean(axis=1)*normals[local,2])/2
        result.append(dict(x=mm(x),y=mm(y),floorWidthMm=mm(x1-x0),
                           centreDepthMm=mm(datum+slope*y-facets[:,:,2].min()),
                           volumeCm3=round(float(delta)/1000,6)))
    return result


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
    for stop in (bore_depth, length-bore_depth, length):
        assert end.hausdorff_distance(bore_cap(stop)) < .001
    # Determine the model elevation reference from two points on the walking
    # surface. Input Hi-Con vertices use a bottom datum specific to that file.
    mid = audit.section_from_body(triangles,length/2)
    def surface(y):
        return mid.intersection(LineString([(y,-1),(y,s["envelopeHeight"]+1)])).bounds[3]
    ya,yb=depth*.31,depth*.62
    slope = (surface(yb)-surface(ya))/(yb-ya)
    assert abs(slope+.01)<1e-5
    datum = surface(ya)-slope*ya
    diameter = mm(end.bounds[2]-ymin)
    side_bores = [dict(side=side, y=mm(cy), z=mm(cz-datum), length=bore_depth, diameter=diameter)
                  for side in ("left","right")]
    overlap = sum(op["width"] for op in openings)
    net_volume = round(end.area*(2*bore_depth-overlap)/1e9, 9)
    for x in [bore_depth*.421, bore_depth+7.13, length-bore_depth*.421, length-bore_depth-7.13]:
        checks.append(probe(triangles, x, cy))
    source_sections = []
    for sign,origin in [(1,0),(-1,length)]:
        for offset in [bore_depth*.173,bore_depth*.817,bore_depth-.123,bore_depth+.123]:
            x = mm(origin+sign*offset)
            for dy in [-diameter*.382,diameter*.071,diameter*.439]:
                checks.append(probe(triangles,x,mm(cy+dy)))
            if offset < bore_depth:
                # Slice the triangulated supplier body at an independent X (not
                # an end face used for parameter fitting); retain its real loop.
                solid = audit.section_from_body(triangles,x)
                inner, = [Polygon(ring).simplify(.001) for ring in solid.interiors if Polygon(ring).contains(Point(cy,cz))]
                assert inner.hausdorff_distance(end)<.001, (x,inner.wkt,end.wkt)
                source_sections.append(dict(x=x,sectionYZ=[[mm(y),mm(z-datum)] for y,z in list(inner.exterior.coords)[:-1]]))
    pockets=blind_pockets(triangles,datum,slope)
    # These separate recesses are kept as negative controls. The 0.8 input
    # models horizontal drilling, so a failed point here remains visible.
    checks.extend(probe(triangles,p["x"],p["y"]) for p in pockets)
    return dict(input=dict(openings=openings, localProfiles=profiles,sideBores=side_bores), probeSections=checks,
                method="Doorvoeren, schuine snijwanden en zeskantige boringen uit het primaire betonlichaam van het trekstangmodel. Boordiameter over de hoekpunten en insteeklengte komen uit de randcontouren en beide eindvlakken.",
                sourceBoreSections=source_sections, boreVolumeM3=net_volume, sourceWalkDatumMm=mm(datum),
                omittedTopPockets=pockets,
                notes="Aan weerszijden snijdt de zijboring door de verticale sparing. De overlappende uitsparing telt één keer. De bron bevat ook "+str(len(pockets))+" afzonderlijke blinde gaten in het loopvlak; hun bronvolume en afwijkende dikten staan in de meting.")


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
            for field in ("probeSections","sourceBoreSections","boreVolumeM3"):
                if field in detail:
                    row[field] = detail[field]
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
    parser.add_argument("--hoco-details",type=Path,
                        default=Path(__file__).resolve().parents[1]/"research/praktijktoets/hoco-details.json",
                        help="Hoco drawing measurements, keyed by the original inventory identifiers")
    args = parser.parse_args()
    rows = json.loads(args.inventory.read_text(encoding="utf-8-sig"))
    drawings=json.loads(args.hoco_details.read_text(encoding="utf-8-sig"))
    by_id={row["id"]:row for row in drawings}
    if len(drawings)!=3 or set(by_id)!={"P0610","P0611","P0612"}:
        raise ValueError("De Hoco-meetstaat moet de drie oorspronkelijke elementmerken A01, A04 en A06 bevatten")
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
            data = {k:v for k,v in by_id[row["id"]].items() if k!="id"}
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
