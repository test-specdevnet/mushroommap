# Mushroom Map
Static Niagara parcel explorer for mushroom leads. Open public/index.html or serve public/ on localhost. No build, secrets or database. Requires a current browser with DecompressionStream. Street and imagery tiles require internet access. Notes and leads stay in localStorage per browser origin. Export CSV before changing domains or clearing site data.

## Cloudflare
Workers Static Assets: deploy the repository root with npx wrangler deploy. For Pages, use no build command with public as the output directory or upload a ZIP of the contents of public/ with index.html at its root. Do not upload the project ZIP as a Pages document root.

## Snapshot
December 2026. Ontario LIO wetland mapping, NPCA Parcels Cityview historical 2020 records, NPCA ELC 2020 and roads, ESA WorldCover 2021, JRC surface water, terrain tiles and Ontario soil survey. See the Data & method dialog. No personal owner names are stored here. Owner class is inferred and source links point to the historical parcel service, not legal title. Not a permit or yield estimate.

records.js, towns.js and geo0–6.js are gzip compressed base64 JSON assigned to browser globals. Record order matches flattened geometry chunks. Rings are delta encoded latitude and longitude in 1e-5 degrees relative to 43,-79. Each geometry entry contains parcel, intersecting wetlands and largest screened woodland patch. Record columns are internal ID, municipality, ownership (0 unknown, 1 private, 2 public), dominant wetland, rounded wet acres, patch acres, score, tree %, deciduous %, cropland %, road distance, drainage, elevation, slope %, seasonal water %, provincial flag, reference longitude, latitude, parcel acres, source ID, optional patch metrics and wetland acres. Measurements use UTM 17N prior to display simplification. Verify data licences and attribution before redistribution. Leaflet licence is in public/.
