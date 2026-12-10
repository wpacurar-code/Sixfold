export interface MemberEditorSheetProps {
  /** Uid of the member being edited; `undefined` closes the sheet. */
  readonly uid: string | undefined;
  readonly onOpenChange: (open: boolean) => void;
}

/** Contract stub: the full member editor sheet for one team member. */
export function MemberEditorSheet(_props: MemberEditorSheetProps) {
  return null;
}
