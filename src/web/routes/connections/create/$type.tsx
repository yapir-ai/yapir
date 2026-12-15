import { isOrganizationAdmin } from "@server/lib/auth/access";
import {
  connectionDefinitions,
  connectionFields,
  ConnectionResponse,
  ConnectionTypeSchema,
} from "@server/lib/connections/connection.dto";
import { createFileRoute } from "@tanstack/react-router";
import { useAppForm } from "@web/components/form/app-form";
import { FormFooter, FormSection } from "@web/components/ui/form-section";
import { Page } from "@web/components/ui/page";
import { useSessionUser } from "@web/lib/auth/session";
import { ConnectionHeader } from "@web/lib/connections/connection-header";
import { connectionsCollection } from "@web/lib/connections/connection.collection";
import {
  connectionFormFields,
  connectionLabels,
  settingsDescription,
} from "@web/lib/connections/connection.presentation";
import { loadContent } from "@web/lib/content/content";
import { BreadcrumbLabel } from "@web/lib/shell/app-breadcrumbs";
import type { ReactNode } from "react";
import { v7 as uuidv7 } from "uuid";
import { z } from "zod";

export const Route = createFileRoute("/connections/create/$type")({
  params: {
    parse: (params) => z.object({ type: ConnectionTypeSchema }).parse(params),
  },
  loader: async ({ params }) =>
    await loadContent(`connections/${params.type}.md`),
  staticData: {
    breadcrumb: <ConnectionCreateBreadcrumb />,
    description:
      "Connect GitHub, GitLab or Jira: what to create at the service, and the Connection's settings and secrets.",
  },
  component: ConnectionCreatePage,
});

function ConnectionCreateBreadcrumb(): ReactNode {
  const { type } = Route.useParams();

  return (
    <BreadcrumbLabel>{`Connect ${connectionLabels[type]}`}</BreadcrumbLabel>
  );
}

function ConnectionCreatePage() {
  const { type } = Route.useParams();
  const guide = Route.useLoaderData();
  const isAdmin = isOrganizationAdmin(useSessionUser());

  return (
    <Page>
      <ConnectionHeader
        type={type}
        title={connectionLabels[type]}
        connected={false}
        guide={guide}
      />
      {isAdmin && <ConnectionCreateForm key={type} />}
    </Page>
  );
}

function ConnectionCreateForm() {
  const { type } = Route.useParams();
  const { dbClient } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const { secrets } = connectionDefinitions[type];

  const settingFields = connectionFormFields(type, "settings");
  const secretFields = connectionFormFields(type, "secrets");
  const fields = [...settingFields, ...secretFields];

  // Values stay unknown until validated: numeric settings are coerced from their text.
  const schema: z.ZodObject = connectionFields[type];

  const form = useAppForm({
    validators: { onChange: schema },
    defaultValues: Object.fromEntries<unknown>(
      fields.map(({ name }) => [name, ""])
    ),
    onSubmit: async ({ value }) => {
      const id = uuidv7();
      await dbClient
        .collection(connectionsCollection)
        .insert(ConnectionResponse.parse({ id, type, ...value }), {
          metadata: secrets.parse(value),
        })
        .when("settled");
      await navigate({
        to: "/connections/$connectionId",
        params: { connectionId: id },
      });
    },
  });

  return (
    <form.AppForm>
      <form.Form>
        <FormSection title="Settings" description={settingsDescription}>
          {settingFields.map(({ name, props }) => (
            <form.AppField key={name} name={name}>
              {(field) => <field.TextField {...props} />}
            </form.AppField>
          ))}
        </FormSection>
        <FormSection
          title="Secrets"
          description="Yapir does not show them again."
        >
          {secretFields.map(({ name, props }) => (
            <form.AppField key={name} name={name}>
              {(field) => <field.TextField {...props} />}
            </form.AppField>
          ))}
        </FormSection>
        <FormFooter>
          <form.FormError />
          <div>
            <form.SubmitButton>
              Connect {connectionLabels[type]}
            </form.SubmitButton>
          </div>
        </FormFooter>
      </form.Form>
    </form.AppForm>
  );
}
