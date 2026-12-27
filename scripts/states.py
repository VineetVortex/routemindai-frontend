"""Simplify DataMeet ECI-derived Admin2 polygons for display only, CC BY 2.5 IN."""
import json, pathlib, sys, shapefile
from shapely.geometry import shape, mapping
features=[]
for item in shapefile.Reader(sys.argv[1]).iterShapeRecords():
    geom=shape(item.shape.__geo_interface__).simplify(.025)
    center=geom.representative_point()
    features.append(dict(type='Feature',properties=dict(name=item.record[0],center=[center.x,center.y]),geometry=mapping(geom)))
pathlib.Path('public/states.json').write_text(json.dumps(dict(type='FeatureCollection',features=features),separators=(',',':')))
