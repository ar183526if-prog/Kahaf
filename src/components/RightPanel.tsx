import { MemberProfile } from '../types/community';
import { InitialAvatar } from './InitialAvatar';

interface RightPanelProps {
  totalPosts: number;
  totalLikes: number;
  members: MemberProfile[];
  selectedAuthorId: string | null;
  onSelectAuthor: (authorId: string | null) => void;
}

export function RightPanel({
  totalPosts,
  totalLikes,
  members,
  selectedAuthorId,
  onSelectAuthor,
}: RightPanelProps) {
  return (
    <div className="space-y-6">
      {/* Live Community Summary */}
      <section className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-sm font-semibold text-[#F2EFE9]">
            Community Pulse
          </h2>
          <p className="text-xs text-[#9A9891] leading-relaxed">
            Real-time activity shared across all signed-in Kahaf members.
          </p>
        </div>

        <div className="grid grid-cols-3 pt-3 border-t border-white/[0.06] gap-3">
          <div>
            <p className="font-mono text-lg font-medium tabular-nums text-[#F2EFE9]">
              {totalPosts}
            </p>
            <p className="text-xs text-[#706E68]">Posts</p>
          </div>
          <div>
            <p className="font-mono text-lg font-medium tabular-nums text-[#F2EFE9]">
              {members.length}
            </p>
            <p className="text-xs text-[#706E68]">Members</p>
          </div>
          <div>
            <p className="font-mono text-lg font-medium tabular-nums text-[#D99B4E]">
              {totalLikes}
            </p>
            <p className="text-xs text-[#706E68]">Likes</p>
          </div>
        </div>
      </section>

      {/* Members Directory (Contacts) */}
      <section
        id="kahaf-members-panel"
        className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-[#F2EFE9]">
            Members
          </h2>
          {selectedAuthorId && (
            <button
              type="button"
              onClick={() => onSelectAuthor(null)}
              className="text-xs text-[#D99B4E] hover:underline cursor-pointer"
            >
              Show all
            </button>
          )}
        </div>

        {members.length === 0 ? (
          <p className="text-xs text-[#706E68]">Loading member directory...</p>
        ) : (
          <div className="space-y-1 max-h-[380px] overflow-y-auto pr-1">
            {members.map((member) => {
              const isSelected = selectedAuthorId === member.uid;
              return (
                <button
                  key={member.uid}
                  type="button"
                  onClick={() =>
                    onSelectAuthor(isSelected ? null : member.uid)
                  }
                  className={`w-full flex items-start gap-3 p-2 -mx-2 rounded-lg text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#191C22]'
                      : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <InitialAvatar
                    name={member.displayName}
                    seed={member.uid}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium truncate ${
                        isSelected ? 'text-[#F0C285]' : 'text-[#F2EFE9]'
                      }`}
                    >
                      {member.displayName}
                    </p>
                    <p className="text-xs text-[#706E68] truncate">
                      {member.bio || 'Kahaf member'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
