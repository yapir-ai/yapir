import { isOrganizationAdmin } from "@server/lib/auth/access";
import { ConnectionInfoParams } from "@server/lib/connections/connection-info.dto";
import {
  connectionDefinitions,
  connectionFields,
} from "@server/lib/connections/connection.dto";
import type { ConnectionResponseDto } from "@server/lib/connections/connection.dto";
import { useLiveSuspenseQuery } from "@tanstack/react-db";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useAppForm } from "@web/components/form/app-form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@web/components/ui/alert-dialog";
import { Button } from "@web/components/ui/button";
import { DangerZone, DangerZoneItem } from "@web/components/ui/danger-zone";
import { FormSection } from "@web/components/ui/form-section";
import { Page, PageHeader } from "@web/components/ui/page";
import { useSessionUser } from "@web/lib/auth/session";
import { ConnectionHeader } from "@web/lib/connections/connection-header";
import {
  connectionsCollection,
  syncGitlab,
  updateConnection,
} from "@web/lib/connections/connection.collection";
import {
  connectionFormFields,
  connectionLabel,
  settingsDescription,
} from "@web/lib/connections/connection.presentation";
import { connectionInfoQuery } from "@web/lib/connections/connection.queries";
import { loadContent } from "@web/lib/content/content";
import { errorDetail, toastFailure } from "@web/lib/errors";
import { BreadcrumbLabel } from "@web/lib/shell/app-breadcrumbs";
import { useTransition } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";

export const Route = createFileRoute("/connections/$connectionId")({
  params: { parse: (params) => ConnectionInfoParams.parse(params) },
  loader: async ({ context, params }) => {
    const connections = context.dbClient.collection(connectionsCollection);
    await connections.preload();

    const connection = connections.get(params.connectionId);

    if (!connection) {
      throw notFound();
    }

    return await loadContent(`connections/${connection.type}.md`);
  },
  staticData: {
    breadcrumb: <ConnectionBreadcrumb />,
    description:
      "Edit a GitHub, GitLab or Jira Connection: what to create at the service, and the Connection's settings and secrets.",
  },
  component: ConnectionPage,
  notFoundComponent: () => (
    <Page>
      <PageHeader title="Connection not found" />
    </Page>
  ),
});

function ConnectionBreadcrumb(): ReactNode {
  const { connectionId } = Route.useParams();
  const { data } = useLiveSuspenseQuery(connectionInfoQuery(connectionId));

  return (
    <BreadcrumbLabel>
      {data ? connectionLabel(data) : "Connection"}
    </BreadcrumbLabel>
  );
}

function ConnectionPage() {
  const { connectionId } = Route.useParams();

  const { data: connection } = useLiveSuspenseQuery(
    connectionInfoQuery(connectionId)
  );

  const isAdmin = isOrganizationAdmin(useSessionUser());
  const guide = Route.useLoaderData();

  if (!connection) {
    throw notFound({ routeId: Route.id });
  }

  return (
    <Page>
      <ConnectionHeader
        type={connection.type}
        title={connectionLabel(connection)}
        connected
        guide={guide}
      />
      <ConnectionEditor
        key={connection.id}
        connection={connection}
        isAdmin={isAdmin}
      />
    </Page>
  );
}

function ConnectionEditor({
  connection,
  isAdmin,
}: {
  connection: ConnectionResponseDto;
  isAdmin: boolean;
}) {
  const { id, type, ...values } = connection;
  const { dbClient } = Route.useRouteContext();
  const { settings } = connectionDefinitions[type];
  const settingFields = connectionFormFields(type, "settings");
  const secretFields = connectionFormFields(type, "secrets");

  const emptySecrets = Object.fromEntries<unknown>(
    secretFields.map(({ name }) => [name, ""])
  );

  const schema: z.ZodObject = settings.extend(
    Object.fromEntries(
      secretFields.map(({ name, schema: secret }) => [
        name,
        secret.or(z.literal("")),
      ])
    )
  );

  const form = useAppForm({
    validators: { onChange: schema },
    defaultValues: {
      ...Object.fromEntries<unknown>(
        Object.entries(settings.parse(values)).map(([name, value]) => [
          name,
          String(value),
        ])
      ),
      ...emptySecrets,
    },
    onSubmit: async ({ value, formApi }) => {
      const filled = Object.entries(value).filter(([, field]) => field !== "");
      await updateConnection(
        dbClient,
        id,
        connectionFields[type].partial().parse(Object.fromEntries(filled))
      );
      formApi.reset({ ...value, ...emptySecrets });
    },
  });

  return (
    <>
      <form.AppForm>
        <form.Form>
          <fieldset disabled={!isAdmin} className="grid">
            <FormSection title="Settings" description={settingsDescription}>
              {settingFields.map(({ name, props }) => (
                <form.AppField key={name} name={name}>
                  {(field) => <field.TextField {...props} />}
                </form.AppField>
              ))}
            </FormSection>
            <FormSection
              title="Secrets"
              description="Leave a secret empty to keep its value."
            >
              {secretFields.map(({ name, props }) => (
                <form.AppField key={name} name={name}>
                  {(field) => (
                    <field.TextField {...props} placeholder="••••••••" />
                  )}
                </form.AppField>
              ))}
            </FormSection>
          </fieldset>
          {isAdmin && <form.SaveBar>Save connection</form.SaveBar>}
        </form.Form>
      </form.AppForm>
      {isAdmin && type === "gitlab" && (
        <FormSection
          title="Projects"
          description="Sync after a change at GitLab."
        >
          <div>
            <Button
              variant="outline"
              onClick={() => {
                toast.promise(syncGitlab(dbClient), {
                  loading: "Syncing projects…",
                  success: "Projects synced",
                  error: errorDetail,
                });
              }}
            >
              Sync projects
            </Button>
          </div>
        </FormSection>
      )}
      {isAdmin && (
        <DangerZone>
          <DangerZoneItem
            title="Delete connection"
            description="Yapir erases its settings and secrets permanently."
            action={<ConnectionDeleteButton connection={connection} />}
          />
        </DangerZone>
      )}
    </>
  );
}

function ConnectionDeleteButton({
  connection,
}: {
  connection: ConnectionResponseDto;
}) {
  const { dbClient } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const [, startDelete] = useTransition();
  const label = connectionLabel(connection);

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        Delete connection
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete the {label} connection?</AlertDialogTitle>
          <AlertDialogDescription>
            Yapir loses its access to {label}. To connect it again, enter the
            settings and secrets again.
            {connection.type === "jira" &&
              " The projects that link this site lose the link."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              startDelete(async () => {
                void toastFailure(
                  dbClient
                    .collection(connectionsCollection)
                    .delete(connection.id)
                );
                await navigate({ to: "/connections" });
              });
            }}
          >
            Delete connection
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
