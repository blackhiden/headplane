import { useState } from "react";

import ActionDialog from "~/components/action-dialog";
import Textarea from "~/components/textarea";
import TokenList from "~/components/token-list";
import { MAX_NOTE_LENGTH, isValidGroupName } from "~/utils/annotations";

interface MetadataDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
  idField: "node_id" | "headscale_user_id";
  id: string;
  groups: string[];
  note: string | null;
  existingGroups?: string[];
}

export default function MetadataDialog({
  isOpen,
  onOpenChange,
  title,
  idField,
  id,
  groups,
  note,
  existingGroups,
}: MetadataDialogProps) {
  const [selectedGroups, setSelectedGroups] = useState([...groups]);
  const [draftNote, setDraftNote] = useState(note ?? "");

  const groupsUnchanged =
    selectedGroups.length === groups.length &&
    selectedGroups.every((group) => groups.includes(group));
  const noteUnchanged = draftNote.trim() === (note ?? "");

  return (
    <ActionDialog
      description="Groups and notes are saved in Headplane and stay with this item across reloads. They don't change tailnet access."
      fields={{ [idField]: id }}
      intent="update_metadata"
      isDisabled={groupsUnchanged && noteUnchanged}
      onOpenChange={onOpenChange}
      open={isOpen}
      submitLabel="Save"
      title={title}
    >
      {selectedGroups.map((group) => (
        <input key={group} name="groups" type="hidden" value={group} />
      ))}
      <TokenList
        description="Classify machines and users by purpose, team, or location."
        emptyText="Not in any group"
        label="Groups"
        onChange={setSelectedGroups}
        placeholder="Office"
        suggestions={existingGroups}
        validate={isValidGroupName}
        values={selectedGroups}
      />
      <Textarea
        description={`Saved in Headplane. Up to ${MAX_NOTE_LENGTH} characters.`}
        label="Note"
        maxLength={MAX_NOTE_LENGTH}
        name="note"
        onChange={setDraftNote}
        placeholder="Add a note..."
        rows={4}
        value={draftNote}
      />
    </ActionDialog>
  );
}
