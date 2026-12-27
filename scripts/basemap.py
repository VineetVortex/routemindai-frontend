import json, sys, pathlib
from shapely.geometry import shape, mapping, box
region=box(47,-5,115,50)
def read(name):
    return json.loads((pathlib.Path(sys.argv[1])/(name+'.json')).read_text(encoding='utf8'))['features']
out={}
for name in ['land','rivers_lake_centerlines']:
    data=[]
    for f in read(name):
        g=shape(f['geometry'])
        if g.intersects(region):
            data.append(mapping(g.intersection(region).simplify(.007)))
    out[name]={'type':'GeometryCollection','geometries':data}
out['cities']=[]
for f in read('populated_places_simple'):
    p=f['properties']
    if region.contains(shape(f['geometry'])):
        out['cities'].append([p.get('name_en') or p['name'],*f['geometry']['coordinates'],p['pop_max']])
out['cities'].sort(key=lambda x:-x[-1])
pathlib.Path('src/india.json').write_text(json.dumps(out,separators=(',',':')))
