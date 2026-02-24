"use client";

/**
 * Req 14: Create a group conversation — pick multiple members and give it a name.
 */
import { useState } from "react";
import type { Id } from "../../convex/_generated/dataModel";
import type { Doc } from "../../convex/_generated/dataModel";

type User = Doc<"users">;

interface CreateGroupModalProps {
  users: User[];
  currentUserId: Id<"users">;
  onCreate: (name: string, memberIds: Id<"users">[]) => void;
  onClose: () => void;
}

export function CreateGroupModal({
  users,
  currentUserId,
  onCreate,
  onClose,
}: CreateGroupModalProps) {
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Set<Id<"users">>>(new Set());

  const others = users.filter((u) => u._id !== currentUserId);

  const toggle = (id: Id<"users">) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (selected.size < 1) return;
    onCreate(n, [...selected]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-4 shadow-xl">
        <h3 className="mb-4 text-lg font-semibold">New group</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            placeholder="Group name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
            required
          />
          <p className="text-sm text-gray-600">Add members (at least 1)</p>
          <ul className="max-h-48 overflow-y-auto rounded-lg border border-gray-200 p-2">
            {others.map((u) => (
              <li key={u._id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 hover:bg-gray-50">
                  <input
                    type="checkbox"
                    checked={selected.has(u._id)}
                    onChange={() => toggle(u._id)}
                  />
                  {u.imageUrl ? (
                    <img
                      src={u.imageUrl}
                      alt={u.name}
                      className="h-8 w-8 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-300 text-xs font-medium text-gray-600">
                      {u.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <span className="font-medium text-gray-900">{u.name}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || selected.size < 1}
              className="flex-1 rounded-lg bg-black py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Create group
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
