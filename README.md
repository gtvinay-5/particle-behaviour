# Particle Behaviour

A premium, cinematic, mobile-first website that reveals a real photograph through
thousands of tiny glowing colour particles in the photo's own colours.

**Experience:** GOOD MORNING → THIS IS FOR YOU ❤️ → the photograph assembles
itself from particles in exactly 3 seconds, then gently breathes with drifting
ambient dust. A Replay button restarts the reveal. Sound is optional and off by
default (WebAudio ambient pad, started only by tapping the sound control).

## Files

```
index.html          page structure (welcome, text scenes, final controls)
style.css           monochrome cinematic styling, mobile-first
script.js           canvas particle engine + scene sequence
assets/photo.jpg    the source photograph (replaceable)
```

## How it works

- The photo is sampled pixel-by-pixel in the browser. Each particle's target
  position, real colour, brightness and size come from the actual image.
- Brighter areas and strong edges (eyes, eyebrows, nose, lips, hairline) get
  denser sampling, so the face stays recognisable while forming.
- Particles fly in from outside the frame along curved paths with eased timing
  and complete the portrait in exactly 3 seconds — no image fade-in.
- After forming, particles keep a subtle breathing motion and parallax; the
  face itself is never distorted or independently animated.
- Particle count adapts to device/screen so mid-range phones stay smooth.

## Replace the photo

Drop any portrait in as `assets/photo.jpg` (portrait orientation works best)
and refresh — no code changes needed.

## Deploy on GitHub Pages (free)

1. Create a **public** repository (e.g. `particle-behaviour`).
2. Upload `index.html`, `style.css`, `script.js`, `README.md` and the
   `assets/photo.jpg` folder to the repo root.
3. Go to **Settings → Pages**.
4. Under "Build and deployment", choose **Deploy from a branch**,
   branch `main`, folder `/(root)`, and Save.
5. After a minute your site is live at
   `https://<your-username>.github.io/<repo-name>/` — share that link anywhere.

Preview shortcut: append `?stage=formed` to the URL to jump straight to the
finished portrait (handy for a quick screenshot).

## Notes

- Deep black cinematic background; particles carry the photo's true colours.
- Works on Android Chrome, iPhone Safari and desktop. Respects
  `prefers-reduced-motion`.
