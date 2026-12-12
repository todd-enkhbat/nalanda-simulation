"""A length of woven cloth passing over the left shoulder and under the right arm.

The control net is in millimetres on the common rig. It describes a conjectural
costume, not a record of how a particular resident wore a robe.
"""
import json
from math import tau

import bpy
import numpy as np
from stage import ROOT, S, key, material, mesh, node, noise, obj, ramp, relief, wire

NET = np.array(json.loads((ROOT / "apps/world/src/scene/wrap.json").read_text())) / 1000


def weave(pigment, upper):
    dye = np.array(pigment) * ([0.82, 0.68, 0.55] if upper else [0.66, 0.5, 0.39])
    m, t, p = material("Madder and ochre", dye, 0.93)
    wire(t, 0.26, p, "Sheen Weight")
    uv = node(t, "TexCoord").outputs["UV"]
    wire(t, ramp(t, noise(t, 16, 4, uv), dye * 0.91, dye * 1.13), p, "Base Color")
    relief(t, p, noise(t, 460, 3, uv), 0.00074, 0.47)
    return m


def spline(points, t):
    # Catmull-Rom interpolation first along the selvedge then across the bolt.
    x = t * (len(points) - 1)
    i = np.minimum(x.astype(int), len(points) - 2)
    f = (x - i).reshape((-1,) + (1,) * (points.ndim - 1))
    a, b, c, d = (points[np.clip(i + j, 0, len(points)-1)] for j in (-1, 0, 1, 2))
    return b + 0.5*f*((c-a)+f*((2*a-5*b+4*c-d)+f*(3*(b-c)+d-a)))


def tailoring(upper, cols, rows):
    u, v = np.meshgrid(np.linspace(0, 1, cols), np.linspace(0, 1, rows))
    if upper:
        grid = spline(spline(NET.transpose(1,0,2), u[0]).transpose(1,0,2), v[:,0])
        normal = np.cross(np.gradient(grid, axis=1), np.gradient(grid, axis=0))
        normal /= np.maximum(np.linalg.norm(normal, axis=2, keepdims=True), 1e-7)
        # Folds fan from the tuck, then open out over the shoulder blade.
        a = v*6.4 + 0.14*np.sin(tau*u*2 + v*5) + 0.33*np.sin(u*7+v*2)
        crease = np.sin(a*tau) + 0.38*np.sin(2*a*tau+0.85) + 0.21*np.sin(83*v+5*u)
        folds = (0.005+0.006*np.sin(u*tau)**2) * crease
        folds += (0.004+0.016*v**3) * np.sin(66*u + 4*v + 1.3*np.cos(11*u))
        folds += 0.008*np.exp(-((v-0.014)/0.012)**2) + 0.004*np.exp(-((v-0.982)/0.01)**2)
        grid += normal * folds[...,None]
        return u, v, grid
    return u, v, None


def lower(bones, u, v, sway):
    # The free edge crosses the front twice. A section hugs the moving
    # calves on their diagonal rather than flattening the wrap between them.
    a = tau*(u*1.092 - 0.328) + 0.21*v**2
    w = (1-v)**1.42
    z = bones["pelvis"].head.z + 0.102 - 0.794*(1-v)
    centers = []
    for s in ("l", "r"):
        joints = [bones[k+"_"+s].head for k in ("foot", "calf", "thigh")]
        centers.append([np.interp(z, [p.z for p in joints], [p[i] for p in joints]) for i in range(2)])
    x,y = np.mean(centers,axis=0)
    dx,dy = np.subtract(*centers)*0.5
    wave = (0.012+0.011*w)*(np.sin(12*a+2.5*v+0.48*np.cos(a*5-v*3))
                            +0.37*np.cos(21*a+v*4)+0.22*np.sin(8*a-4*v))
    wave += 0.005*np.sin(37*v+3*np.sin(a*3))*v**3 + 0.018*u**18
    wave += 0.004*np.exp(-((v-0.015)/0.012)**2)
    c,s = np.cos(a),np.sin(a)
    contact = np.tanh((dx*c+dy*s)*10)
    x += c*(0.137+wave+0.017*w) + dx*contact*0.71
    y += s*(0.139+wave+0.035*w) + dy*contact + sway*w
    tuck = 1 - 0.43*np.clip((v-0.67)/0.33,0,1)**1.4
    x = x*tuck + bones["pelvis"].head.x*(1-tuck)
    y = y*tuck + bones["pelvis"].head.y*(1-tuck) - 0.022*v**4
    z += w*(0.34*np.abs(dy)+0.017*np.cos(3*a+2*sway)+0.09*dy*c+0.018*np.sin(5*a+v))
    return np.stack((x,y,z),axis=2)


def leg_clearance(xyz,skin):
    ix=np.indices(xyz.shape[:2])
    v=ix[0]/(xyz.shape[0]-1)
    a=2*np.pi*(ix[1]/(xyz.shape[1]-1)*1.092-.328)+.21*v*v
    x,y,z=xyz.transpose(2,0,1)
    points=skin[(skin[:,2]<.87)&(skin[:,2]>.03)]
    # Horizontal sections through the loaded calf. A skin proxy with a
    # soft edge follows the heel through toe-off, when the shin is oblique.
    change=np.zeros_like(z)
    side=np.tanh(np.sin(a)*3.)
    for px,py,pz in points:
        np.maximum(change, (py-y)*side+.021-5.5*(pz-z)**2-10*(px-x)**2, out=change)
    for _ in range(4):
        blurred=sum(np.roll(change,k,axis) for axis in (0,1) for k in (1,-1))*.25
        change=np.maximum(change,blurred)
    taper=np.clip((.88-z)/.17,0,1)
    y+=change*side*taper
    x+=.024*np.tanh(x/.107)*taper*np.clip((z-.18)/.2,0,1)


def shoulder(bones, grid, v, sway):
    l, r = [np.array(bones["upperarm_"+s].head) for s in ("l","r")]
    hip = np.array(bones["pelvis"].head)
    mid = (l+r)*0.5
    turn = np.arctan2(l[1]-r[1], l[0]-r[0])
    out = grid.copy()
    x,y,z = out.transpose(2,0,1)
    f = np.clip((z-0.86)/0.49,0,1)
    theta = turn*f
    x[:],y[:] = (x*np.cos(theta)-(y+0.09)*np.sin(theta),
                 x*np.sin(theta)+(y+0.09)*np.cos(theta)-0.09)
    out += (hip-[0,0,0.89]) + f[...,None]*(mid-hip-[0,-0.09,0.472])
    # Support the hanging corner against the back of the moving thigh.
    knee = bones["calf_l"].head
    knee2 = bones["calf_r"].head
    rear = np.clip((y+0.07)/0.23, 0, 1)
    y += 0.034*rear*np.exp(-((v-0.735)/0.18)**2)
    y += np.maximum(0,max(knee.y,knee2.y)-0.07)*v**6*rear
    y += sway*v**4
    x += 0.5*sway*v**5
    return out


def drape(rig, pigment, hero):
    skin = next(o for o in rig.children if o.name.startswith("Body")) if hero else None
    panels = []
    for upper, nx, ny in [(False, 104, 42), (True, 92, 92)] if hero else [(False, 48, 20), (True, 44, 36)]:
        u,v,grid = tailoring(upper,nx,ny)
        mat = weave(pigment,upper)
        name = "Over the shoulder" if upper else "Tucked under-robe"
        fs = [(i,i+1,i+nx+1,i+nx) for i in range(nx*(ny-1)) if (i+1)%nx]
        cloth = mesh(name, np.zeros((u.size,3)), fs, mat)
        uv = cloth.uv_layers.new()
        coords = np.stack((u*1.36,v),axis=2).reshape(-1,2)
        uv.data.foreach_set("uv", coords[np.array(fs).ravel()].astype('f').ravel())
        piece = obj(name,cloth)
        piece.parent = rig
        piece.shape_key_add(name="Rest")
        if hero:
            piece.modifiers.new("Soft folds","SUBSURF").render_levels = 1
        piece.modifiers.new("Turned selvedge","SOLIDIFY").thickness = 0.0024
        panels.append((piece,u,v,grid))
    # Damped inertial lag toward each posed target. Strong friction at the
    # tuck and shoulder, with gravity and gusts acting on the free edge.
    offset, speed = 0,0
    history = {}
    step = 1 if hero else 6
    for f in range(0,121+step,step):
        S.frame_set(f)
        for j in range(step):
            speed += (0.49*np.sin((f+j)*0.12)-5.4*speed-25*offset)/24
            offset += speed/24
        for piece,u,v,grid in panels:
            upper = grid is not None
            target = shoulder(rig.pose.bones,grid,v,offset) if upper else lower(rig.pose.bones,u,v,offset)
            slack = (v**4 if upper else (1-v)**2)[...,None]
            if hero and piece in history:
                pos, vel = history[piece]
                # Semi-implicit spring, two substeps. Limit residual travel at contact.
                for _ in range(2):
                    vel += ((target-pos)*810 - vel*29 + [0,0,-9.81])/48
                    pos += vel/48
                diff = np.clip(pos-target,-0.038,0.038)*slack
                xyz = target + diff
            else:
                history[piece] = (target.copy(),np.zeros_like(target))
                xyz = target
            if hero and not upper:
                # Use the posed cage before weld and subdivision. Displace a
                # copy so the spring history remains unconstrained.
                body = skin.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
                co = np.empty((len(body.vertices), 3), dtype="f")
                body.vertices.foreach_get("co", co.ravel())
                xyz = xyz.astype("f")
                leg_clearance(xyz, co)
            if f == 0:
                piece.data.shape_keys.key_blocks[0].data.foreach_set("co", xyz.astype("f").ravel())
                piece.data.vertices.foreach_set("co", xyz.astype("f").ravel())
            shape = piece.shape_key_add(name=f"Contact {f}",from_mix=False)
            shape.data.foreach_set("co",xyz.astype('f').ravel())
            for at,value in ((f-step,0.0),(f,1.0),(f+step,0.0)):
                key(shape,"value",value,at)
    S.frame_set(1)
