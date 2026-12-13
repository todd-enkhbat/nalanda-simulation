"""Small studio props. The photographed leaf is a later comparison (see ATTRIBUTION)."""
from math import cos, pi, sin, tau

import bpy
from mathutils import Vector as V
from stage import SCHOOL, PUBLIC, box, flat, grid_mesh, key, local, material, mesh, node, obj, surface, wire


def strand(points, width, mat):
    data = bpy.data.curves.new("Cord", "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = width
    data.bevel_resolution = 2
    line = data.splines.new("POLY")
    line.points.add(len(points)-1)
    for v, p in zip(line.points,points):
        v.co = (*p,1)
    data.materials.append(mat)
    return obj("Cord",data)


def packet(origin):
    wood = surface("timber")
    cord = flat((0.17,0.041,0.01))
    angle = -0.5

    def point(x,y,z):
        return origin + V((x*cos(angle)-y*sin(angle),x*sin(angle)+y*cos(angle),z))

    box(wood,point(0,0,0.005),(0.45,0.104,0.010),angle,0.09)
    for i in range(17):
        ink = (0.54+0.09*sin(39*i),0.294+0.06*cos(16*i),0.075)
        box(flat(ink), point(0.001*sin(i*42),0.001*cos(i*73),0.012+i*0.0027),
            (0.426,0.087,0.00255),angle+0.004*cos(i*18),0.03)
    # Lift the board away to reveal the miniature. Model the exposed cut edge,
    # avoid making up pseudo-script, and retain the original aspect of the crop.
    box(wood,point(0.035,-0.123,0.004),(0.45,0.104,0.008),angle+0.072,0.11)
    mat,t,p = material("Met 2001.445c • comparison",(1,1,1),0.86)
    scan = node(t,"TexImage")
    scan.image = bpy.data.images.load(str(PUBLIC/"manuscripts/met-2001-445c-table.webp"))
    wire(t,scan.outputs[0],p,"Base Color")
    corners = [(0,0),(1,0),(1,1),(0,1)]
    leaf = mesh("Leaf",[point((u-.5)*.419,(v-.5)*.063,.0572) for u,v in corners],[(0,1,2,3)],mat)
    uv = leaf.uv_layers.new()
    for i,(u,v) in enumerate(corners):
        uv.data[i].uv = (1-u,1-v)
    obj("Manuscript comparison",leaf)
    for side in (-1,1):
        x = .155*side
        strand([point(x,.048,.003),point(x,.05,.051),point(x,.042,.059),
                point(x,-.043,.059),point(x,-.052,.053),point(x,-.054,.009),
                point(x,-.059,.003)],.0019,cord)
        strand([point(x+.004*sin(i*.5)+side*i*.004,-.059+.006*sin(i*.24),.003) for i in range(23)],.0017,cord)


def draw_water():
    p = SCHOOL["plan"]
    well = p["well"]
    if not well:
        return
    def point(x,y,z):
        return local(SCHOOL,well["x"]+x,-well["z"]+y,p["COURT"]+z)
    fiber = flat((.245,.119,.034),.9)
    for x in (-1.1,0,1.1):
        strand([point(x+(i-60)*.0014,.114*cos(i*.36),1.875+.114*sin(i*.36)) for i in range(121)],.011,fiber)
    rope = strand([(0,0,0),(0,0,-2.56)],.014,fiber)
    rope.location = point(0,.112,1.88)
    for frame in range(0,130,6):
        key(rope,"rotation_euler",(.036*sin(frame*.071),.072*cos(frame*.067),0),frame)
    water = flat((.008,.032,.036),.16)
    obj("Water in the shaft",grid_mesh("Water",65,15,lambda u,v:
        point(.9*v*cos(tau*u),.9*v*sin(tau*u),-3.85+.005*cos(30*v)),water))
    for i in range(3):
        r = .13+i*.034
        def jug(u,v):
            width=r*(.34+.66*sin(pi*min(v*1.25,1))**.71+.075*cos(41*v)*v**6)
            return point(-1.17-.27*i+width*cos(u*tau),-.97+.27*i+width*sin(u*tau),v*r*2.22)
        pot = obj("Ochre jug", grid_mesh("Wheel thrown",37,35,jug,flat((.27,.091,.044),.58)))
        pot.modifiers.new("Lip","SOLIDIFY").thickness=.009
    strand([point(-1.44+(.152-i*.00022)*cos(i*.22),-.26+(.152-i*.00022)*sin(i*.22),.014+.00042*i)
            for i in range(205)],.012,fiber)
