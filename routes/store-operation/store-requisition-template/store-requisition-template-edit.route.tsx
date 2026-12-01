import { useParams } from "react-router";
import { SrtEditContent } from "./srt-edit-content";

export function Component() {
  const { id } = useParams<{ id: string }>();
  if (!id) return null;
  return <SrtEditContent id={id} />;
}
