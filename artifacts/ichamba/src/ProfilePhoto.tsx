import { useRef, type ChangeEvent } from "react";
import { Camera, ImagePlus, UserRound } from "lucide-react";
import {
  confirmPortrait,
  requestPortraitUpload,
} from "@workspace/api-client-react";
import "./profile-photo.css";

interface Props {
  url: string;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onPhoto: (url: string) => void;
  onError: (message: string) => void;
}

export default function ProfilePhoto({
  url,
  busy,
  setBusy,
  onPhoto,
  onError,
}: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    const contentType = file.type.toLowerCase();
    if (
      contentType !== "image/jpeg" &&
      contentType !== "image/png" &&
      contentType !== "image/webp"
    )
      return onError("Choose a JPG, PNG or WEBP photo.");
    if (!file.size || file.size > 5 * 1024 * 1024)
      return onError("Choose a non-empty photo up to 5 MB.");
    setBusy(true);
    onError("");
    try {
      const { uploadUrl, id } = await requestPortraitUpload({
        size: file.size,
        contentType,
      });
      const response = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": contentType },
        signal: AbortSignal.timeout(90000),
      });
      if (!response.ok) throw new Error("Upload failed");
      const { portraitUrl } = await confirmPortrait({ id });
      const preview = new Image();
      preview.src = portraitUrl;
      await preview.decode();
      onPhoto(portraitUrl);
    } catch (error) {
      const details = error as { status?: number; data?: { error?: string } };
      onError(
        details.status === 401
          ? "Your sign-in expired. Sign in again to upload a photo."
          : details.data?.error ||
              "Photo upload failed. Check your connection and choose the photo again.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="photo-picker" aria-busy={busy}>
      {url ? (
        <img
          className="profile-preview"
          src={url}
          alt="Profile photo preview"
        />
      ) : (
        <span className="profile-preview">
          <UserRound size={50} />
        </span>
      )}
      <input
        hidden
        type="file"
        ref={picker}
        accept="image/jpeg,image/png,image/webp"
        aria-label="Profile photo"
        data-testid="profile-photo-file"
        onChange={choose}
      />
      <input
        hidden
        type="file"
        ref={camera}
        accept="image/jpeg,image/png,image/webp"
        capture="user"
        aria-label="Camera"
        onChange={choose}
      />
      <div className="photo-options">
        <button
          type="button"
          className="booking-button"
          disabled={busy}
          onClick={() => picker.current?.click()}
        >
          <ImagePlus size={17} />
          {url ? "Replace photo" : "Choose photo"}
        </button>
        <button
          type="button"
          className="booking-button camera-button"
          disabled={busy}
          onClick={() => camera.current?.click()}
        >
          <Camera size={17} />
          Take photo
        </button>
      </div>
      <span role="status">
        {busy
          ? "Uploading and checking photo…"
          : url
            ? "Photo ready"
            : "JPG, PNG or WEBP · Up to 5 MB"}
      </span>
    </div>
  );
}
