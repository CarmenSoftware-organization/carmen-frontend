import { useState } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { useTranslations } from "use-intl";
import { Crown, Search, UserRoundCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { PersonAvatar } from "@/components/share/person-avatar";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import type { User } from "@/types/workflows";
import { cn } from "@/lib/utils";
import { WfLastAssigneeDialog } from "./wf-last-assignee-dialog";
import type { WorkflowCreateModel } from "./wf-form-schema";

/** ชนิดของ assigned_users ตามสคีมาฟอร์ม — หลวมกว่า `User` ตรงที่ department เป็น optional */
type StageAssignee = NonNullable<
  WorkflowCreateModel["data"]["stages"][number]["assigned_users"]
>[number];

interface WfStageUsersProps {
  readonly form: UseFormReturn<WorkflowCreateModel>;
  readonly index: number;
  readonly users: User[];
  readonly isMiddle: boolean;
  readonly isDisabled: boolean;
  readonly isHod: boolean;
  readonly assignedUserIds: Set<string>;
  /** โหมดดู — เหลือแค่คนที่ถูก assign (หรือบรรทัดเส้นทาง HOD) ไม่มีตัวเลือกผู้ใช้ที่ถูกปิดทั้งชุด */
  readonly readOnly?: boolean;
}

// setValue ไม่ติดธง dirty ให้เอง — ไม่ใส่ = ติ๊กเพิ่ม/เอาคนออกอย่างเดียวแล้วออกจากหน้า ฟอร์มไม่รู้ว่าแก้
// คำเตือน "ยังไม่ได้บันทึก" จึงไม่ขึ้นและการแก้หายเงียบ ๆ (เจอจริงบนหน้าแก้ workflow)
const DIRTY = { shouldDirty: true } as const;

const matchesQuery = (u: User, q: string) =>
  u.firstname.toLowerCase().includes(q) ||
  u.lastname.toLowerCase().includes(q) ||
  u.email.toLowerCase().includes(q) ||
  (u.middlename?.toLowerCase().includes(q) ?? false);

export function WfStageUsers({
  form,
  index,
  users,
  isMiddle,
  isDisabled,
  isHod,
  assignedUserIds,
  readOnly = false,
}: WfStageUsersProps) {
  if (readOnly) {
    return (
      <WfStageUsersView form={form} index={index} users={users} isHod={isHod} />
    );
  }
  return (
    <WfStageUsersEditor
      form={form}
      index={index}
      users={users}
      isMiddle={isMiddle}
      isDisabled={isDisabled}
      isHod={isHod}
      assignedUserIds={assignedUserIds}
    />
  );
}

function WfStageUsersView({
  form,
  index,
  users,
  isHod,
}: Pick<WfStageUsersProps, "form" | "index" | "users" | "isHod">) {
  const t = useTranslations("systemAdmin.workflow");
  const assigned = useWatch({
    control: form.control,
    name: `data.stages.${index}.assigned_users`,
  });

  if (isHod) {
    return (
      <div className="flex items-start gap-3">
        <Crown
          className="text-warning-ink mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        <div className="space-y-0.5">
          <p className="text-foreground text-xs font-medium">{t("hodRoute")}</p>
          <p className="text-muted-foreground text-xs">{t("hodRouteHint")}</p>
        </div>
      </div>
    );
  }

  // ค่าใน stage อาจเป็นข้อมูลเก่าที่เก็บไว้ไม่ครบ — เติมชื่อ/อีเมลจากรายชื่อผู้ใช้ปัจจุบันถ้ามี
  const byId = new Map(users.map((u) => [u.user_id, u]));
  const people = (assigned ?? [])
    .map((u) => ({ ...u, ...byId.get(u.user_id) }))
    .sort((a, b) =>
      `${a.firstname} ${a.lastname}`.localeCompare(
        `${b.firstname} ${b.lastname}`,
      ),
    );

  if (people.length === 0) {
    return <p className="text-destructive text-xs">{t("noAssignedUsers")}</p>;
  }

  return (
    <ul className="divide-y rounded-lg border">
      {people.map((user) => (
        <li key={user.user_id} className="flex items-center gap-3 px-3 py-2">
          <PersonAvatar
            firstname={user.firstname}
            lastname={user.lastname}
            avatarUrl={user.avatar_url}
            className="size-7 shrink-0"
            fallbackClassName="bg-muted text-foreground text-micro font-medium"
          />
          <span className="flex min-w-0 flex-col">
            <span className="text-foreground truncate text-xs leading-tight font-medium">
              {user.firstname} {user.lastname}
            </span>
            <span className="text-muted-foreground truncate text-xs leading-tight">
              {user.email}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function WfStageUsersEditor({
  form,
  index,
  users,
  isMiddle,
  isDisabled,
  isHod,
  assignedUserIds,
}: Omit<WfStageUsersProps, "readOnly">) {
  const [userSearch, setUserSearch] = useState("");
  const [assignedOnly, setAssignedOnly] = useState(false);
  // คนที่กดเอาออกแล้วจะทำให้ stage ไม่เหลือใคร — รอคนแทนก่อนค่อยเอาออกจริง
  const [pendingRemoval, setPendingRemoval] = useState<StageAssignee[] | null>(
    null,
  );
  const t = useTranslations("systemAdmin.workflow");
  const path = `data.stages.${index}.assigned_users` as const;

  // ลำดับคงที่ตามชื่อ — ไม่ดันคนที่เลือกขึ้นบน เพราะแถวจะกระโดดหนีเมาส์ทุกครั้งที่ติ๊ก
  // อยากเห็นเฉพาะคนที่เลือกให้ใช้สวิตช์ "เฉพาะที่เลือก" แทน
  const q = userSearch.trim().toLowerCase();
  const visibleUsers = users
    .filter((u) => !q || matchesQuery(u, q))
    .filter((u) => !assignedOnly || assignedUserIds.has(u.user_id))
    .sort((a, b) =>
      `${a.firstname} ${a.lastname}`.localeCompare(
        `${b.firstname} ${b.lastname}`,
      ),
    );

  const visibleAssigned = visibleUsers.filter((u) =>
    assignedUserIds.has(u.user_id),
  ).length;
  const headerState: boolean | "indeterminate" =
    visibleAssigned === 0
      ? false
      : visibleAssigned === visibleUsers.length
        ? true
        : "indeterminate";
  const isFiltered = q !== "" || assignedOnly;

  const setAssigned = (next: StageAssignee[]) =>
    form.setValue(path, next, DIRTY);

  const toggleUser = (user: User) => {
    if (isDisabled) return;
    const current = form.getValues(path) ?? [];
    if (!assignedUserIds.has(user.user_id)) {
      setAssigned([...current, user]);
      return;
    }
    // เอาคนสุดท้ายออก = stage นี้เหลือคนอนุมัติ 0 คน ซึ่ง backend ปฏิเสธตอนกดบันทึกอยู่แล้ว
    // ถามหาคนแทนตรงนี้เลยดีกว่าปล่อยให้กรอกต่อจนเสร็จแล้วค่อยเด้ง
    if (current.length === 1 && !isHod) {
      setPendingRemoval([user]);
      return;
    }
    setAssigned(current.filter((u) => u.user_id !== user.user_id));
  };

  /** เอาทุกคนที่ค้างอยู่ออก แล้วใส่คนแทน — ยกเลิก = ไม่เอาใครออก · จุดเดียวที่ปิดกล่องถามคนแทน */
  const resolvePendingRemoval = (replacement?: StageAssignee) => {
    const leaving = pendingRemoval;
    setPendingRemoval(null);
    if (!leaving || !replacement) return;
    const leavingIds = new Set(leaving.map((u) => u.user_id));
    const current = form.getValues(path) ?? [];
    setAssigned([
      ...current.filter((u) => !leavingIds.has(u.user_id)),
      replacement,
    ]);
  };

  // กดที่ header: ยังไม่ครบ → เลือกทุกคนที่มองเห็น, ครบแล้ว → เอาทุกคนที่มองเห็นออก
  // คนที่ถูกกรองซ่อนอยู่ไม่โดนแตะ
  const toggleVisible = () => {
    if (isDisabled) return;
    const current = form.getValues(path) ?? [];
    if (headerState === true) {
      const removeIds = new Set(visibleUsers.map((u) => u.user_id));
      const remaining = current.filter((u) => !removeIds.has(u.user_id));
      // เอาออกยกชุดจนไม่เหลือใครก็ทำให้ stage ว่างได้เหมือนกัน ถามหาคนแทนก่อน
      // แล้วเอาออกทั้งชุดตามที่กด (ไม่ใช่แค่คนสุดท้าย)
      if (remaining.length === 0 && current.length > 0 && !isHod) {
        setPendingRemoval(current);
        return;
      }
      setAssigned(remaining);
    } else {
      const currentIds = new Set(current.map((u) => u.user_id));
      setAssigned([
        ...current,
        ...visibleUsers.filter((u) => !currentIds.has(u.user_id)),
      ]);
    }
  };

  return (
    <FieldGroup className="gap-5">
      {isMiddle && (
        <>
          <Controller
            control={form.control}
            name={`data.stages.${index}.is_hod`}
            render={({ field }) => (
              <Field orientation="horizontal" data-disabled={isDisabled}>
                <Switch
                  id={`stage-${index}-is-hod`}
                  checked={field.value ?? false}
                  onCheckedChange={(checked) => {
                    field.onChange(checked);
                    if (checked) form.setValue(path, [], DIRTY);
                  }}
                  disabled={isDisabled}
                />
                <FieldContent className="gap-0.5">
                  <FieldLabel
                    htmlFor={`stage-${index}-is-hod`}
                    className="font-medium"
                  >
                    {t("hodRoute")}
                  </FieldLabel>
                  <FieldDescription>{t("hodRouteHint")}</FieldDescription>
                </FieldContent>
              </Field>
            )}
          />
          {!isHod && <FieldSeparator />}
        </>
      )}

      {!isHod && (
        <FieldSet className="gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <FieldLegend variant="label" className="mb-0">
              {t("assignedUsers")}
            </FieldLegend>
            <span
              className={cn(
                "text-xs tabular-nums",
                assignedUserIds.size === 0
                  ? "text-destructive"
                  : "text-muted-foreground",
              )}
            >
              {t("assignedCount", {
                count: assignedUserIds.size,
                total: users.length,
              })}
            </span>
          </div>
          <FieldDescription>{t("assignedUsersHint")}</FieldDescription>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
              <Input
                placeholder={t("searchUsers")}
                size="sm"
                className="w-full pl-8"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>
            <Field orientation="horizontal" className="w-auto shrink-0 gap-2">
              <Switch
                id={`stage-${index}-assigned-only`}
                checked={assignedOnly}
                onCheckedChange={setAssignedOnly}
              />
              <FieldLabel
                htmlFor={`stage-${index}-assigned-only`}
                className="font-normal whitespace-nowrap"
              >
                {t("assignedOnly")}
              </FieldLabel>
            </Field>
          </div>

          <div className="overflow-hidden rounded-lg border">
            {visibleUsers.length > 0 && (
              <label
                htmlFor={`stage-${index}-select-visible`}
                className={cn(
                  "bg-muted/40 flex items-center gap-3 border-b px-3 py-2",
                  !isDisabled && "cursor-pointer",
                )}
              >
                <Checkbox
                  id={`stage-${index}-select-visible`}
                  checked={headerState}
                  onCheckedChange={toggleVisible}
                  disabled={isDisabled}
                />
                <span className="text-muted-foreground text-xs font-medium">
                  {isFiltered
                    ? t("selectShown", { count: visibleUsers.length })
                    : t("selectAll")}
                </span>
              </label>
            )}

            <ul className="max-h-80 divide-y overflow-y-auto">
              {visibleUsers.length === 0 ? (
                <li className="flex flex-col items-center justify-center py-8 text-center">
                  {assignedOnly && !q ? (
                    <UserRoundCheck className="text-muted-foreground/50 mb-2 size-6" />
                  ) : (
                    <Search className="text-muted-foreground/50 mb-2 size-6" />
                  )}
                  <p className="text-muted-foreground text-xs">
                    {assignedOnly && !q
                      ? t("noAssignedUsers")
                      : t("noUsersFound")}
                  </p>
                </li>
              ) : (
                visibleUsers.map((user) => {
                  const isAssigned = assignedUserIds.has(user.user_id);
                  const id = `stage-${index}-user-${user.user_id}`;
                  return (
                    <li key={user.user_id}>
                      <label
                        htmlFor={id}
                        className={cn(
                          "flex items-center gap-3 px-3 py-2 transition-colors",
                          isAssigned && "bg-primary/5",
                          !isDisabled && "hover:bg-muted/60 cursor-pointer",
                        )}
                      >
                        <Checkbox
                          id={id}
                          checked={isAssigned}
                          onCheckedChange={() => toggleUser(user)}
                          disabled={isDisabled}
                        />
                        <PersonAvatar
                          firstname={user.firstname}
                          lastname={user.lastname}
                          avatarUrl={user.avatar_url}
                          className="size-7 shrink-0"
                          fallbackClassName={cn(
                            "text-micro font-medium",
                            isAssigned
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-foreground",
                          )}
                        />
                        <span className="flex min-w-0 flex-col">
                          <span className="text-foreground truncate text-xs leading-tight font-medium">
                            {user.firstname} {user.lastname}
                          </span>
                          <span className="text-muted-foreground text-micro-legal truncate leading-tight">
                            {user.email}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </FieldSet>
      )}

      <WfLastAssigneeDialog
        leaving={pendingRemoval}
        candidates={users.filter((u) => !assignedUserIds.has(u.user_id))}
        onResolve={resolvePendingRemoval}
      />
    </FieldGroup>
  );
}
