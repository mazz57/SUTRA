# Deploy the SUTRA demo for free

Use one Render **Free Web Service** for Express and the optimizer, Neon Free for PostgreSQL, and Vercel Hobby for the frontend. The root Dockerfile runs one Node process and one Uvicorn worker. Express listens on Render's assigned port. The optimizer listens on loopback port 8000 inside the same container. The frontend and database consume no RAM on the Render instance.

## 1. Prepare a dedicated demo database

1. Create a Neon Free PostgreSQL project or a dedicated demo branch. Copy its direct connection string, including the TLS settings, from the connection dialog. Anyone with the public API address can edit this demo, so use synthetic data. [Neon plans](https://neon.com/pricing)
2. On your computer, open a terminal in `backend/`. Set `DATABASE_URL` in that terminal to the new demo connection string. Verify the target database and branch before continuing. Keep the URL out of Git.
3. Run the commands below. Migrations and seeding run from your computer, which keeps Prisma CLI memory outside the 512 MB runtime. For later schema changes, apply the committed migrations to the target database before deploying the matching code.

   ```sh
   npm ci
   npm run db:generate
   npx prisma migrate deploy
   npm run db:seed:demo
   ```

## 2. Deploy the combined backend on Render

1. Push the repository including the root `Dockerfile`, `.dockerignore` and `deploy/start.sh` to GitHub.
2. In Render select **New > Web Service** and connect the repository. Select the branch containing these files.
3. Choose **Docker** as the runtime and **Free** as the instance type. Leave **Root Directory** empty. Use `./Dockerfile` as the Dockerfile path, the repository root as the build context, and the image's default start command.
4. Add the secret environment variable `DATABASE_URL` using the same Neon connection string. Express already defaults to `http://127.0.0.1:8000` for the optimizer. Render supplies `PORT`.
5. Set the health check path to `/api/health`, then deploy. Visit `https://<your-service>.onrender.com/api/health`. Confirm the response reports `status: ok` and a connected database. [Render Docker deployment](https://render.com/docs/docker) and [free limits](https://render.com/docs/free)

## 3. Deploy the frontend on Vercel

1. On the **Hobby** plan, import the same repository. Select `frontend` as the root directory, **Vite** as the framework and Node **22.x**.
2. Use `npm ci --include=dev` to install, `npm run build` to build and `dist` as the output directory.
3. Set the Production environment variable `VITE_API_BASE_URL` to `https://<your-service>.onrender.com/api` and deploy. Vite embeds the URL at build time, so redeploy after changing it.
4. Open the project's production domain and reload `/map` directly to verify deep links. Use this production domain on your resume. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)

## 4. Verify memory and functionality

Select the seeded coastal flood scenario. Find a route, compare all three allocation algorithms, then generate and reopen a CP-SAT plan. Check the Render service's memory metrics and logs for restarts or out-of-memory exits during the run. Repeat with the largest scenario and number of concurrent visitors you intend to support.

The combined Linux container was tested locally with a hard 512,000,000-byte RAM limit and swap disabled. Express connected to PostgreSQL, returned a shortest route and completed three sequential comparisons on the seeded demo. CP-SAT returned an optimal result in each comparison. The cgroup recorded a peak of 133,791,744 bytes (134 MB) and zero out-of-memory events. This supports one active demo workload. Larger scenarios and concurrent solves need separate measurements.
