// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import type { GroupSetResponse } from "../../../../../types/course";

interface CourseGroupsCardProps {
  groupSets: GroupSetResponse[];
  loadingGroups: boolean;
  currentUserId?: string;
  isInstructor: boolean;
  joiningGroupId: string | null;
  onJoinGroup: (groupId: string) => void;
}

export const CourseGroupsCard: React.FC<CourseGroupsCardProps> = ({
  groupSets,
  loadingGroups,
  currentUserId,
  isInstructor,
  joiningGroupId,
  onJoinGroup,
}) => {
  return (
    <MmCard variant="standard" radius="card" padding="lg">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="font-mm-mid text-lg font-medium text-mm-heading">Danh sách nhóm học tập</h3>
          <p className="font-mm-ui text-xs text-mm-text-helper">
            Các bộ nhóm đã được thiết lập trong lớp học phần này
          </p>
        </div>
      </div>

      {loadingGroups ? (
        <p className="py-6 text-center font-mm-ui text-sm text-mm-text-muted">
          Đang tải danh sách nhóm...
        </p>
      ) : groupSets.length === 0 ? (
        <p className="py-6 text-center font-mm-ui text-sm text-mm-text-secondary">
          Chưa có bộ nhóm nào được tạo trong lớp học này.
        </p>
      ) : (
        <div className="space-y-6">
          {groupSets.map((set) => (
            <div key={set.group_set_name} className="space-y-3">
              <h4 className="font-mm-mid text-base font-medium text-mm-heading">{set.group_set_name}</h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {set.groups.map((grp) => {
                  const isMember = grp.members.some((m) => m.user_id === currentUserId);
                  return (
                    <div
                      key={grp.id ?? grp.name}
                      className="rounded-mm-panel border border-mm-border bg-mm-bg p-4"
                    >
                      <div className="mb-2.5 flex items-center justify-between border-b border-mm-divider pb-2">
                        <span className="font-mm-ui text-sm font-semibold text-mm-heading">{grp.name}</span>
                        <span className="rounded-full bg-mm-divider px-2.5 py-0.5 font-mm-data text-xs text-mm-text-secondary">
                          {grp.members.length} thành viên
                        </span>
                      </div>
                      {grp.members.length === 0 ? (
                        <p className="py-2 font-mm-ui text-xs text-mm-text-muted">Chưa có thành viên</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {grp.members.map((m) => (
                            <li
                              key={m.user_id}
                              className="flex items-center justify-between font-mm-ui text-xs text-mm-text-secondary"
                            >
                              <span className="truncate font-medium text-mm-heading">{m.full_name}</span>
                              <span className="font-mm-mono text-[11px] text-mm-text-muted">
                                {m.user_code || ""}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {!isInstructor && !isMember && grp.id && (
                        <MmButton
                          variant="secondary"
                          size="sm"
                          fullWidth
                          loading={joiningGroupId === grp.id}
                          onClick={() => grp.id && onJoinGroup(grp.id)}
                          className="mt-3"
                        >
                          Tham gia nhóm
                        </MmButton>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </MmCard>
  );
};
