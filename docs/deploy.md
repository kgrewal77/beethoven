# Deploying to Google Cloud Run

Every push to `main` runs `.github/workflows/deploy.yml`: lint, test, build and
an axe accessibility check, then build a container and deploy it to Cloud Run.
There are no stored secrets anywhere:

- **GitHub → Google Cloud:** GitHub's OIDC token is exchanged for short-lived
  Google credentials (Google workload identity federation).
- **Cloud Run → Claude API:** the service's Google ID token is exchanged for a
  short-lived Claude token (Claude workload identity federation), in
  `server/claudeClient.ts`.

The one-time setup is below. Run the `gcloud` commands in Git Bash or Cloud
Shell. Replace the values in the first block.

## 1. Google Cloud project

```bash
PROJECT_ID=your-project-id          # must be globally unique
REGION=europe-west2                 # or us-central1, etc.
GITHUB_REPO=your-github-user/beethoven # owner/repo

gcloud projects create $PROJECT_ID
gcloud config set project $PROJECT_ID
# Link a billing account (Console → Billing). The free tier covers this site.

gcloud services enable run.googleapis.com artifactregistry.googleapis.com \
  iamcredentials.googleapis.com sts.googleapis.com

gcloud artifacts repositories create site --repository-format=docker --location=$REGION
```

Every deploy pushes a new image, so keep only the latest 10 (Cloud Run only
needs the one it's running; the rest are for rolling back). Artifact Registry
runs cleanup about once a day. Keep rules win over delete rules, so the
newest 10 always survive.

```bash
cat > cleanup-policy.json <<'EOF'
[
  {
    "name": "keep-latest-10",
    "action": { "type": "Keep" },
    "mostRecentVersions": { "keepCount": 10 }
  },
  {
    "name": "delete-the-rest",
    "action": { "type": "Delete" },
    "condition": { "tagState": "ANY", "olderThan": "1d" }
  }
]
EOF

# Preview first: --dry-run logs what would be deleted without deleting.
gcloud artifacts repositories set-cleanup-policies site --location=$REGION \
  --policy=cleanup-policy.json --dry-run
# Then for real:
gcloud artifacts repositories set-cleanup-policies site --location=$REGION \
  --policy=cleanup-policy.json --no-dry-run
rm cleanup-policy.json
```

## 2. Service accounts

Two accounts: one GitHub deploys as, one the site runs as.

```bash
gcloud iam service-accounts create github-deployer
gcloud iam service-accounts create concerts-runtime

DEPLOYER=github-deployer@$PROJECT_ID.iam.gserviceaccount.com
RUNTIME=concerts-runtime@$PROJECT_ID.iam.gserviceaccount.com

gcloud projects add-iam-policy-binding $PROJECT_ID --member=serviceAccount:$DEPLOYER --role=roles/run.admin
gcloud projects add-iam-policy-binding $PROJECT_ID --member=serviceAccount:$DEPLOYER --role=roles/artifactregistry.writer
# Lets the deployer start the service as the runtime account:
gcloud iam service-accounts add-iam-policy-binding $RUNTIME \
  --member=serviceAccount:$DEPLOYER --role=roles/iam.serviceAccountUser
```

The runtime account needs no Google roles. It only identifies the site to Claude.

## 3. Let GitHub Actions sign in to Google Cloud

```bash
gcloud iam workload-identity-pools create github --location=global

gcloud iam workload-identity-pools providers create-oidc github-actions \
  --location=global --workload-identity-pool=github \
  --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping=google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref \
  --attribute-condition="assertion.repository=='$GITHUB_REPO' && assertion.ref=='refs/heads/main'"

PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format='value(projectNumber)')
gcloud iam service-accounts add-iam-policy-binding $DEPLOYER \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/$GITHUB_REPO"

# Value for GCP_WORKLOAD_IDENTITY_PROVIDER in step 5:
echo projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/github-actions
```

Only pushes to `main` of your repo can deploy.

## 4. Let the site call Claude

1. Get the runtime account's numeric ID:
   ```bash
   gcloud iam service-accounts describe $RUNTIME --format='value(uniqueId)'
   ```
2. In the Claude Console, open **Settings → Workload identity**
   (platform.claude.com/settings/workload-identity-federation), click
   **Connect workload** and choose **Google Cloud**.
3. Use these values:
   - Issuer: `https://accounts.google.com`
   - Audience: `https://api.anthropic.com`
   - Claims: `sub` = the numeric ID from step 1, `email` = the `$RUNTIME` address
   - Workspace: the one with the $10 spend limit
4. Note the rule ID (`fdrl_...`), the service account ID (`svac_...`), and your
   organization ID (Console → Settings → Organization).

If a search fails with 401, the Console's authentication history shows why.

## 5. GitHub repository variables

In the repo: **Settings → Secrets and variables → Actions → Variables**. None
of these are secret.

| Variable | Value |
|---|---|
| `GCP_PROJECT_ID` | `$PROJECT_ID` |
| `GCP_REGION` | `$REGION` |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | the `projects/.../providers/github-actions` value from step 3 |
| `GCP_DEPLOYER_SA` | `$DEPLOYER` |
| `GCP_RUNTIME_SA` | `$RUNTIME` |
| `ANTHROPIC_FEDERATION_RULE_ID` | `fdrl_...` |
| `ANTHROPIC_ORGANIZATION_ID` | your org UUID |
| `ANTHROPIC_SERVICE_ACCOUNT_ID` | `svac_...` |

Push to `main`. The site's address appears at the end of the deploy job's log.

## 6. See who's visiting

Add a tag to each link you share, using letters, digits, `-` or `_`:

- `https://beethoven.kabirgrewal.dev/bio?ref=linkedin`
- `https://beethoven.kabirgrewal.dev/bio?ref=acme` for one application

Open your own links with `?ref=me` so you can leave yourself out. In the
Console's **Logs Explorer**, this query lists every visit, page and click:

```
resource.type="cloud_run_revision"
resource.labels.service_name="beethoven"
jsonPayload.message:"[visit]"
-jsonPayload.ref="me"
```

Add `jsonPayload.ref="acme"` for one link, or `jsonPayload.event="click"` for
GitHub and LinkedIn clicks. Lines with the same `jsonPayload.visit` are one
visit.

Logs are kept for 30 days by default. To keep a year (this applies to all the
project's default logs, and storage past 30 days is billed):

```bash
gcloud logging buckets update _Default --location=global --retention-days=365
```

## Notes

- **One instance:** the service runs with `--max-instances 1`, so the
  in-memory search cache and per-visitor rate limit stay accurate. It also caps
  what a traffic spike can cost.
- **Cold starts:** after a quiet spell the first visit takes a few seconds.
- **Run the production server locally:** `npm run build && npm start`, then
  open http://localhost:8080. It uses your `ant auth login` sign-in.
