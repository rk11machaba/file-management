"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { createUploadAction } from "../app/actions/uploads";

type GpsState = {
  status: "idle" | "requesting" | "captured" | "denied" | "unavailable";
  message: string;
  lat: string;
  lng: string;
  accuracy: string;
};

function UploadSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
    >
      {pending ? "Uploading..." : "Upload Document"}
    </button>
  );
}

export default function UploadForm() {
  const [state, formAction] = useActionState(createUploadAction, {
    error: null,
    success: null,
  });
  const [gps, setGps] = useState<GpsState>({
    status: "idle",
    message: "Not captured yet.",
    lat: "",
    lng: "",
    accuracy: "",
  });

  const captureLocation = () => {
    if (!("geolocation" in navigator)) {
      setGps({
        status: "unavailable",
        message: "Geolocation is not supported in this browser.",
        lat: "",
        lng: "",
        accuracy: "",
      });
      return;
    }

    setGps((current) => ({ ...current, status: "requesting", message: "Requesting GPS permission..." }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGps({
          status: "captured",
          message: "GPS captured successfully.",
          lat: String(position.coords.latitude),
          lng: String(position.coords.longitude),
          accuracy: String(position.coords.accuracy),
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setGps({
            status: "denied",
            message: "GPS permission denied. Upload will use IP fallback.",
            lat: "",
            lng: "",
            accuracy: "",
          });
          return;
        }

        setGps({
          status: "unavailable",
          message: "GPS unavailable right now. Upload will use IP fallback.",
          lat: "",
          lng: "",
          accuracy: "",
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      },
    );
  };

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGps({
          status: "captured",
          message: "GPS captured successfully.",
          lat: String(position.coords.latitude),
          lng: String(position.coords.longitude),
          accuracy: String(position.coords.accuracy),
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setGps({
            status: "denied",
            message: "GPS permission denied. Upload will use IP fallback.",
            lat: "",
            lng: "",
            accuracy: "",
          });
          return;
        }

        setGps({
          status: "unavailable",
          message: "GPS unavailable right now. Upload will use IP fallback.",
          lat: "",
          lng: "",
          accuracy: "",
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      },
    );
  }, []);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-slate-900">Upload Work Document</h2>

      <form action={formAction} className="space-y-3">
        <div>
          <label htmlFor="title" className="mb-1 block text-sm font-medium text-slate-700">
            Title
          </label>
          <input
            id="title"
            name="title"
            required
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            placeholder="Quarterly Finance Report"
          />
        </div>

        <div>
          <label htmlFor="description" className="mb-1 block text-sm font-medium text-slate-700">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            placeholder="Optional notes"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="category" className="mb-1 block text-sm font-medium text-slate-700">
              Category
            </label>
            <input
              id="category"
              name="category"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="Finance"
            />
          </div>

          <div>
            <label htmlFor="tags" className="mb-1 block text-sm font-medium text-slate-700">
              Tags
            </label>
            <input
              id="tags"
              name="tags"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="q1,internal,confidential"
            />
          </div>
        </div>

        <div>
          <label htmlFor="file" className="mb-1 block text-sm font-medium text-slate-700">
            File
          </label>
          <input
            id="file"
            name="file"
            type="file"
            required
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <p className="font-medium">Location status: {gps.status}</p>
          <p>{gps.message}</p>
          {gps.status === "captured" && (
            <p>
              Accuracy: {Number(gps.accuracy).toFixed(1)} meters
            </p>
          )}
          <button
            type="button"
            onClick={captureLocation}
            className="mt-2 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
          >
            Retry GPS Capture
          </button>
        </div>

        <input type="hidden" name="lat" value={gps.lat} />
        <input type="hidden" name="lng" value={gps.lng} />
        <input type="hidden" name="accuracy_meters" value={gps.accuracy} />

        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.success && <p className="text-sm text-emerald-700">{state.success}</p>}

        <UploadSubmitButton />
      </form>
    </div>
  );
}
