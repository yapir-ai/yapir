---
description: How an Organization Admin connects a Jira Cloud site to Yapir, with the service account and webhook to create, and how a project links the site.
---

Each Jira site has its own Connection. To connect another site, do these steps again on that site.

1. In **admin.atlassian.com → Directory → Service accounts**, create a service account with the **User** role on the site. Give it access to the projects.
2. Create its API token with these scopes:
   - `read:jira-work`: read issues and comments.
   - `write:jira-work`: create, comment, assign, edit, and change the status.
   - `read:jira-user`: find its own account.
3. As a Jira admin, create a webhook in **Jira settings → System → WebHooks**. Set the URL to `{{origin}}/api/webhooks/jira` and set a secret.
4. Select **Issue created**, **Issue updated** and **Comment created**.
5. In Yapir, open the **Settings** page of each project that works on this site, and select the site in **Jira site**. A Project Admin can do this step. The agents of a project reach only the issues of its site, and its automations receive only the events of its site. A project without a site gets no Jira event, and its Jira tools fail.
