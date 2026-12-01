"""Measure downloaded balcony bodies. See research/praktijktoets/README.md for sources and units."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import quote

import ifcopenshell
import ifcopenshell.geom
import numpy as np
from ifcopenshell.util import shape
from shapely import Polygon, union_all


def section_thickness(triangles, point):
    """Intersect a vertical line with the actual triangles, in millimetres."""
    a = triangles[:, 0]
    b, c = triangles[:, 1] - a, triangles[:, 2] - a
    det = b[:, 0]*c[:, 1] - b[:, 1]*c[:, 0]
    use = np.abs(det) > 1e-8
    a, b, c, det = a[use], b[use], c[use], det[use]
    x, y = point[0] - a[:, 0], point[1] - a[:, 1]
    u, v = (x*c[:, 1] - y*c[:, 0])/det, (b[:, 0]*y - b[:, 1]*x)/det
    use = (u >= -1e-9) & (v >= -1e-9) & (u + v <= 1 + 1e-9)
    z = np.unique(np.round((a[:, 2] + u*b[:, 2] + v*c[:, 2])[use], 4))
    return round(float(z[1]-z[0]), 3) if len(z) == 2 else None


def measure(mesh, manufacturer):
    vertices = shape.get_vertices(mesh)*1000
    triangles = vertices[shape.get_faces(mesh)]
    faces = [Polygon(t[:, :2]) for t in triangles]
    footprint = union_all([p for p in faces if p.area > 1e-8], grid_size=0.001)
    area = footprint.area/1e6
    # The long axis of the minimum enclosing rectangle is a comparison axis.
    # Hi-Con publishes the facade direction explicitly (X even for Basic Line).
    if manufacturer:
        lo, hi = vertices.min(axis=0), vertices.max(axis=0)
        length, depth = (hi-lo)[:2]
        start, direction = np.array([(lo[0]+hi[0])/2, hi[1]]), np.array([0., -1.])
        probes = [20., 50., 100., depth*.37, depth*.71, 2170., 2190.]
    else:
        corners = np.array(footprint.minimum_rotated_rectangle.exterior.coords[:4])
        vectors = np.roll(corners, -1, axis=0) - corners
        lengths = np.linalg.norm(vectors, axis=1)
        index = int(np.argmax(lengths))
        length, depth = lengths[index], lengths[(index+1)%4]
        start = (corners[index]+corners[(index+1)%4])/2
        direction = vectors[(index+1)%4]/depth
        probes = [depth*p for p in (.13,.37,.71,.89)]
    sections = [[round(float(y),3),section_thickness(triangles,start + y*direction)] for y in probes]
    height = float(np.ptp(vertices[:,2]))
    volume = float(shape.get_volume(mesh))
    prismatic = abs(volume-area*height/1000) <= max(.000002,volume*.00002)
    rectangle = abs(length*depth/1e6-area) < .00004
    return dict(length=round(float(length),3),depth=round(float(depth),3),envelopeHeight=round(height,3),
                volume=round(volume,9),sourceArea=round(area,7),sections=sections,
                features=['rectangle'] if rectangle else ['irregular'],
                **({'thickness':round(height,3)} if prismatic else {}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('raw', type=Path)
    parser.add_argument('hicon_links', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    manufacturer = {r['file']:r for r in json.loads(args.hicon_links.read_text(encoding='utf8'))
                    if r['file'].startswith('hi-con-')}
    base = 'https://zenodo.org/records/5047709/files/'
    files = {f'a{i}.ifc':base+f'a{i}.ifc' for i in [1,4,6,8]}
    source = 'Coordination model and subcontractors models/BIMsight Projectdata1/MULTICOM-balkons.ifc'
    files['MULTICOM-balkons.ifc'] = ('https://github.com/openBIMstandards/Archive-DataSetSchependomlaan/'
        'blob/e6971d897b60f04ea28b4e3f2acf80d05f269197/'+quote(source))
    files.update({name:r['url'] for name,r in manufacturer.items()})
    rows, seen = [], {}
    settings = ifcopenshell.geom.settings()
    for name,url in files.items():
        path = args.raw/name
        f = ifcopenshell.open(str(path))
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if name == 'MULTICOM-balkons.ifc':
            elements = [e for e in f.by_type('IfcBeam') if e.Name == 'Balkon']
        elif name == 'a8.ifc':
            elements = [e for e in f.by_type('IfcSlab') if e.Name in ('BALKON','GALERIJ')]
        elif name in manufacturer:
            elements = f.by_type('IfcSlab')
        else:
            elements = [e for e in f.by_type('IfcSlab') if 'prefab' in str(e.Name).lower()
                        and 'balkon' in str(e.Name).lower()]
        for e in elements:
            item_id = None
            if name in manufacturer:
                body, = [r for r in e.Representation.Representations if r.RepresentationIdentifier == 'Body']
                parts = [(geom, ifcopenshell.geom.create_shape(settings,geom)) for geom in body.Items]
                item, mesh = max(parts,key=lambda p:shape.get_volume(p[1]))
                item_id = item.id()
            else:
                geometry = ifcopenshell.geom.create_shape(settings,e)
                mesh = geometry.geometry
            info = measure(mesh,name in manufacturer)
            typ = 'gallery' if e.Name == 'GALERIJ' else 'balcony'
            owner = ('Hi-Con' if name in manufacturer else 'Multicom · Schependomlaan' if name.startswith('MULTICOM')
                     else 'Krijnen & Hesselink · Zenodo')
            fingerprint = (owner,typ,round(info['length'],0),round(info['depth'],0),
                           round(info['envelopeHeight'],0),round(info['volume'],5),round(info['sourceArea'],4))
            # Different published Hi-Con connections remain identifiable. For building models
            # the same measurement set on multiple floors is counted once.
            if name not in manufacturer and fingerprint in seen:
                seen[fingerprint]['instances'] += 1
                continue
            row = dict(source=owner,url=url,title=manufacturer[name]['title'] if name in manufacturer else
                       f'{name} · {e.Name} · #{e.id()}',kind='model',type=typ,
                       guid=e.GlobalId,ifcId=e.id(),fileHash=digest,instances=1,**info)
            if name in manufacturer:
                row.update(reference=True,itemId=item_id,
                           evidence='Hi-Con conceptbalkon, grootste betonlichaam uit de Body-representatie.')
            else:
                row['evidence']='Prefab plaat uit het bron-IFC. Afmetingen en sneden gemeten aan het element.'
            rows.append(row)
            seen[fingerprint]=row
        print(name,len(elements),'plaatinstanties',flush=True)
    args.output.write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
    print(len(rows),'unieke vergelijkingen',flush=True)


if __name__ == '__main__':
    main()
