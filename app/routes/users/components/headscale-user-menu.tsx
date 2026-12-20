import { Ellipsis } from "lucide-react";
import { useState } from "react";

import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "~/components/menu";

import Delete from "../dialogs/delete-user";
import Edit from "../dialogs/edit-user";
import UserGroups from "../dialogs/user-groups";
import type { UnlinkedHeadscaleUser } from "../overview";

interface HeadscaleUserMenuProps {
  user: UnlinkedHeadscaleUser;
  canEditGroups?: boolean;
  existingGroups?: string[];
  onEditMetadata?: () => void;
  policyGroups?: string[];
  policyHasComments?: boolean;
}

type Modal = "edit" | "groups" | "delete" | null;

export default function HeadscaleUserMenu({
  user,
  canEditGroups,
  existingGroups,
  onEditMetadata,
  policyGroups,
  policyHasComments,
}: HeadscaleUserMenuProps) {
  const [modal, setModal] = useState<Modal>(null);

  return (
    <>
      {modal === "edit" && (
        <Edit
          existingGroups={existingGroups}
          isOpen={modal === "edit"}
          setIsOpen={(isOpen) => {
            if (!isOpen) setModal(null);
          }}
          user={user}
        />
      )}
      {modal === "groups" && canEditGroups && (
        <UserGroups
          availableGroups={policyGroups ?? []}
          policyHasComments={policyHasComments}
          displayName={user.displayName || user.name}
          groups={user.groups}
          isOpen={modal === "groups"}
          setIsOpen={(isOpen) => {
            if (!isOpen) setModal(null);
          }}
          userName={user.name}
        />
      )}
      {modal === "delete" && (
        <Delete
          isOpen={modal === "delete"}
          machines={user.machines}
          setIsOpen={(isOpen) => {
            if (!isOpen) setModal(null);
          }}
          user={user}
        />
      )}

      <Menu>
        <MenuTrigger
          aria-label={`Actions for ${user.displayName || user.name}`}
          className="hover:bg-subtle w-10 rounded-full bg-transparent p-1 py-0.5"
        >
          <Ellipsis className="h-5" />
        </MenuTrigger>
        <MenuContent>
          <MenuItem onClick={() => setModal("edit")}>Edit</MenuItem>
          {onEditMetadata && <MenuItem onClick={onEditMetadata}>Edit groups &amp; note</MenuItem>}
          {canEditGroups && <MenuItem onClick={() => setModal("groups")}>Edit ACL groups</MenuItem>}
          <MenuSeparator />
          <MenuItem variant="danger" onClick={() => setModal("delete")}>
            Delete
          </MenuItem>
        </MenuContent>
      </Menu>
    </>
  );
}
