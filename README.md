# dm+d Medication Browser

Static browser for dm+d medications, filtered by ingredient and form/route.

## Local use

Serve this directory over HTTP:

```bash
python -m http.server
```

Then open `http://localhost:8000/`.

## GitHub Pages

To publish as a static site with GitHub Pages:

1. Push this directory to a GitHub repository.
2. In GitHub, open `Settings` -> `Pages`.
3. Under `Build and deployment`, choose `Deploy from a branch`.
4. Select the branch and folder containing these files.
5. Save and wait for the site to publish.

The published site must include:

- `index.html`
- `medication.json`
- `ingredient.json`
- `form_route.json`
