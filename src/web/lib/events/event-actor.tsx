import type { EventPresentation } from "@server/lib/events/event-definition";
import { useLiveSuspenseQuery } from "@tanstack/react-db";
import { Link } from "@web/components/ui/link";
import { AgentIcon } from "@web/lib/agents/agent-icon";
import { UserAvatar } from "@web/lib/users/user-avatar";
import { userInfoQuery } from "@web/lib/users/user.queries";
import type { ReactNode } from "react";

type Actor = NonNullable<EventPresentation["actor"]>;

type AvatarSize = "xs" | "2xs";

export function EventActor({ actor }: { actor: Actor }) {
  if (actor.userId) {
    return <UserActor userId={actor.userId} name={actor.name} />;
  }

  return (
    <ActorLabel>
      <ActorAvatar actor={actor} />
      <ActorName actor={actor} />
    </ActorLabel>
  );
}

function ActorName({ actor }: { actor: Actor }) {
  if (actor.agentId) {
    return (
      <Link to="/agents/$agentId" params={{ agentId: actor.agentId }}>
        {actor.name}
      </Link>
    );
  }

  if (actor.url) {
    return (
      <Link to={actor.url} target="_blank" rel="noreferrer">
        {actor.name}
      </Link>
    );
  }

  return actor.name;
}

export function ActorAvatar({
  actor,
  size = "xs",
}: {
  actor: Actor;
  size?: AvatarSize;
}) {
  if (actor.userId) {
    return <UserActorAvatar userId={actor.userId} size={size} />;
  }

  if (actor.agentId) {
    return <AgentIcon agent={{ id: actor.agentId }} size={size} />;
  }

  return (
    <UserAvatar
      seed={actor.name}
      image={actor.avatarUrl}
      className={size === "xs" ? "size-5" : "size-4"}
    />
  );
}

export function UserActor({ userId, name }: { userId: string; name?: string }) {
  const { data: user } = useLiveSuspenseQuery(userInfoQuery(userId));

  return (
    <ActorLabel>
      <UserActorAvatar userId={userId} />
      {user?.name ?? name}
    </ActorLabel>
  );
}

function UserActorAvatar({
  userId,
  size = "xs",
}: {
  userId: string;
  size?: AvatarSize;
}) {
  const { data: user } = useLiveSuspenseQuery(userInfoQuery(userId));

  return (
    <UserAvatar
      seed={user?.email ?? userId}
      image={user?.image}
      className={size === "xs" ? "size-5" : "size-4"}
    />
  );
}

function ActorLabel({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 align-bottom">
      {children}
    </span>
  );
}
