"use client";

/**
 * Req 2: Search bar that filters users by name as you type.
 * Clicking a user opens or creates a direct conversation with them.
 */
import { useState } from "react";
import type { Id } from "../../convex/_generated/dataModel";
import type { Doc } from "../../convex/_generated/dataModel";

type User = Doc<"users">;

interface UserSearchProps {
  users: User[];
  currentUserId: Id<"users">;
  onSelectUser: (userId: Id<"users">) => void;
  onClose: () => void;
}

export function UserSearch({
  users,
  currentUserId,
  onSelectUser,
  onClose,
}: UserSearchProps) {
  const [query, setQuery] = useState("");

  const filtered = query.trim()
    ? users.filter((u) =>
        u.name.toLowerCase().includes(query.toLowerCase().trim())
      )
    : users;

  return (
    <div className="flex flex-col rounded-lg border border-gray-200 bg-white shadow-lg">
      <div className="flex items-center gap-2 border-b border-gray-100 p-2">
        <input
          type="search"
          placeholder="Search by name..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 rounded-md border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
          autoFocus
        />
        <button
          type="button"
          onClick={onClose}
          className="rounded px-2 py-1 text-sm text-gray-500 hover:bg-gray-100"
        >
          Cancel
        </button>
      </div>
      <ul className="max-h-64 overflow-y-auto p-1">
        {filtered.length === 0 ? (
          /* Req 5: Empty state — no search results */
          <li className="px-3 py-4 text-center text-sm text-gray-500">
            No users found.
          </li>
        ) : (
          filtered
            .filter((u) => u._id !== currentUserId)
            .map((u) => (
              <li key={u._id}>
                <button
                  type="button"
                  onClick={() => onSelectUser(u._id)}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-gray-100"
                >
                  {u.imageUrl ? (
                    <img
                      src={u.imageUrl}
                      alt={u.name}
                      className="h-9 w-9 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-300 text-sm font-medium text-gray-600">
                      {u.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <span className="font-medium text-gray-900">{u.name}</span>
                </button>
              </li>
            ))
        )}
      </ul>
    </div>
  );
}
