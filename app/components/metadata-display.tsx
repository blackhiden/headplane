import Chip from "~/components/chip";

export function GroupChips({ groups }: { groups: string[] }) {
  if (groups.length === 0) {
    return <span className="text-faint">—</span>;
  }

  return (
    <span className="flex max-w-56 flex-wrap gap-1">
      {groups.map((group) => (
        <Chip key={group} text={group} />
      ))}
    </span>
  );
}

export function NotePreview({ note, isEditable }: { note: string | null; isEditable?: boolean }) {
  if (!note) {
    return (
      <span className={isEditable ? "text-faint text-sm" : "text-faint"}>
        {isEditable ? "Add note" : "—"}
      </span>
    );
  }

  return (
    <span
      className="text-muted line-clamp-2 block max-w-56 text-left text-sm whitespace-pre-line"
      title={note}
    >
      {note}
    </span>
  );
}
