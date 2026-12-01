# Deploy SUTRA on Render and Vercel

Deploy one Git repository as three services and give Express its own PostgreSQL database. The frontend calls Express over HTTPS. Express calls the optimizer over Render's private network. Only Express needs database credentials.

## 1. Prepare the repository and database

1. Review `git status --short`. Include both npm lockfiles, Prisma migrations, the new frontend components and `frontend/vercel.json` in the commit. Keep local environment files out of Git. Push the reviewed commit to your Git provider.
2. Create a dedicated demo database or isolated Neon branch. Copy its PostgreSQL connection URL with the provider's required TLS settings. Use a direct connection that supports migrations for this small single-instance demo. Keep that URL in the Render API service's secret environment settings.
3. Anyone with access to this API can change inventory, close roads or approve plans. Populate the hosted demo only with disposable synthetic records.

## 2. Deploy the private optimizer on Render

1. Choose **New > Private Service**, connect your repository and select the pushed branch. Choose a region and workspace that you will also use for Express. Review the instance price before creating the service.
2. Set the root directory to `optimizer`, the runtime to **Python 3**, and the environment variable `PYTHON_VERSION` to `3.11.11`.
3. Set the build command to `pip install -r requirements.txt`.
4. Set the start command to `python -m uvicorn app.main:app --host 0.0.0.0 --port 8000`. Deploy and wait for the Uvicorn startup message.
5. Copy the internal hostname from the service dashboard. The URL for Express is `http://<internal-hostname>:8000`. A private service receives traffic from other services on its private network. [Render private services](https://render.com/docs/private-services)

## 3. Deploy Express on Render

1. Choose **New > Web Service**, connect the same repository and branch, and select the optimizer's workspace and region.
2. Set the root directory to `backend` and the runtime to **Node**.
3. Set the following environment variables before the first build.

   | Variable | Value |
   | --- | --- |
   | `NODE_VERSION` | `22.23.0` or another supported Node 22 patch at least 22.12 |
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | The private PostgreSQL connection string from step 1 |
   | `OPTIMIZER_URL` | The optimizer's internal HTTP URL from step 2, including port 8000 |

4. Set the build command to `npm ci --include=dev && npm run db:generate`. The Prisma CLI is a development dependency.
5. For a single API instance, set the start command to `npx --no-install prisma migrate deploy && npm start`. Express starts after migrations succeed and uses Render's assigned `PORT`. If using a plan with a pre-deploy command, put the migration there and use `npm start` as the start command. [Render deploy commands](https://render.com/docs/deploys)
6. Set the health check path to `/api/health`. Deploy, open `https://<api-host>/api/health`, and confirm `status: ok` and `database.status: connected`. Save the public HTTPS address.
7. For a populated demo, run `npm run db:seed:demo` once from the API service shell. If shell access is unavailable, run the command locally in `backend/` with the hosted demo database selected through `DATABASE_URL`. Verify the target database first. Seeding refreshes demo records and belongs outside the deployment commands.

## 4. Deploy React on Vercel

1. Choose **Add New > Project**, import the repository and select the same production branch.
2. Set the root directory to `frontend`, framework preset to **Vite**, Node version to **22.x**, install command to `npm ci --include=dev`, build command to `npm run build`, and output directory to `dist`.
3. Set `VITE_API_BASE_URL` for Production to `https://<api-host>/api`. Replace the placeholder with the actual Render hostname. Preview deployments can use a separate demo API. Vite embeds this public URL at build time, so redeploy the frontend after changing it.
4. Deploy and open the Vercel URL. The included rewrite serves the React entry point when someone opens or refreshes a route such as `/map`. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)

## 5. Verify the hosted demo

1. Open the dashboard, select the seeded scenario and check that inventory and shelter demand load.
2. Open `/map` directly, refresh, and find a route between two connected nodes. Look for the route overlay, distance and travel time. This exercises Vercel, Express, PostgreSQL and the private optimizer. Basemap tiles also require access to OpenStreetMap.
3. Generate a plan on the demo database. Reload the allocation page, confirm the run appears in history, and check that warehouse stock stayed the same.
4. If the dashboard reports a database error, check the API logs, migrations, URL and TLS settings. If only routing or allocation fails, check the optimizer logs and internal hostname, port and region. If the browser receives HTML for an API request, verify the frontend environment value ends in `/api` and rebuild.
