# Data review · 27 December 2026

## India facility research

All rows concern India. Sources A and B identify Indian customs locations. They do not assign railway station codes or UN/LOCODEs. Names below are short research labels. Some rows describe a customs area rather than a single operator. A historical customs listing alone cannot establish current service, exact terminal position or supported transport modes.

- A is the [ICEGATE locations list](https://www.icegate.gov.in/sites/default/files/2022-12/ICEGATE%202.0%20live%20locations%20%281%29.pdf). See the ICD and SEA classifications.
- B is [ICEGATE Customs–DGFT Annexure C](https://www.icegate.gov.in/sites/default/files/2022-02/ICES%201%205%20Customs%20-%20DGFT%20Message%20Formats%20Version%201%209%20%2821%2007%2008%29.pdf#page=62). It provides historical code evidence.
- C is the [Ministry of Ports, Shipping and Waterways annual report](https://shipmin.gov.in/sites/default/files/Annual%20Report%202024-25%20-%20English.pdf). It is background for major ports. Haldia's exact customs location remains unresolved.

| Facility or area | City / locality | State | Type | Customs code | Evidence |
|---|---|---|---|---|---|
| ICD Tughlakabad | New Delhi | Delhi | ICD | INTKD6 | A |
| ICD Patparganj | Delhi | Delhi | ICD | INPPG6 | A |
| Delhi Air Cargo | New Delhi | Delhi | Air | INDEL4 | B |
| ICD Dadri | Dadri | Uttar Pradesh | ICD | INDER6 | A |
| ICD Garhi Harsaru | Gurugram | Haryana | ICD | INGHR6 | A |
| GRFL ICD Piyala | Faridabad | Haryana | ICD | INBFR6 | A |
| Mundra SEZ Port | Mundra | Gujarat | Sea | INMUN1 | A |
| Kandla customs area | Kandla | Gujarat | Sea | INIXY1 | A |
| Pipavav GPPL | Rajula | Gujarat | Sea | INPAV1 | A |
| Hazira Port | Surat | Gujarat | Sea | INHZA1 | A |
| Nhava Sheva | Navi Mumbai | Maharashtra | Sea | INNSA1 | B |
| Mumbai customs area | Mumbai | Maharashtra | Sea | INBOM1 | A |
| Sanganer ICD | Jaipur | Rajasthan | ICD | INJAI6 | A |
| RAJSICO Basni ICD | Jodhpur | Rajasthan | ICD | INJUX6 | A |
| PSWC Dhandari Kalan ICD | Ludhiana | Punjab | ICD | INDDL6 | A |
| Chennai Sea | Chennai | Tamil Nadu | Sea | INMAA1 | B |
| Kamarajar Port | Ennore | Tamil Nadu | Sea | INENR1 | A |
| Kolkata customs area | Kolkata | West Bengal | Sea | INCCU1 | A |
| Haldia Dock Complex | Haldia | West Bengal | Sea | Pending | C |
| Visakhapatnam customs area | Visakhapatnam | Andhra Pradesh | Sea | INVTZ1 | A |
| Cochin customs area | Kochi | Kerala | Sea | INCOK1 | A |

The read-only list in Ports can be searched and exported. The Kandla entry is a customs-area lead for Deendayal. The Dadri area contains multiple separately coded facilities. The [Delhi airport cargo overview](https://www.newdelhiairport.in/cargo/) also describes multiple cargo terminals. Never substitute the nearest city or airport centre. Before importing, match the operator, legal name, equipment, current service and surveyed gate or siding, record an authorized source, review date and permission to reuse. Government references support the factual review. No blanket redistribution licence is assumed.

## Existing network

The Java API supplies five records. INTKD6 (28.509070, 77.289040), INMUN1 (22.730000, 69.705000) and INNSA1 (18.945278, 72.940000) have stored latitude and longitude. Their exact physical terminal locations require independent review. INPPG6 and INDEL4 remain null. Only two outbound rail records from INTKD6 are flagged active. The static files src/demo-ports.json and src/demo-routes.json capture those API responses on 27 December 2026 for the demonstration fallback. They contain no shipment records.

[JNPA](https://www.jnport.gov.in/page/rail-access/SmdDc3FGTHJJeWlhVVF6MFEzcDBlZz09) and [Adani Ports](https://www.adaniports.com/-/media/Project/Ports/Investor/Investor-Downloads/Operational-Highlights/Q1-FY26.pdf#page=17) provide connectivity context. The [Railways Ministry release](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2287642&lang=2&reg=48) identifies Dadri and JNPT as Western Dedicated Freight Corridor endpoints. No computed itinerary has train-specific authorization from Indian Railways, DFCCIL or CONCOR. The freight layer uses OSM tags. It is unsuitable for certifying a WDFC service.

## Reusable geographic data

- The regional graph, track paths, stations and railway overlays are derived from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derivative databases are available in public/graph.json, public/tracks.geojson, public/freight.geojson and src/rail.json. Preserve attribution and licence on redistribution. The Overpass snapshot is dated 2026-12-27 09:31:09 UTC. See README for the importer. Follow-up facility queries returned HTTP 406 and 504. No location was added from them.
- Natural Earth [public domain terms](https://www.naturalearthdata.com/about/terms-of-use/) permit local use. The [50m GeoJSON sources](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson) are land, rivers_lake_centerlines and populated_places_simple. Save them without the ne_50m_ prefix and with .json extension. Run `python scripts/basemap.py INPUT_DIRECTORY` with Shapely available to rebuild src/india.json. English labels prefer name_en then a Latin-script name. These generalized features omit political boundaries and street detail.
- A local vector layer works directly with Leaflet, preserves the existing map interactions and works without subscriptions. Commercial vector styles and hosted OpenMapTiles require provider configuration or separate infrastructure. Standard OSM raster text cannot be relabelled by Leaflet. No public tile archive is downloaded.
