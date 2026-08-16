import { useChatStore } from "../store/useChatStore";
import Sidebar from "../components/Sidebar";
import NoChatSelected from "../components/NoChatSelected";
import ChatContainer from "../components/ChatContainer";

const Home = () => {
  const { selectedUser } = useChatStore();

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Chat pane: full-screen on mobile when a chat is open */}
      <main
        className={`min-w-0 flex-1 flex-col ${
          selectedUser ? "flex" : "hidden md:flex"
        }`}
      >
        {selectedUser ? <ChatContainer /> : <NoChatSelected />}
      </main>

      {/* People list: full-screen on mobile until a chat is selected */}
      <div
        className={`h-full shrink-0 border-l border-base-300 ${
          selectedUser ? "hidden md:block md:w-80" : "w-full md:w-80"
        }`}
      >
        <Sidebar />
      </div>
    </div>
  );
};

export default Home;
