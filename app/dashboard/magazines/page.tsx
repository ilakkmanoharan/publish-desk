"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/auth-context";
import {
  deleteMagazineWithPublications,
  getUserMagazines,
  updateMagazineName,
  updateMagazineVisibility,
} from "@/lib/firestore/collections";
import { MagazineForm } from "./magazine-form";

type MagazineListItem = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  visibility?: "public" | "private";
};

export default function MagazinesPage() {
  const { user } = useAuth();
  const [magazines, setMagazines] = useState<MagazineListItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [visibilityId, setVisibilityId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    getUserMagazines(user.uid).then(setMagazines);
  }, [user?.uid]);

  if (!user) return null;

  function startEditing(magazine: MagazineListItem) {
    setEditingId(magazine.id);
    setEditingName(magazine.name);
    setError(null);
  }

  function cancelEditing() {
    setEditingId(null);
    setEditingName("");
    setError(null);
  }

  async function saveMagazineName(magazine: MagazineListItem) {
    const nextName = editingName.trim();
    if (!nextName) {
      setError("Magazine title cannot be empty.");
      return;
    }
    if (nextName === magazine.name) {
      cancelEditing();
      return;
    }
    setSavingId(magazine.id);
    setError(null);
    try {
      await updateMagazineName(magazine.id, nextName);
      setMagazines((current) =>
        current
          .map((item) =>
            item.id === magazine.id ? { ...item, name: nextName } : item
          )
          .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
      );
      cancelEditing();
    } catch (err) {
      console.error("Failed to update magazine title:", err);
      setError("Failed to update magazine title. Please try again.");
    } finally {
      setSavingId(null);
    }
  }

  async function toggleMagazineVisibility(magazine: MagazineListItem) {
    const nextVisibility = magazine.visibility === "private" ? "public" : "private";
    setVisibilityId(magazine.id);
    setError(null);
    try {
      await updateMagazineVisibility(magazine.id, nextVisibility);
      setMagazines((current) =>
        current.map((item) =>
          item.id === magazine.id ? { ...item, visibility: nextVisibility } : item
        )
      );
    } catch (err) {
      console.error("Failed to update magazine visibility:", err);
      setError("Failed to update magazine visibility. Please try again.");
    } finally {
      setVisibilityId(null);
    }
  }

  async function deleteMagazine(magazine: MagazineListItem) {
    if (!user?.uid) return;
    const confirmed = window.confirm(
      `Delete "${magazine.name}"? This removes the magazine and its article assignments. The original content remains in your content library.`
    );
    if (!confirmed) return;
    setDeletingId(magazine.id);
    setError(null);
    try {
      await deleteMagazineWithPublications(user.uid, magazine.id);
      setMagazines((current) =>
        current.filter((item) => item.id !== magazine.id)
      );
      if (editingId === magazine.id) cancelEditing();
    } catch (err) {
      console.error("Failed to delete magazine:", err);
      setError("Failed to delete magazine. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-foreground tracking-tight mb-2">Magazines</h1>
      <p className="text-muted text-sm mb-6">
        Add magazines — they’re the “containers” for your content on the public site. Content comes from your GitHub repo (Content source); magazines are what you create here and assign that content to. Each magazine gets a URL like /magazines/you/slug.
      </p>
      <MagazineForm userId={user.uid} onAdded={() => getUserMagazines(user.uid).then(setMagazines)} />
      <div className="mt-8">
        <h2 className="text-lg font-semibold text-foreground mb-3">Your magazines</h2>
        {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
        {magazines.length === 0 ? (
          <p className="text-muted text-sm">No magazines yet. Add one above.</p>
        ) : (
          <ul className="space-y-3">
            {magazines.map((m) => {
              const isEditing = editingId === m.id;
              const isSaving = savingId === m.id;
              const isDeleting = deletingId === m.id;
              const isUpdatingVisibility = visibilityId === m.id;
              const isPrivate = m.visibility === "private";

              return (
                <li
                  key={m.id}
                  className="p-4 rounded-xl bg-card border border-border"
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <label className="block text-sm font-medium text-foreground">
                        Magazine title
                      </label>
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl bg-background border border-border text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Escape") cancelEditing();
                          if (e.key === "Enter") void saveMagazineName(m);
                        }}
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void saveMagazineName(m)}
                          disabled={isSaving}
                          className="px-3 py-2 rounded-lg bg-accent text-white text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
                        >
                          {isSaving ? "Saving..." : "Save title"}
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditing}
                          disabled={isSaving}
                          className="px-3 py-2 rounded-lg border border-border text-sm font-medium text-foreground hover:bg-background disabled:opacity-50 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/dashboard/magazines/${m.id}`}
                        className="min-w-0 flex-1 no-underline group"
                      >
                        <span className="font-medium text-foreground group-hover:text-accent transition-colors">
                          {m.name}
                        </span>
                        <span className="text-muted text-sm ml-2">/{m.slug}</span>
                        {isPrivate && (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                            Private
                          </span>
                        )}
                        {m.description && (
                          <p className="text-muted text-sm mt-1">{m.description}</p>
                        )}
                      </Link>
                      <div className="flex shrink-0 flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => startEditing(m)}
                          disabled={isDeleting || isUpdatingVisibility}
                          className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:border-accent/40 hover:text-accent disabled:opacity-50 transition-colors"
                          aria-label={`Edit ${m.name} title`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleMagazineVisibility(m)}
                          disabled={isDeleting || isUpdatingVisibility}
                          className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:border-amber-400 hover:text-amber-700 disabled:opacity-50 transition-colors"
                          aria-label={isPrivate ? `Make ${m.name} public` : `Make ${m.name} private`}
                        >
                          {isUpdatingVisibility
                            ? "Saving..."
                            : isPrivate
                              ? "Make public"
                              : "Private"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteMagazine(m)}
                          disabled={isDeleting || isUpdatingVisibility}
                          className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 transition-colors"
                          aria-label={`Delete ${m.name}`}
                        >
                          {isDeleting ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
