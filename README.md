# FPL web

## Docker deployment

The production image serves the React app on port 8080. Publish this port on the host. Connect the web and API containers to the same Compose network with the backend named `api` on port 8000. Include the host IP or hostname in the backend's DJANGO_ALLOWED_HOSTS.

Nginx proxies /api/, /admin/ and /fpl/static/ to Django. The browser uses /api/v1 on the same origin. The web health check at /health/live/ checks Nginx independently of API readiness. Local development can still override VITE_API_BASE_URL in .env.

Use **Settings → Staff sign in** for protected updates. Use HTTPS for network logins. The web client sends Django's CSRF header automatically for same-origin requests.

## Releases

Configure DOCKER_HUB_USERNAME and DOCKER_HUB_ACCESS_TOKEN in this repository's GitHub Actions secrets with push access to the private repository `jprendiville/python-repos`. A stable Git tag such as `1.0.0` or `v1.0.0` on a commit reachable from main publishes the tested image as `web-1.0.0` and `web-latest`. API releases use separate tags.

After publication, sign in to Docker Hub on each desktop and run `docker pull jprendiville/python-repos:web-1.0.0` or pull the pinned version through fpl-deploy.

# Go into the repo:
cd fpl-web
# Run the Vite React+TS setup:
npm create vite@latest . -- --template react-ts
# Install dependencies:
npm install
# Test run:
npm run dev

# Install Axios dependencies
npm i @tanstack/react-query axios

# Install recharts and framer for the barchart race
npm i d3




