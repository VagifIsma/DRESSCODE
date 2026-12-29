"""Generate a small vector basemap for Baku. Input Geofabrik Azerbaijan OSM PBF.
Data © OpenStreetMap contributors, ODbL 1.0. Use osmium and shapely.
"""
import sys,json,osmium
from shapely.geometry import LineString,Polygon,box,Point
from shapely.ops import polygonize,unary_union
bounds=(49.77,40.32,50.0,40.46)
region=box(*bounds)
layers={k:[] for k in ['local','road','main','park','water','station','label']}
shore=[]
def points(coords):
    return [[round((x-49.8)*100000),round((y-40.3)*100000)] for x,y in coords]
def add(g,k):
    if g.is_empty:return
    if hasattr(g,'geoms'):
        for child in g.geoms:add(child,k)
    elif g.geom_type=='Polygon':layers[k].append(points(g.exterior.coords))
    elif g.geom_type=='LineString':layers[k].append(points(g.coords))
class City(osmium.SimpleHandler):
 def node(self,n):
    x,y=n.location.lon,n.location.lat
    if not (bounds[0]<x<bounds[2] and bounds[1]<y<bounds[3]):return
    k='station' if n.tags.get('station')=='subway' and n.tags.get('railway')=='station' else 'label' if n.tags.get('place') in ['town','suburb','city'] else None
    if k and 'name' in n.tags:layers[k].append([*points([(x,y)])[0],n.tags.get('name:en',n.tags['name'])])
 def way(self,w):
    h=w.tags.get('highway')
    k='main' if h in ['motorway','primary','trunk'] else 'road' if h in ['secondary','tertiary'] else 'local' if h in ['residential','unclassified','pedestrian'] else 'park' if w.tags.get('leisure')=='park' else w.tags.get('natural')
    if k not in ['local','road','main','park','coastline','water'] or len(w.nodes)<2:return
    coords=[(n.lon,n.lat) for n in w.nodes if n.location.valid()]
    if len(coords)<2:return
    line=LineString(coords)
    if not line.intersects(region):return
    if k=='coastline':
        shore.append(line.intersection(region))
        return
    if k in ['water','park']:
        if len(coords)<4 or coords[0]!=coords[-1]:return
        line=Polygon(coords).buffer(0)
    add(line.intersection(region).simplify(.000045),k)
City().apply_file(sys.argv[1],locations=True,idx='flex_mem')
for poly in polygonize(unary_union([region.boundary,*shore])):
    if poly.contains(Point(49.867,40.34)) and poly.area<region.area*.6:add(poly.simplify(.00006),'water')
print({k:len(v) for k,v in layers.items()},layers['station'][:3])
with open('public/baku.json','w') as f:json.dump({'source':'© OpenStreetMap contributors · ODbL 1.0 · Geofabrik Azerbaijan 2026-12-28',**layers},f,ensure_ascii=False,separators=(',',':'))

