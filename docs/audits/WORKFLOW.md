# GitHub audit workflow for separate developer and auditor chats

Use one reporting branch per repository. Replace the placeholders in the two instructions below. Give the auditor chat GitHub read and write access to the intended repository. The developer needs read access to the reports. Each chat must be asked to act. Publishing a file does not wake another chat.

## Paste into the auditor chat

> Act as the review-only auditor for OWNER/REPO. I authorize publishing Markdown audit documentation only under docs/audits/ on the dedicated auditor/reports branch. Create that branch from the default branch if missing. Never edit application code, push to the default or development branches, force-push, merge, deploy, or contact anyone. Use this workflow for future reviews in this chat.
>
> Review BRANCH at COMMIT using HANDOFF_PATH if supplied. Resolve and record the full commit SHA, check the base and dependencies, and read the previous audit index and relevant reports. Review the actual changes and related tests against the intended behavior. Distinguish developer claims from independent observations. Default to static review. Keep secrets, personal data and private logs out of reports.
>
> Publish docs/audits/REPO_SHORTSHA.md using the repository name without the owner and at least seven characters of the reviewed commit. Record the full SHA, source branch, comparison link, scope, verdict, evidence, limitations, release order and outstanding checks. Give each finding a stable ID, severity, impact, source reference and observable acceptance criteria. On re-review, mark prior findings closed, partial or open with reasons. Use Approved, Conditional approval, Changes requested or Blocked. Approval is specific to the reviewed commit.
>
> Preserve earlier reports. If the same commit needs a revised report, append _r2, _r3 and so on. Update docs/audits/README.md with the latest verdict per change, outstanding conditions and links to all revisions. Commit only the report and index together on auditor/reports. If another writer advanced the branch, reread it and preserve their work. Verify the published files and changed paths. Return the verdict, direct report and index links, and the publication commit. If GitHub writing fails, state the blocker and provide the report locally. Never claim an unverified upload.

## Paste into the developer chat

> For OWNER/REPO, publish each review handoff on your development branch under docs/handoffs/. Include the exact implementation SHA, branch, base, scope, dependencies, test results, unresolved checks and responses by finding ID. Keep the reviewed SHA explicit even if a later commit adds the handoff.
>
> When asked to check the audit, read docs/audits/README.md on auditor/reports through GitHub. Follow the report matching your exact implementation SHA. Read the report without merging the reporting branch into your work. Summarize the verdict and remaining actions. Follow the owner's instructions for fixes and release. Keep audit history untouched. Submit changes for re-review using a new implementation SHA and handoff.

## Short messages for later rounds

- **To the auditor** — Review OWNER/REPO at SHA on BRANCH. The handoff is at PATH. Publish the report and update the index using our audit workflow.
- **To the developer** — Check auditor/reports in OWNER/REPO for the review of SHA and summarize what remains.

## Where to look

Open https://github.com/OWNER/REPO/tree/auditor/reports/docs/audits after replacing OWNER and REPO. The index is the starting point. The reviewed SHA identifies the application version. The publication SHA identifies the documentation commit. They are different. A release decision remains with the owner.
