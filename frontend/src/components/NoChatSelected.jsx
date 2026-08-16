import { MessageSquare } from "lucide-react";
import EmptyState from "./ui/EmptyState";

const NoChatSelected = () => (
  <EmptyState
    icon={MessageSquare}
    title="Welcome"
    description="Pick someone from Find people on the right (or below on mobile) to start chatting."
    className="h-full bg-base-100"
  />
);

export default NoChatSelected;
