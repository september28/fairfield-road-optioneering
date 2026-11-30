# Fairfield Road Site Optioneering

A single-page tool for testing layouts at Market Harborough Squash, Cricket and Padel Club, Fairfield Road. It puts true-to-scale shapes on aerial imagery so you can move, rotate, copy and merge them, and it checks cricket boundary clearances as you go.

It's for optioneering and discussion. It doesn't replace the planning submission drawings.

## What it does

- **Draw to scale:** rectangles, circles and polygons in metres. You can drag, rotate, resize, copy, merge and unmerge them.
- **Preset shapes:**
  - the proposed padel building (31.58 × 26.09 m)
  - a cricket square made of 3.05 m strips with middle stumps
  - 45 yd and 50 yd circles
- **Boundary checks:** each square draws its minimum boundary from the nearer middle stump of every strip (50 yd by default, adjustable), plus a 3 yd safety margin. Anything marked as a hard object is checked against both. A table shows the largest boundary each strip allows.
- **Straight and square boundaries:** you can set a separate square boundary, measured at right angles to the pitch from its centre, alongside the straight boundary along the pitch line. The required boundary is then drawn as a rectangle (the straight distance beyond the stumps, the square distance beyond the outermost strips) or, if you prefer, as an oval that eases between the two. The strip table shows how much straight and square room each strip has.
- **Measure an existing boundary:** trace the current rope as a polygon, then select the square and choose it under **Existing boundary**. For every strip you get the straight and square distances, plus the nearest, average and furthest points of the rope from the nearer middle stump, and how much of the rope is closer than the minimum. You can also draw the measurements for one strip on the map.
- **Architect's plan overlay:** load a PDF site plan at its drawing scale. It's cropped to the red line, and you can align it with two reference points. Click elements on the plan to trace them into editable shapes.
- **Options:** keep several layouts side by side. Save everything as a `.geojson` project file, which also opens in GIS software, and export a PNG of any option.
- **Pros and cons:** write your own pros and cons for each option. **Compare options** shows every option side by side in a table, with each option's pros and cons next to its live check results (conflicts, close calls, and how much boundary each strip allows). **Copy table** puts it into Word, Excel or an email.
- **Share links:** turn one option, or all of them, into a short link. It opens a read-only view on this site with the imagery, boundary rings and checks. The layout is saved under a random code by a small Cloudflare Worker ([share-worker](share-worker/)), so a link never changes after it's sent. If the service can't be reached, the tool falls back to a long link that holds the layout itself. The recipient can choose "Edit a copy" to work from it. Architect's plan overlays are never included in links.

## Using it

Open the published page, or `index.html` locally, in Chrome or Edge. Your work saves automatically in that browser. Use **Save project** to keep a file you can share or reopen anywhere.

PDFs and project files you open are read inside your own browser. Nothing is uploaded, except the layout you choose to share with a short link.

### Short-link service

`share-worker/` is a Cloudflare Worker with Workers KV storage, on the free plan. To redeploy it after changes:

```
cd share-worker
npx wrangler deploy
```

Stored layouts can be viewed or deleted in the Cloudflare dashboard under Storage & Databases → KV → SHARES.

## Accuracy and data

- **Imagery:** Esri World Imagery, with attribution shown on the map. Imagery-based measurements are approximate (about ±1–2 m) and may be several years old. Check anything close to a threshold on site.
- **Address search:** OpenStreetMap Nominatim.
- **Boundary rules:** the boundary thresholds are assumptions pending the Leicestershire & Rutland League's current ground criteria.

No architect's drawings are included in this repository.
