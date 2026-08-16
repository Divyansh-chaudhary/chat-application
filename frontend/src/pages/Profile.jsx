import { useState } from "react";
import { Camera } from "lucide-react";
import { useAuth } from "../store/useAuth";
import { compressImage } from "../lib/image";
import TextField from "../components/ui/TextField";
import Avatar from "../components/ui/Avatar";

const Profile = () => {
  const { authUser, isUpdatingProfile, updateProfile } = useAuth();
  const [selectedImg, setSelectedImg] = useState(null);
  const [editing, setEditing] = useState(false);
  const [about, setAbout] = useState(authUser.about || "");
  const [username, setUsername] = useState(authUser.username || "");
  const [phone, setPhone] = useState(authUser.phone || "");

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;

    const resizedImage = await compressImage(file, {
      maxWidth: 300,
      maxHeight: 300,
      quality: 0.7,
    });
    setSelectedImg(resizedImage);
    await updateProfile({ profilePic: resizedImage });
  };

  const startEdit = () => {
    setAbout(authUser.about || "");
    setUsername(authUser.username || "");
    setPhone(authUser.phone || "");
    setEditing(true);
  };

  const cancelEdit = () => {
    setAbout(authUser.about || "");
    setUsername(authUser.username || "");
    setPhone(authUser.phone || "");
    setEditing(false);
  };

  const saveEdit = async () => {
    await updateProfile({ about, username, phone });
    setEditing(false);
  };

  return (
    <div className="h-full overflow-y-auto bg-base-100">
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-10">
        <div className="relative">
          <Avatar
            src={selectedImg || authUser.profilePic}
            alt={authUser.fullName}
            size="2xl"
            className="border-4 border-base-100 shadow-md"
          />
          <label
            htmlFor="avatar-upload"
            className={`absolute bottom-2 right-2 cursor-pointer rounded-full bg-base-100 p-2 shadow-md ${
              isUpdatingProfile ? "pointer-events-none animate-pulse opacity-50" : ""
            }`}
          >
            <Camera className="h-6 w-6" />
            <span className="sr-only">Upload profile photo</span>
            <input
              type="file"
              id="avatar-upload"
              className="hidden"
              accept="image/*"
              onChange={handleImageUpload}
              disabled={isUpdatingProfile}
            />
          </label>
        </div>

        <div className="mt-4 text-center">
          <h1 className="text-2xl font-semibold">{authUser.fullName}</h1>
          <p className="text-base-content/70">{authUser.email}</p>
        </div>

        <div className="mt-8 w-full space-y-4">
          <TextField
            id="profile-username"
            label="Username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            disabled={!editing}
          />
          <TextField
            id="profile-about"
            type="textarea"
            label="Bio"
            value={about}
            onChange={(event) => setAbout(event.target.value)}
            placeholder="No bio yet"
            disabled={!editing}
            maxLength={250}
          />
          <TextField
            id="profile-phone"
            label="Phone number"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="No phone number"
            disabled={!editing}
          />

          <div className="flex justify-end gap-2 pt-2">
            {editing ? (
              <>
                <button type="button" className="btn btn-ghost" onClick={cancelEdit}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={saveEdit}
                  disabled={isUpdatingProfile}
                >
                  {isUpdatingProfile ? "Saving…" : "Save"}
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-primary" onClick={startEdit}>
                Edit profile
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
