# Deployment

## Local execution

From the repository root:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000`. On Windows, `py -m http.server 8000` can be used. The application uses ES modules and `fetch()` for assessment JSON, so direct `file://` opening is not supported.

## GitHub Pages

1. Push the project to a GitHub repository. The deployment workflow currently watches the `main` branch.
2. In the repository, open **Settings → Pages**.
3. Choose **GitHub Actions** under **Build and deployment → Source**.
4. Push to `main`, or manually run the **Deploy static site** workflow from the Actions tab.
5. Verify the environment deployment URL reported by GitHub. This repository does not claim that a deployment has already occurred.

The workflow checks out the source, sets up Node.js 22, runs `npm run verify`, configures Pages, uploads the static project and deploys with the official Pages actions. No secret, API key, server or paid service is needed.

## Static path compatibility

The app uses relative paths for CSS, JavaScript and JSON assessment files. This is intentional for project Pages URLs such as `https://OWNER.github.io/REPOSITORY/`. Keep `index.html` at the published artifact root. If moving the app into a subdirectory, update and retest every relative path.

## Re-deployment and rollback

A push to `main` starts a new deployment. Use the GitHub Actions run history to inspect failure details. To roll back, revert the offending commit and push the revert; do not overwrite a deployed release without retaining its source history.
