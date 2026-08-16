import { Link, useLocation } from "react-router-dom";
import { LogOut, MessageSquare, Settings, User } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../../store/useAuth";
import Avatar from "../ui/Avatar";
import ConfirmDialog from "../ui/ConfirmDialog";

const navLinkClass = (active) =>
  `flex items-center gap-3 rounded-lg px-3 py-2.5 transition ${
    active ? "bg-primary text-primary-content" : "text-base-content hover:bg-base-300"
  }`;

const NavRail = () => {
  const { isLogout, authUser } = useAuth();
  const { pathname } = useLocation();
  const [confirmLogout, setConfirmLogout] = useState(false);

  if (!authUser) return null;

  return (
    <>
      <aside className="flex h-full w-16 shrink-0 flex-col justify-between border-r border-base-300 bg-base-100 p-2 md:w-56 md:p-4">
        <div>
          <div className="mb-6 flex items-center gap-3 px-1">
            <Avatar
              src={authUser.profilePic}
              alt={authUser.fullName}
              size="md"
            />
            <div className="hidden min-w-0 md:block">
              <h2 className="truncate font-semibold text-base-content">
                {authUser.fullName}
              </h2>
            </div>
          </div>

          <nav className="menu space-y-1 p-0">
            <Link to="/" className={navLinkClass(pathname === "/")} aria-label="Messages">
              <MessageSquare size={20} />
              <span className="hidden md:inline">Messages</span>
            </Link>
          </nav>
        </div>

        <div className="space-y-1">
          <Link
            to="/settings"
            className={navLinkClass(pathname === "/settings")}
            aria-label="Settings"
          >
            <Settings size={20} />
            <span className="hidden md:inline">Settings</span>
          </Link>
          <Link
            to="/profile"
            className={navLinkClass(pathname === "/profile")}
            aria-label="Profile"
          >
            <User size={20} />
            <span className="hidden md:inline">Profile</span>
          </Link>
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-error hover:bg-base-300"
            aria-label="Logout"
          >
            <LogOut size={20} />
            <span className="hidden md:inline">Logout</span>
          </button>
        </div>
      </aside>

      <ConfirmDialog
        open={confirmLogout}
        title="Log out?"
        description="You will need to sign in again to continue chatting."
        confirmLabel="Log out"
        confirmClass="btn-error"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          isLogout();
        }}
      />
    </>
  );
};

export default NavRail;
