import { useState } from "react";

import ActionDialog from "~/components/action-dialog";
import Input from "~/components/input";
import TokenList from "~/components/token-list";
import type { User } from "~/types";
import { isValidGroupName, type ResourceAnnotation } from "~/utils/annotations";
import { fieldValidator } from "~/utils/form";
import { USERNAME_RULE } from "~/utils/user";

import { username } from "../schemas";

interface EditUserProps {
  user: User & { annotation?: ResourceAnnotation };
  existingGroups?: string[];
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
}

const validateUsername = fieldValidator(username);

export default function EditUser({ user, existingGroups, isOpen, setIsOpen }: EditUserProps) {
  const [groups, setGroups] = useState([...(user.annotation?.groups ?? [])]);
  const isOidc = user.provider === "oidc";

  return (
    <ActionDialog
      description="Display name, email, and groups are saved in Headplane. Renaming a user doesn't update ACL policies that refer to the old username."
      fields={{ headscale_user_id: user.id }}
      intent="edit"
      onOpenChange={setIsOpen}
      open={isOpen}
      submitLabel="Save"
      title={`Edit ${user.name || user.displayName}`}
    >
      {groups.map((group) => (
        <input key={group} name="groups" type="hidden" value={group} />
      ))}
      <Input
        defaultValue={user.name}
        description={isOidc ? "Users managed by OIDC can't be renamed." : USERNAME_RULE}
        disabled={isOidc}
        label="Username"
        name="name"
        required
        validate={validateUsername}
      />
      {isOidc && <input name="name" type="hidden" value={user.name} />}
      <Input
        defaultValue={user.displayName ?? ""}
        label="Display name"
        name="display_name"
        placeholder="John Doe"
      />
      <Input
        defaultValue={user.email ?? ""}
        label="Email"
        name="email"
        placeholder="name@example.com"
        type="email"
      />
      <TokenList
        description="Classify machines and users by purpose, team, or location."
        emptyText="Not in any group"
        label="Groups"
        onChange={setGroups}
        placeholder="Office"
        suggestions={existingGroups}
        validate={isValidGroupName}
        values={groups}
      />
    </ActionDialog>
  );
}
