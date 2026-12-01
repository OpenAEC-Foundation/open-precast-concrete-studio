"""Reconstruct the straight portions of the three Hoco balconies from their drawings.

Run with Python 3, optionally providing the two primary PDFs to check their hashes.
All geometry below uses millimetres. Published total quantities are held back from
the construction, then compared with an independent analytical integration.
"""
import argparse
import hashlib
import json
import math
from itertools import pairwise
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOC = "https://open.lisse.nl/wp/files/2026/04/"
HOCO = DOC + "008.-aanvullende-stukken-balkonbeglazing-BL-aanvullende-stukken-geanonimiseerd.pdf"
VOCON = DOC + "028.-FW-539-.-BL-VDV-520576-v3-Notitie_beschouwing_constructieve_veiligheid_balkonconstructie_Lisse-geanonimiseerd.pdf"
PDF_HASHES = (
    "1a52e5407f3ed88cc3e9b3cceb619d040c373d187f18d6a4068fe52d50abcf51",
    "35c69db3e4f5cc680d8a6c56c0c004451a0a29ae455ea96cd3a46859047ff80b",
)
# mark, plan, nodes and domain, length, low end of the front gutter, upper shelf setback
CASES = (
    ("P0610", "A01", 51, 54, 9170, "left", 1715),
    ("P0611", "A04", 74, 77, 8605, "left", 215),
    ("P0612", "A06", 95, 98, 7690, "right", 1715),
)
DEPTH = 3675
WALK_START = 250
WALK_END = DEPTH - 477
INNER, OUTER = 250, 220
RIDGE = 359
SHELF = RIDGE + 750 - 1000  # common parapet datum, VOCON p. 16


def build(mark, length, low, setback):
    # The enlarged part in VOCON p. 16 and the front elevation in the Hoco
    # drawings agree on the low outer shelf and raised inner shoulder.
    # Ring offsets 300, 340 and 445 are scaled from the centre of the plan.
    # The front gutter falls from 215 to 175 along X. In this straight-profile
    # approximation its midpoint value is the exact length-weighted average.
    gutter = (175 + 215) / 2
    section = [[0, INNER], [WALK_END, INNER], [WALK_END, OUTER],
               [DEPTH-445, gutter], [DEPTH-340, gutter], [DEPTH-300, RIDGE],
               [DEPTH-115, RIDGE], [DEPTH-115, SHELF], [DEPTH, SHELF]]
    side_widths = {"left":363 if mark == "A06" else 477, "right":477}
    profiles = []

    def step(x0, x1, y0, y1, height):
        difference = height - INNER
        if difference == 0:
            return
        profiles.append(dict(side="facade", face="top", startX=x0, endX=x1,
                             inset=y0, width=y1-y0, height=abs(difference),
                             operation="add" if difference > 0 else "remove", profile="step"))

    # Apply the dimensioned 250-to-220 mm walking slope only within its field.
    profiles.append(dict(side="facade", face="top", startX=side_widths["left"],
                         endX=length-side_widths["right"], inset=WALK_START,
                         width=WALK_END-WALK_START, height=INNER-OUTER,
                         operation="remove", profile="bevel", reverse=True))

    for edge in ("left", "right"):
        # The production plan gives the thicker shoulder and tapered mouth
        # along each side. The crossfall changes with Y. Represent those side
        # walls by strips with the mean material thickness of each sloping face.
        with_gutter = not (mark == "A06" and edge == "left")
        if with_gutter:
            z0,z1 = (160,175) if edge == low else (200,215)
            side_floor = (z0 + z1) / 2
            strips = [(0,115,SHELF), (115,300,RIDGE), (300,340,(RIDGE+side_floor)/2),
                      (340,445,side_floor), (445,477,(side_floor+(INNER+OUTER)/2)/2)]
        else:
            strips = [(0,115,SHELF), (115,300,RIDGE), (300,363,(RIDGE+(INNER+OUTER)/2)/2)]
        for a,b,z in strips:
            x0,x1 = (a,b) if edge == "left" else (length-b,length-a)
            step(x0,x1,0,WALK_END,z)

    cx = 415 if low == "left" else length-415
    # A01 and A06 change from 115 to 215 mm for the last 265 mm of the
    # setback. Keep the primary rectangular cut and record the 0.0265 m²
    # additional notch separately; two touching cuts cannot be entered.
    notch_x = 57.5 if low == "left" else length-57.5
    openings = [dict(kind="rect",x=notch_x,y=setback/2,width=115,depth=setback),
                dict(kind="round",x=cx,y=300,diameter=80)]
    return dict(thicknessMode="custom", thickness=INNER, freeThickness=OUTER,
                sectionProfile=section, slope=0, channelProfile="none",
                openings=openings, localProfiles=profiles, drain=False, finish="waffle", density=2500)


def volume_balance(data, length, setback):
    # Integrate the complete surface over Y and each local rectangular/bevel
    # addition independently from the JavaScript kernel or IFC tessellation.
    section = data["sectionProfile"]
    area = sum((b[0]-a[0])*(a[1]+b[1])/2 for a,b in pairwise(section))
    front_correction = length*sum((b[0]-a[0])*((a[1]+b[1])/2-OUTER)
                                  for a,b in pairwise(section) if a[0]>=WALK_END)
    full_field = length*(WALK_START*INNER + (WALK_END-WALK_START)*(INNER+OUTER)/2 + (DEPTH-WALK_END)*OUTER)
    solid = area*length
    for p in data["localProfiles"]:
        volume = (p["endX"]-p["startX"])*p["width"]*p["height"]
        solid += volume * (1 if p["operation"] == "add" else -1) * (.5 if p["profile"] == "bevel" else 1)
    # The round drain crosses the boundary of the strip at 445 mm.
    # Integrate its two circular segments instead of relying on the polygon mesh.
    radius, displacement = 40, 445-415
    cap = radius**2*math.acos(displacement/radius)-displacement*math.sqrt(radius**2-displacement**2)
    drain_floor = (160+175)/2
    inside_wall = (drain_floor+(INNER+OUTER)/2)/2
    drain = (math.pi*radius**2-cap)*drain_floor+cap*inside_wall
    notch = 115*setback*SHELF
    flat = length*DEPTH*235
    old_voids = length*100*15 + math.pi*radius**2*235
    stages = {"0.7.0":flat-old_voids, "herstel rechthoek 235":old_voids,
              "loopvlak":full_field-flat, "voorrand":front_correction,
              "zijranden":solid-front_correction-full_field, "insprong":-notch, "HWA":-drain}
    return {name:amount/1e6 for name,amount in stages.items()}


def reconstruct(sid, mark, page, node_page, length, low, setback):
    params = build(mark,length,low,setback)
    cx = params["openings"][1]["x"]
    probes = [dict(x=length/2,y=y,thickness=h) for y,h in (
        (WALK_START,INNER),(WALK_END,OUTER),(DEPTH-220,RIDGE),(DEPTH-60,SHELF))]
    probes.append(dict(x=cx,y=300,thickness=0))
    # Withhold the d=310 triangle at the column as a genuine independent test.
    # At A06 the d=310 callout is on the mirrored (right) triangle.
    probes.append(dict(x=425 if low=="left" else length-425,y=DEPTH-425,thickness=310))
    return dict(id=sid,input=params,probeSections=probes,
                method=f"Hoco {mark}, vormblad {page} en knopenblad {node_page}. Rechte doorsnede met 250–220 mm loopvlak, voorrand met goot, schouder en buitensponning; VOCON gerealiseerd randdetail blad 16.",
                notes="HWA Ø80 volgens vormblad. De rechte voor- en zijgoten gebruiken de gemiddelde bodemdikte van het afschot langs de goot. De buitenlip van 109 mm is afgeleid uit de 359 mm omhullende maat en het hoogteverschil onder twee metselwerkbladen. Zijwanden in de breedte en de schuine goothoeken zijn vereenvoudigd. Zie hoco.md.",
                drawing=HOCO+f"#page={page}",domain=HOCO+f"#page={node_page}",edgeDetail=VOCON+"#page=16",
                analyticalVolumeM3=round(sum(volume_balance(params,length,setback).values())/1000,9))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pdf", type=Path, help="optionally check the public Hoco source PDF")
    parser.add_argument("--vocon", type=Path, help="optionally check the independent as-built edge detail")
    parser.add_argument("--balance",action="store_true",help="show the individual volume contributions in litres")
    parser.add_argument("--output", type=Path, default=ROOT/"research/praktijktoets/hoco-details.json")
    args = parser.parse_args()
    for path, digest in zip([args.pdf,args.vocon],PDF_HASHES):
        if path and hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            parser.error(f"Onverwacht bronbestand: {path}")
    rows = [reconstruct(*c) for c in CASES]
    args.output.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    for row,case in zip(rows,CASES):
        print(row["id"],row["analyticalVolumeM3"])
        if args.balance:
            print({k:round(v,3) for k,v in volume_balance(row["input"],case[4],case[6]).items()})


if __name__ == "__main__":
    main()
