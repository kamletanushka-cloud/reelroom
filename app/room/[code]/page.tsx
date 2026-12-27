import RoomClient from "../../../components/RoomClient";

export const instant = false;

export default async function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <RoomClient rawCode={code} />;
}
