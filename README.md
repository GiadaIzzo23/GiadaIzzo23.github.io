# giadaizzo23.github.io

My personal website and portfolio: **[giadaizzo23.github.io](https://giadaizzo23.github.io)**

Computer Engineering graduate (BSc, University of Padua). The site collects my projects, my CV and my Bachelor's thesis on low-cost ultrasonic obstacle detection for a smart walker.

## How it works

A static site with no build step and no framework: plain HTML, CSS and JavaScript, served by GitHub Pages.

- **Hero:** a half-bust android, pre-rendered in Blender Cycles. Moving the pointer opens a lens that reveals the anatomy and the mechanics underneath, animated on a 2D canvas from pre-rendered frames.
- **Thesis reader:** the thesis PDF is rendered page by page with [PDF.js](https://mozilla.github.io/pdf.js/), loading each page only when it scrolls into view.
- **Responsive:** the layout adapts from desktop to phone.

## Structure

```
index.html        page content and styles
js/android.js     hero: frame loading, lens and labels
js/thesis.js      thesis reader
assets/           rendered frames, CV, thesis, social preview image
vendor/pdfjs/     PDF.js (Apache 2.0)
robots.txt, sitemap.xml
```

## Credits

The 3D anatomy comes from the Human Reference Atlas (HuBMAP) and BodyParts3D, both CC BY 4.0, and the android shell from the MakeHuman base mesh (CC0). Full credits are in the site's footer.

© 2026 Giada Izzo. All rights reserved.
