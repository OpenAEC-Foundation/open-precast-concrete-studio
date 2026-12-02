"""Run with uv run --python 3.12 --with ifcopenshell==0.9.0.post1 --with pytest tests/verify-ifc.py"""

import argparse
import hashlib
import json
import math
import subprocess
import tempfile
from pathlib import Path
from collections import Counter
from decimal import Decimal
from itertools import combinations

import ifcopenshell
import ifcopenshell.geom
import ifcopenshell.validate
import numpy as np
from ifcopenshell.util import element, shape, unit

# Measured directly on manufacturer's IFC2X3 solid #14918, in its original
# coordinates. Compare this independent source with our IFC4 triangle geometry.
REF_BOTTOM = [(0,252.1),(35.00025,251.75),(37.54342,256.05491),(42.54317,256.00491),
              (44.99975,251.65),(2210,230)]
REF_TOP = [(0,317.1),(2143.53535,338.53535),(2165,360),(2210,360)]


def interpolate(points, ordinate):
    for (x0,y0), (x1,y1) in zip(points, points[1:]):
        if x0 - 1e-8 <= ordinate <= x1 + 1e-8:
            return y0 + (y1-y0) * (ordinate-x0)/(x1-x0)
    raise ValueError(ordinate)


def cut_depth(state, y, prefix, shape):
    if shape == "none":
        return 0
    width = state[prefix+"Width"]
    from_lip = state["depth"] - y - state[prefix+"Inset"]
    if not 0 <= from_lip <= width:
        return 0
    factor = 1 if shape == "rect" else 1 - abs(2*from_lip/width - 1)
    return factor * state[prefix+"Depth"]


def section_dimensions(state, y):
    depth = state["depth"]
    if state.get("thicknessMode") == "reference":
        return (interpolate(REF_BOTTOM, 2210-y)-339.2,
                interpolate(REF_TOP, 2210-y)-339.2)
    thickness = state["thickness"]
    if state.get("thicknessMode") == "linear":
        thickness += (state["freeThickness"]-thickness)*y/depth
    walking_surface = -state["slope"]*y/100
    top = walking_surface
    if state["upstand"] and y < state["upstandWidth"]:
        top += state["upstandHeight"]
    if state.get("facadeRebate") and y < state["rebateWidth"]:
        top -= state["rebateDepth"]
    if state.get("edgeProfile", "none") != "none":
        dist = y if state["edgeSide"] == "facade" else depth-y
        if dist < state["edgeWidth"]:
            fraction = 1 if state["edgeProfile"] == "step" else (1-dist/state["edgeWidth"])
            thickness += state["edgeDrop"]*fraction
    bottom = walking_surface - thickness
    if state.get("dripGroove"):
        bottom += cut_depth(state, y, "drip", "v")
    return bottom, top - cut_depth(state, y, "channel", state.get("channelProfile","none"))


def plan_width(state, y):
    length = state["length"]
    if state["shape"] == "trapezoid":
        return length-2*state["cut"]*(1-y/state["depth"])
    if state["shape"] == "chamfer":
        return length-max(0, y-state["depth"]+state["cut"])
    return length


def station_intervals(state):
    depth = state["depth"]
    stations = {0, depth}
    if state["upstand"]:
        stations.add(state["upstandWidth"])
    if state.get("facadeRebate"):
        stations.add(state["rebateWidth"])
    if state["shape"] == "chamfer":
        stations.add(depth-state["cut"])
    if state.get("edgeProfile", "none") != "none":
        w = state["edgeWidth"]
        # These are user-entered decimal dimensions. 600.2 - 517.8 is 82.4.
        stations.add(w if state["edgeSide"] == "facade" else float(Decimal(str(depth))-Decimal(str(w))))
    if state.get("thicknessMode") == "reference":
        stations.update(2210-y for y, _ in REF_TOP + REF_BOTTOM)
    for prefix, shape in [("channel",state.get("channelProfile","none")),("drip","v" if state.get("dripGroove") else "none")]:
        if shape != "none":
            lip = depth-state[prefix+"Inset"]
            stations.update((lip, lip-state[prefix+"Width"]))
            if shape == "v":
                stations.add(lip-state[prefix+"Width"]/2)
    stations = sorted(stations)
    return list(zip(stations, stations[1:]))


def expected_volume(state, intervals):
    # Two-point Gauss integration is exact for width * thickness on each affine band.
    total = 0
    for low, high in intervals:
        mid, half = (low+high)/2, (high-low)/2
        for y in (mid-half/math.sqrt(3), mid+half/math.sqrt(3)):
            bottom, top = section_dimensions(state, y)
            total += half*plan_width(state, y)*(top-bottom)
    return total/1e9


def ray_z(triangles, x, y):
    heights = []
    for a,b,c in triangles:
        ab, ac = b-a, c-a
        determinant = ab[0]*ac[1]-ab[1]*ac[0]
        if abs(determinant) < 1e-8:
            continue
        u = ((x-a[0])*ac[1]-(y-a[1])*ac[0])/determinant
        v = (ab[0]*(y-a[1])-ab[1]*(x-a[0]))/determinant
        if min(u, v, 1-u-v) >= -1e-10:
            heights.append(round(a[2]+u*ab[2]+v*ac[2], 6))
    return sorted(set(heights))


def check_section(state, design, triangles, intervals):
    # Slice the actual IFC representation vertically at X=L/2 and compare each
    # smooth interval against independent input and the exported section data.
    ring = [(1000*y,1000*z) for y,z in zip(design["Doorsnede A-A Y"], design["Doorsnede A-A Z"],strict=True)]
    for lo,hi in intervals:
        for fraction in (0.001,0.37,0.999):
            y = lo+(hi-lo)*fraction
            expected = section_dimensions(state,y)
            positions = ray_z(triangles,state["length"]/2,y)
            metadata = sorted(interpolate(sorted((a,b)),y) for a,b in zip(ring, ring[1:]+ring[:1])
                              if min(a[0],b[0]) < y < max(a[0],b[0]))
            for result in (positions,metadata):
                assert len(result) == 2, (state["mark"],y,result)
                for actual,reference in zip(result,expected,strict=True):
                    assert math.isclose(actual,reference,abs_tol=2e-5), (state["mark"], y, actual, reference)


def compare_source(source_path, exported_path):
    """Check the actual central section of the published IFC2X3 concrete body."""
    digest = hashlib.sha256(source_path.read_bytes()).hexdigest()
    assert digest == "122f946af3e3f12f2e2ea84546fe76f3053b97a1f94c7878ddeccc86ba5296ca", digest
    source = ifcopenshell.open(str(source_path))
    exported = ifcopenshell.open(str(exported_path))
    settings = ifcopenshell.geom.settings()
    source_mesh = ifcopenshell.geom.create_shape(settings, source.by_id(14918))
    reconstructed = ifcopenshell.geom.create_shape(settings, exported.by_type("IfcSlab")[0])
    def triangles(mesh):
        return shape.get_vertices(mesh)[shape.get_faces(mesh)]*1000
    native_triangles = triangles(source_mesh)
    output_triangles = triangles(reconstructed.geometry)
    state = json.loads(exported_path.with_suffix(".json").read_text(encoding="utf-8"))
    differences = []
    for lo,hi in station_intervals(state):
        for fraction in (0.1,0.5,0.9):
            y = lo+(hi-lo)*fraction
            native = ray_z(native_triangles,1000,2210-y)
            produced = ray_z(output_triangles,1000,y)
            assert len(native) == len(produced) == 2
            differences.extend(abs((z-339.2)-other) for z,other in zip(native,produced,strict=True))
    assert max(differences) < 0.0001, max(differences)
    print(f"Hi-Con IFC2X3 vs IFC4: {len(differences)//2} section probes, max error {max(differences):.6f} mm; "
          f"manufacturer concrete body {shape.get_volume(source_mesh):.9f} m³; "
          f"central section extrusion {shape.get_volume(reconstructed.geometry):.9f} m³.")


def check_serialized_shells(file):
    """Inspect raw STEP face indices before the geometry kernel welds or heals them."""
    context, = file.by_type("IfcGeometricRepresentationContext", include_subtypes=False)
    tolerance = context.Precision
    for shell in file.by_type("IfcPolygonalFaceSet"):
        assert shell.Closed
        points = np.array(shell.Coordinates.CoordList)
        assert all(np.linalg.norm(a-b) > tolerance for a,b in combinations(points,2)), "Coincident IFC vertices"
        seen = set()
        directed_edges = Counter()
        for face in shell.Faces:
            indices = tuple(face.CoordIndex)
            assert len(set(indices)) == len(indices) >= 3, f"Collapsed IFC face #{face.id()}: {indices}"
            key = frozenset(indices)
            assert key not in seen, f"Duplicate IFC face #{face.id()}"
            seen.add(key)
            polygon = points[np.array(indices)-1]
            local = polygon-polygon[0]
            twice_area = np.linalg.norm(np.cross(local,np.roll(local,-1,axis=0)).sum(axis=0))
            longest_edge = np.linalg.norm(np.roll(polygon,-1,axis=0)-polygon,axis=1).max()
            assert twice_area > tolerance*longest_edge, f"No resolvable area in IFC face #{face.id()}"
            directed_edges.update(zip(indices, indices[1:]+indices[:1]))
        assert all(n == 1 and directed_edges[(b,a)] == 1 for (a,b),n in directed_edges.items()), "Non-manifold IFC shell"


def check_local_details(path):
    """Measure the four independent features of the actual exported rectangular test plate."""
    logger = ifcopenshell.validate.json_logger()
    ifcopenshell.validate.validate(str(path),logger,express_rules=True)
    assert not logger.statements, logger.statements
    file = ifcopenshell.open(str(path))
    check_serialized_shells(file)
    slab, = file.by_type("IfcSlab")
    obj = ifcopenshell.geom.create_shape(ifcopenshell.geom.settings(),slab)
    verts = shape.get_vertices(obj.geometry)*1000
    triangles = verts[shape.get_faces(obj.geometry)]
    design = element.get_pset(slab,"OpenPrecast_Ontwerp")
    qto = element.get_pset(slab,"Qto_SlabBaseQuantities")
    # Opening Ø80 is written as an inscribed regular 128-gon; compare its
    # polygonal solid exactly and its theoretical cylinder separately.
    circle = 128/2*40**2*math.sin(2*math.pi/128)
    gross = 2380*1490
    net = gross-600*600-circle
    additional = 1040*175*40
    removed = 440*180*28/2
    expected = (net*220+additional-removed)/1e9
    mesh_volume = shape.get_volume(obj.geometry)
    assert math.isclose(mesh_volume,expected,abs_tol=2e-9)
    assert math.isclose(qto["NetVolume"],expected,abs_tol=2e-9)
    assert math.isclose(qto["NetWeight"],expected*2450,abs_tol=.00001)
    assert abs(mesh_volume-(expected-(math.pi*40**2-circle)*220/1e9)) < .0000005
    assert math.isclose(design["Bruto projectieoppervlak"],gross/1e6)
    assert math.isclose(design["Netto projectieoppervlak"],net/1e6)
    assert design["Aantal sparingen"]==design["Aantal plaatselijke randprofielen"]==2
    assert design["Aantal doorsnedecontouren"]==2 and design["Doorsnede A-A X"]==1.19
    # Check rays crossing either face of each opening, both finite ends of each
    # underside profile, and two depths on the bevel. None lie on a transition.
    for x in (480,520,790,810,1190,1390,1410,1530,1550,1970,1985,2000,2020,2050,2070):
        for y in (17,155,185,390,425,700,990,1005,1050,1080,1100,1130,1290,1340,1450):
            rect = 800<x<1400 and 400<y<1000
            circular = (x-2020)**2 + (y-1080)**2 < 40**2
            # Avoid points on the theoretical circle; its chords lie just inside.
            if abs(math.hypot(x-2020,y-1080)-40) < .1:
                continue
            bottom = -220.
            if 500<x<1540 and y<175:
                bottom -= 40
            if 1540<x<1980 and y>1310:
                bottom += 28*(1-(1490-y)/180)
            actual=ray_z(triangles,x,y)
            wanted=[] if rect or circular else [bottom,0.]
            assert len(actual)==len(wanted) and np.allclose(actual,wanted,atol=.00002,rtol=0),(x,y,actual,wanted)
    spans=[]
    for i in [1,2]:
        ys=design[f"Doorsnede A-A {i} Y"]
        zs=design[f"Doorsnede A-A {i} Z"]
        spans.append((round(min(ys)*1000),round(max(ys)*1000)))
        assert len(ys)==len(zs)>=4 and min(zs)<0 and max(zs)==0
    assert sorted(spans)==[(0,400),(1000,1490)]
    print(f"{path.name}: two through-openings, local step and bevel, IFC4 EXPRESS, net {mesh_volume:.9f} m³")


def check_hanger(path):
    """Intersect the published BP-T01 project's actual IFC4 with cuts from Hi-Con P0049."""
    file=ifcopenshell.open(str(path))
    logger=ifcopenshell.validate.json_logger()
    ifcopenshell.validate.validate(str(path),logger,express_rules=True)
    assert not logger.statements, logger.statements
    check_serialized_shells(file)
    slab,=file.by_type("IfcSlab")
    assert slab.Tag=="BP-T01"
    obj=ifcopenshell.geom.create_shape(ifcopenshell.geom.settings(),slab)
    vertices=shape.get_vertices(obj.geometry)*1000
    triangles=vertices[shape.get_faces(obj.geometry)]
    design=element.get_pset(slab,"OpenPrecast_Ontwerp")
    quantities=element.get_pset(slab,"Qto_SlabBaseQuantities")
    # Six YZ corners read from planar end faces of source solid #2329. Its
    # manufacturer's Z datum lies 109.2 mm below the editor's facade datum.
    corners=np.array([(1994,52.1),(2002,38.2436),(2018,38.2436),(2026,52.1),
                      (2018,65.9564),(2002,65.9564)])
    corners[:,1]-=109.2
    for x in (0,400,1800,2200):
        on_face=vertices[np.abs(vertices[:,0]-x)<.0001,1:]
        assert all(np.linalg.norm(on_face-p,axis=1).min()<.0001 for p in corners),(x,corners)
    # The slot and its top ramp were already present. The net hexagon length
    # is 2 × (400 − 28.75), since each horizontal bore crosses the vertical slot.
    reference={"thicknessMode":"reference","length":2200,"depth":2210,"shape":"rectangle","cut":0,"upstand":False}
    gross=expected_volume(reference,station_intervals(reference))
    bottom,top=section_dimensions(reference,2007.5)
    slots=2*28.75*105*(top-bottom)/1e9
    ramps=2*28.75*110*70.1/2e9
    drilled=3*math.sqrt(3)/2*16**2*2*(400-28.75)/1e9
    expected=gross-slots-ramps-drilled
    volume=shape.get_volume(obj.geometry)
    for value,target in ((volume,expected),(quantities["NetVolume"],expected),
                         (design["Uitsparingsvolume zijboringen"],drilled),
                         (quantities["NetArea"],(2200*2210-2*28.75*105)/1e6)):
        assert math.isclose(value,target,abs_tol=1e-9,rel_tol=0),(value,target)
    # Signed residual against the independently measured primary source body.
    assert 0 < (volume-.424825731)*1000 < .034
    for x in (1,84,99.701,115,399,401,1799,1801,2085,2100.299,2115,2199):
        for y in (1993,1995,2001,2005,2010,2019,2025,2027):
            low,high=section_dimensions(reference,y)
            half=min(8*math.sqrt(3),(16-abs(y-2010))*math.sqrt(3))
            heights=[low,high]
            if x in (99.701,2100.299):
                heights=[]
            elif half>0 and (x<400 or x>1800):
                heights=[low,-57.1-half,-57.1+half,high]
            actual=ray_z(triangles,x,y)
            assert len(actual)==len(heights) and np.allclose(actual,heights,rtol=0,atol=.00002),(x,y,actual,heights)
    print(f"{path.name}: both six-sided bores, blind ends, slot overlap, source coordinates, EXPRESS and {volume:.9f} m³")


def check_custom_notch(path):
    """A clipped edge opening intersects a finite soffit strip and a stepped custom section."""
    file=ifcopenshell.open(str(path))
    logger=ifcopenshell.validate.json_logger()
    ifcopenshell.validate.validate(str(path),logger,express_rules=True)
    assert not logger.statements, logger.statements
    check_serialized_shells(file)
    slab,=file.by_type("IfcSlab")
    obj=ifcopenshell.geom.create_shape(ifcopenshell.geom.settings(),slab)
    verts=shape.get_vertices(obj.geometry)*1000
    triangles=verts[shape.get_faces(obj.geometry)]
    design=element.get_pset(slab,"OpenPrecast_Ontwerp")
    section_area=160*230+(1500-160)*(165+140)/2+100*(140+145)/2
    expected=(section_area*3000-200*160*230+(500-100)*120*20-400*100*25/2)/1e9
    assert math.isclose(shape.get_volume(obj.geometry),expected,abs_tol=1e-9)
    assert math.isclose(element.get_pset(slab,"Qto_SlabBaseQuantities")["NetVolume"],expected,abs_tol=1e-9)
    assert math.isclose(design["Netto projectieoppervlak"],(3000*1600-200*160)/1e6)
    for x in (10,150,210,599,601,1500,1690,1710,2080,2110,2900):
        for y in (10,119,121,159,161,210,225,290,319,323,500,1300,1505,1590):
            low=-20 if 100<x<600 and y<120 else 0.
            high=230 if y<160 else 165-25*(y-160)/1340 if y<1500 else 140+5*(y-1500)/100
            if 1700<x<2100 and 220<y<320:
                high-=25*(y-220)/100
            expected_z=[] if x<200 and y<160 else [low,high]
            actual=ray_z(triangles,x,y)
            assert len(actual)==len(expected_z) and np.allclose(actual,expected_z,atol=.00002,rtol=0),(x,y,actual,expected_z)
    print(f"{path.name}: net {expected:.9f} m³ after both the edge opening and the remaining underside strip")


def check_export(path):
    state = json.loads(path.with_suffix(".json").read_text(encoding="utf-8"))
    logger = ifcopenshell.validate.json_logger()
    ifcopenshell.validate.validate(str(path), logger, express_rules=True)
    assert not logger.statements, logger.statements
    file = ifcopenshell.open(str(path))
    assert file.schema == "IFC4"
    check_serialized_shells(file)
    slab, = file.by_type("IfcSlab")
    assert slab.Tag == state["mark"] and slab.PredefinedType == "FLOOR"
    assert slab.Name == ("Galerijplaat" if state["element-type"] == "gallery" else "Balkonplaat")
    storey = element.get_container(slab)
    assert storey.Name == state["storey"] and storey.is_a("IfcBuildingStorey")
    assert element.get_aggregate(storey).is_a("IfcBuilding")
    assert slab.ObjectType == ("Prefab galerijplaat" if state["element-type"] == "gallery" else "Prefab balkonplaat")
    assert element.get_material(slab).Name == "beton_gewapend_prefab-element"
    link, = (rel for rel in slab.HasAssociations if rel.is_a("IfcRelAssociatesClassification"))
    assert link.RelatingClassification.Identification == ("23.23" if state["element-type"] == "gallery" else "23.22")
    assert link.RelatingClassification.Name == ("vloeren; constructief, galerijen" if state["element-type"] == "gallery" else "vloeren; constructief, balkons")
    assert link.RelatingClassification.ReferencedSource.Name == "NL-SfB"
    assert unit.calculate_unit_scale(file) == 1
    assert unit.get_project_unit(file, "MASSUNIT").Prefix == "KILO"

    length, depth, cut = state["length"], state["depth"], state["cut"]
    footprint = length * depth
    if state["shape"] == "chamfer":
        footprint -= cut**2 / 2
    if state["shape"] == "trapezoid":
        footprint -= depth * cut
    intervals = station_intervals(state)
    volume = expected_volume(state, intervals)
    sets = element.get_psets(slab)
    assert sets["Pset_SlabCommon"]["IsExternal"] is True
    assert sets["Pset_SlabCommon"]["LoadBearing"] is True
    assert math.isclose(sets["Qto_SlabBaseQuantities"]["NetVolume"], volume)
    assert math.isclose(sets["Qto_SlabBaseQuantities"]["NetWeight"], volume * state["density"])
    assert math.isclose(sets["OpenPrecast_Ontwerp"]["Horizontaal projectieoppervlak"], footprint * 1e-6)
    assert sets["OpenPrecast_Ontwerp"]["Gevelopstand"] == state["upstand"]
    design = sets["OpenPrecast_Ontwerp"]
    mode = state.get("thicknessMode", "constant")
    assert design["Dikteverloop"] == {"constant":"Constant", "linear":"Lineair", "reference":"Hi-Con referentiedoorsnede"}[mode]
    channel = state.get("channelProfile","none")
    uniform = mode == "constant" and state.get("edgeProfile","none") == "none"
    assert ("Verticale plaatdikte" in design) == (uniform and channel == "none" and not state.get("dripGroove") and not state.get("facadeRebate"))
    assert design["Gevelsponning bovenzijde"] == bool(state.get("facadeRebate"))
    if state.get("facadeRebate"):
        assert math.isclose(design["Breedte gevelsponning"], state["rebateWidth"]/1000)
        assert math.isclose(design["Diepte gevelsponning"], state["rebateDepth"]/1000)
        removed = expected_volume({**state, "facadeRebate":False}, intervals) - volume
        assert math.isclose(design["Uitsparingsvolume gevelsponning"], removed, abs_tol=1e-11)
    assert design["Langsgoot bovenzijde"] == {"none":"Geen","v":"V-goot","rect":"Rechthoekige langsgoot"}[channel]
    if channel != "none" or state.get("dripGroove"):
        for key, prefix, enabled in [("langsgoot","channel",channel != "none"),("waterhol","drip",state.get("dripGroove"))]:
            if enabled:
                assert math.isclose(design["Breedte "+key], state[prefix+"Width"]/1000)
                assert math.isclose(design["Diepte "+key], state[prefix+"Depth"]/1000)
                uncut = {**state, ("channelProfile" if prefix == "channel" else "dripGroove"):("none" if prefix == "channel" else False)}
                assert math.isclose(design["Uitsparingsvolume "+key], expected_volume(uncut, intervals)-volume, abs_tol=1e-11)
    if mode == "reference":
        assert design["Bron referentiedoorsnede"].endswith("2000x2200x65-115-basis-isokorf.ifc")
    if mode == "linear":
        assert math.isclose(design["Basisdikte gevelzijde"], state["thickness"]/1000)
        assert math.isclose(design["Basisdikte vrije rand"], state["freeThickness"]/1000)
    if state.get("edgeProfile", "none") != "none":
        assert math.isclose(design["Extra dikte randprofiel"], state["edgeDrop"]/1000)
        assert math.isclose(design["Breedte randprofiel"], state["edgeWidth"]/1000)
        assert design["Zijde randprofiel"] == ("Gevel" if state["edgeSide"] == "facade" else "Vrije rand")
    for y, name in [(0, "gevelzijde"), (depth, "vrije rand")]:
        bottom, top = section_dimensions(state,y)
        assert math.isclose(design["Totale eindhoogte " + name], (top-bottom)/1000)
    assert design["Referentieprofiel fabrikant"] == {"generic":"Generiek", "vebo":"Vebo", "omg":"OMG Prefabbeton"}[state["supplier"]]
    assert design["Constructieve uitwerking"] == "Open"
    assert design["HWA-reservering"] == state["drain"]
    assert design["Hekwerkreservering"] == state["railing"]
    assert design["Aantal HWA-reserveringen"] == int(state["drain"])
    assert design["Aantal hekwerkreserveringen"] == (3 if state["railing"] else 0)
    assert ("Status reserveringen" in design) == (state["drain"] or state["railing"])
    def check_reservation(property_name, enabled, fraction, y):
        if not enabled:
            assert property_name not in design
            return
        width = plan_width(state,y)
        left = (length-width)/2 if state["shape"] == "trapezoid" else length-width
        expected = ((left + fraction*width)/1000, y/1000, section_dimensions(state,y)[1]/1000)
        for measured, coordinate in zip(design[property_name], expected, strict=True):
            assert math.isclose(measured, coordinate, abs_tol=1e-10)
    drain_y = depth if channel == "none" else depth-state["channelInset"]-state["channelWidth"]/2
    check_reservation("Positie HWA-reservering", state["drain"], state.get("drainPosition",66)/100, drain_y)
    for i, fraction in enumerate([.1, .5, .9], start=1):
        check_reservation(f"Positie hekwerkreservering {i}", state["railing"], fraction, depth)
    assert unit.get_project_unit(file, "MASSDENSITYUNIT").UnitType == "MASSDENSITYUNIT"

    geometry = ifcopenshell.geom.create_shape(ifcopenshell.geom.settings(), slab)
    mesh_volume = shape.get_volume(geometry.geometry)
    assert math.isclose(mesh_volume, volume, rel_tol=1e-7), (mesh_volume, volume)
    vertices = shape.get_vertices(geometry.geometry)
    check_section(state, design, vertices[shape.get_faces(geometry.geometry)]*1000, intervals)
    limits = [section_dimensions(state, y) for lo,hi in intervals for y in (lo+1e-8, hi-1e-8)]
    expected_height = (max(top for _,top in limits)-min(bottom for bottom,_ in limits))/1000
    for measured, expected in zip(vertices.max(axis=0) - vertices.min(axis=0),
                                  (length/1000, depth/1000, expected_height), strict=True):
        assert math.isclose(measured, expected, abs_tol=1e-7)
    ids = {root.GlobalId for root in file.by_type("IfcRoot")}
    assert len(ids) == len(file.by_type("IfcRoot"))
    print(f"{path.name}: {slab.Name}, {mesh_volume:.6f} m³, EXPRESS OK", flush=True)
    return ids, slab.GlobalId


def check_vebo(path, expected_volume, expected_area, ring=False):
    logger = ifcopenshell.validate.json_logger()
    ifcopenshell.validate.validate(str(path), logger, express_rules=True)
    assert not logger.statements, logger.statements
    file = ifcopenshell.open(str(path))
    check_serialized_shells(file)
    slab = file.by_type("IfcSlab")[0]
    quantities = element.get_psets(slab)
    assert math.isclose(quantities["Qto_SlabBaseQuantities"]["NetVolume"], expected_volume, abs_tol=1e-8)
    assert math.isclose(quantities["OpenPrecast_Ontwerp"]["Horizontaal projectieoppervlak"], expected_area, abs_tol=1e-8)
    geometry = ifcopenshell.geom.create_shape(ifcopenshell.geom.settings(), slab)
    mesh_volume = shape.get_volume(geometry.geometry)
    assert math.isclose(mesh_volume, expected_volume, abs_tol=1e-8), (path, mesh_volume, expected_volume)
    if ring:
        design = quantities["OpenPrecast_Ontwerp"]
        assert design["Ringgoot bovenzijde"]
        assert math.isclose(design["Uitsparingsvolume ringgoot"], 0.0132, abs_tol=1e-9)
        assert math.isclose(design["Positie HWA-reservering"][2], -0.015, abs_tol=1e-9)
        triangles = shape.get_vertices(geometry.geometry)[shape.get_faces(geometry.geometry)]*1000
        assert np.allclose(ray_z(triangles, 1600, 100), [-180,-15], atol=1e-6)
        assert np.allclose(ray_z(triangles, 1600, 800), [-180,0], atol=1e-6)
    print(f"{path.name}: onafhankelijk IFC-volume {mesh_volume:.6f} m³, EXPRESS OK", flush=True)


def check_typed_corner(path):
    top=(3200*40+1600*40-40*40)*20/1e9
    underside=(3200*60+1600*60-60*60)*25/1e9
    check_vebo(path,0.9216-top+underside,5.12)
    file=ifcopenshell.open(str(path))
    slab,=file.by_type("IfcSlab")
    design=element.get_psets(slab)["OpenPrecast_Ontwerp"]
    assert design["Aantal getypeerde randdetails"]==2
    assert design["Randdetail 1 type"]=="Kozijnsponning met ondersprong"
    assert design["Randdetail 2 zijde"]=="Linker kopkant"
    geometry=ifcopenshell.geom.create_shape(ifcopenshell.geom.settings(),slab)
    triangles=shape.get_vertices(geometry.geometry)[shape.get_faces(geometry.geometry)]*1000
    assert np.allclose(ray_z(triangles,20,20),[-205,-20],atol=1e-6)
    assert np.allclose(ray_z(triangles,100,100),[-180,0],atol=1e-6)


def check_grate_accessories(path):
    logger=ifcopenshell.validate.json_logger()
    ifcopenshell.validate.validate(str(path),logger,express_rules=True)
    assert not logger.statements, logger.statements
    file=ifcopenshell.open(str(path))
    slab,=file.by_type('IfcSlab')
    bars=file.by_type('IfcReinforcingBar')
    accessories=file.by_type('IfcDiscreteAccessory')
    thermal=[part for part in accessories if part.Name.startswith('Isokorf')]
    grates=[part for part in accessories if part.Name.startswith('Inlegrooster')]
    assert len(bars)==78 and len(thermal)==3 and len(grates)==1
    for part in [*bars,*thermal,*grates]:
        assert part.Name and part.ObjectType
        links=[rel for rel in part.HasAssociations if rel.is_a('IfcRelAssociatesClassification')]
        assert len(links)==1 and links[0].RelatingClassification.Identification=='23.22'
    assert all(element.get_material(part).Name=='metaal_staal_generiek' for part in [*bars,*grates])
    assert all(element.get_material(part).Name=='isolatie_generiek_generiek' for part in thermal)
    grate=grates[0]
    data=element.get_psets(grate)['OpenPrecast_Inlegrooster']
    assert math.isclose(data['Oplegging'],.037,abs_tol=1e-12)
    assert math.isclose(data['Inlegspeling'],.003,abs_tol=1e-12)
    assert math.isclose(data['Spijlafstand'],.033,abs_tol=1e-12)
    grate_shape=ifcopenshell.geom.create_shape(ifcopenshell.geom.settings(),grate)
    expected_grate=(2*3*374+9*468*3)*20/1e9
    assert math.isclose(shape.get_volume(grate_shape.geometry),expected_grate,abs_tol=1e-9)
    design=element.get_psets(slab)['OpenPrecast_Ontwerp']
    assert design['Aantal sparingen met roostersponning']==1
    assert math.isclose(design['Uitsparingsvolume roostersponningen'],.001248,abs_tol=1e-10)
    expected=.9216-.0216-.001248
    solid=ifcopenshell.geom.create_shape(ifcopenshell.geom.settings(),slab)
    assert math.isclose(shape.get_volume(solid.geometry),expected,abs_tol=1e-9)
    assert math.isclose(element.get_pset(slab,'Qto_SlabBaseQuantities')['NetVolume'],expected,abs_tol=1e-9)
    faces=shape.get_vertices(solid.geometry)[shape.get_faces(solid.geometry)]*1000
    assert np.allclose(ray_z(faces,1600,630),[-180,-20],atol=1e-6)
    assert not ray_z(faces,1600,800)
    assert math.isclose(bars[0].NominalDiameter,.01,abs_tol=1e-12)
    assert math.isclose(bars[0].BarLength,3.13,abs_tol=1e-12)
    assert math.isclose(shape.get_volume(ifcopenshell.geom.create_shape(ifcopenshell.geom.settings(),thermal[0]).geometry),.0216,abs_tol=1e-9)
    print(f'{path.name}: roostersponning, inlegrooster, {len(bars)} staven en {len(thermal)} Isokorf-modules, IFC4 EXPRESS, beton {expected:.6f} m3',flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-reference", type=Path, help="Official Hi-Con IFC2X3 file, checksum in docs/bim-referentie.md")
    options = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    with tempfile.TemporaryDirectory(prefix="opc-ifc-") as folder:
        subprocess.run(["node", "tests/export-ifc.cjs", folder], cwd=root, check=True)
        base = Path(folder)
        original = check_export(base / "base.ifc")
        revision = check_export(base / "revision.ifc")
        other = check_export(base / "gallery.ifc")
        for name in ("wedge","step","diagonal","coincident","decimal","reference","gutter","vchannel","cornerChannel","rebate","rebateGallery"):
            check_export(base / (name + ".ifc"))
        check_vebo(base/"veboRing.ifc",0.9216-0.0132,5.12,ring=True)
        check_vebo(base/"veboInsetLeft.ifc",(5.12-0.09)*0.18,5.12-0.09)
        check_vebo(base/"veboInsetBoth.ifc",(5.12-0.18)*0.18,5.12-0.18)
        check_vebo(base/"veboInsetRing.ifc",(5.12-0.18)*0.18-0.0132,5.12-0.18,ring=True)
        check_vebo(base/"veboHead.ifc",0.9216-0.0015,5.12)
        check_typed_corner(base/"typedCorner.ifc")
        check_grate_accessories(base/"grateAccessories.ifc")
        check_typed_corner(root/"examples/BP-VEBO-D01.ifc")
        subprocess.run(["node","tests/plaatselijke-details.cjs","--write-fixture",folder],cwd=root,check=True)
        check_local_details(base/"localDetails.ifc")
        check_custom_notch(base/"customNotch.ifc")
        check_hanger(base/"hanger.ifc")
        if options.source_reference:
            compare_source(options.source_reference, base / "reference.ifc")
        assert original == revision, "Stable identifiers across revisions"
        assert original[0].isdisjoint(other[0]), "Distinct projects have distinct IDs"
