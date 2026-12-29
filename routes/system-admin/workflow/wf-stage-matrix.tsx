import { CircleAlert, Crown } from "lucide-react";
import { useTranslations } from "use-intl";
import { PersonAvatar } from "@/components/share/person-avatar";
import type { User } from "@/types/workflows";
import { cn } from "@/lib/utils";
import { ACTION_DOT_CLASS } from "./wf-action-meta";
import { ROLE_ICON, ROLE_LABEL } from "./wf-role-colors";
import type {
  ActionKey,
  RecipientKey,
  StageRow,
  StageUser,
} from "./wf-insights-utils";

/** เกินจำนวนนี้ยุบเป็น +N — รายชื่อเต็มอยู่ในรายละเอียดของขั้น (กดชื่อขั้น) */
const MAX_PEOPLE = 3;

const ACTION_LABEL: Record<ActionKey, string> = {
  submit: "actionSubmit",
  approve: "actionApprove",
  reject: "actionReject",
  sendback: "actionSendBack",
};

const recipientLabel = (action: ActionKey, recipient: RecipientKey) => {
  if (recipient === "requestor") return "requester";
  if (recipient === "previous_step") return "notifyPreviousStage";
  return action === "sendback" ? "sendbackReceiver" : "notifyNextStage";
};

interface WfStageMatrixProps {
  readonly rows: StageRow[];
  readonly users: readonly User[];
  readonly noUsersStages: ReadonlySet<number | undefined>;
  readonly onSelectStage?: (index: number) => void;
}

/**
 * แต่ละขั้นใครทำ และกดแต่ละปุ่มแล้วใครได้รับแจ้งเตือน — บอกเป็นชื่อ ไม่ใช่จำนวน
 * จำนวนขั้น เวลา และชนิดของขั้นอยู่ที่รางด้านซ้ายแล้ว จึงไม่ซ้ำที่นี่ (ยกเว้น SLA ที่ผูกกับแถว)
 *
 * กล่องแคบ (มือถือ, แบ่งจอ) เปลี่ยนเป็นรายการต่อขั้น ไม่ใช่ตารางที่ต้องเลื่อนแนวนอน
 */
export function WfStageMatrix({
  rows,
  users,
  noUsersStages,
  onSelectStage,
}: WfStageMatrixProps) {
  const t = useTranslations("systemAdmin.workflow");
  const usersById = new Map(users.map((u) => [u.user_id, u]));
  // คอลัมน์ "ซ่อน" ที่ว่างทั้งคอลัมน์ไม่บอกอะไร — โผล่เฉพาะเมื่อมีขั้นที่ซ่อนฟิลด์จริง
  const showHidden = rows.some((r) => r.hidePrice || r.hideTotal);
  const th =
    "text-muted-foreground px-2 py-2 text-left align-bottom text-xs font-medium first:pl-3 @5xl:px-3";
  const td = "px-2 py-2.5 first:pl-3 @5xl:px-3";

  const hiddenText = (row: StageRow) =>
    [
      row.hidePrice && t("insightsHiddenPrice"),
      row.hideTotal && t("insightsHiddenTotal"),
    ]
      .filter(Boolean)
      .join(" · ");

  const people = (row: StageRow) => (
    <StagePeople
      row={row}
      usersById={usersById}
      isMissing={noUsersStages.has(row.index)}
    />
  );

  return (
    <>
      <div className="hidden rounded-lg border @2xl:block">
        <table className="w-full table-fixed text-xs">
          <thead className="bg-muted/40 border-b">
            <tr>
              <th scope="col" className={cn(th, "w-[16%]")}>
                {t("insightsColStage")}
              </th>
              <th scope="col" className={th}>
                {t("insightsColPeople")}
              </th>
              <th scope="col" className={cn(th, "w-14")}>
                {t("sla")}
              </th>
              <th scope="col" className={cn(th, "w-[18%]")}>
                {t("actionSubmit")} / {t("actionApprove")}
              </th>
              <th scope="col" className={cn(th, "w-[18%]")}>
                {t("actionReject")}
              </th>
              <th scope="col" className={cn(th, "w-[18%]")}>
                {t("actionSendBack")}
              </th>
              {showHidden && (
                <th scope="col" className={cn(th, "w-[10%]")}>
                  {t("insightsColHidden")}
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr key={`${row.index}-${row.name}`} className="align-top">
                <th scope="row" className={cn(td, "text-left font-normal")}>
                  <StageName row={row} onSelectStage={onSelectStage} />
                </th>
                <td className={td}>{people(row)}</td>
                <td className={cn(td, "tabular-nums")}>
                  {row.slaLabel || <Dash />}
                </td>
                <td className={td}>
                  <ActionCell row={row} actions={["submit", "approve"]} />
                </td>
                <td className={td}>
                  <ActionCell row={row} actions={["reject"]} />
                </td>
                <td className={td}>
                  <ActionCell row={row} actions={["sendback"]} />
                </td>
                {showHidden && (
                  <td className={td}>{hiddenText(row) || <Dash />}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y rounded-lg border @2xl:hidden">
        {rows.map((row) => {
          const active = (Object.keys(ACTION_LABEL) as ActionKey[]).filter(
            (action) => row.actions[action].active,
          );
          const hidden = hiddenText(row);
          return (
            <li
              key={`${row.index}-${row.name}`}
              className="space-y-2.5 px-3 py-3 text-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <StageName row={row} onSelectStage={onSelectStage} />
                {row.slaLabel && (
                  <span className="text-muted-foreground shrink-0 tabular-nums">
                    <span className="sr-only">{t("sla")} </span>
                    {row.slaLabel}
                  </span>
                )}
              </div>
              {people(row)}
              {(active.length > 0 || hidden) && (
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5">
                  {active.map((action) => (
                    <div key={action} className="contents">
                      <dt className="text-muted-foreground flex items-center gap-1.5 self-start">
                        <ActionDot action={action} />
                        {t(ACTION_LABEL[action])}
                      </dt>
                      <dd>
                        <Recipients row={row} action={action} />
                      </dd>
                    </div>
                  ))}
                  {hidden && (
                    <div className="contents">
                      <dt className="text-muted-foreground">
                        {t("insightsColHidden")}
                      </dt>
                      <dd>{hidden}</dd>
                    </div>
                  )}
                </dl>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Dash() {
  return <span className="text-muted-foreground">—</span>;
}

function ActionDot({ action }: { readonly action: ActionKey }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "size-2 shrink-0 rounded-full",
        action === "submit" ? "bg-primary" : ACTION_DOT_CLASS[action],
      )}
    />
  );
}

function StageName({
  row,
  onSelectStage,
}: {
  readonly row: StageRow;
  readonly onSelectStage?: (index: number) => void;
}) {
  const t = useTranslations("systemAdmin.workflow");
  const RoleIcon = ROLE_ICON[row.role];
  return (
    <span className="flex min-w-0 items-start gap-2">
      {RoleIcon && (
        <RoleIcon
          role="img"
          className="text-muted-foreground mt-px size-3.5 shrink-0"
          aria-label={t(ROLE_LABEL[row.role])}
        />
      )}
      {onSelectStage ? (
        <button
          type="button"
          className="focus-visible:ring-ring/50 min-w-0 rounded-sm text-left font-medium wrap-anywhere outline-none hover:underline focus-visible:ring-2"
          onClick={() => onSelectStage(row.index)}
        >
          {row.name}
        </button>
      ) : (
        <span className="min-w-0 font-medium wrap-anywhere">{row.name}</span>
      )}
    </span>
  );
}

function StagePeople({
  row,
  usersById,
  isMissing,
}: {
  readonly row: StageRow;
  readonly usersById: ReadonlyMap<string, User>;
  readonly isMissing: boolean;
}) {
  const t = useTranslations("systemAdmin.workflow");

  if (row.isHod)
    return (
      <span className="flex items-start gap-1.5">
        <Crown
          className="text-warning-ink mt-px size-3.5 shrink-0"
          aria-hidden="true"
        />
        {t("insightsHodPerson")}
      </span>
    );

  if (row.users.length === 0)
    return isMissing ? (
      <span className="text-destructive flex items-start gap-1.5 font-medium">
        <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
        {t("insightsNoPeople")}
      </span>
    ) : (
      <Dash />
    );

  // ค่าใน stage อาจเป็นข้อมูลเก่าที่เก็บไว้ไม่ครบ — เติมชื่อจากรายชื่อผู้ใช้ปัจจุบันถ้ามี
  const people = row.users
    .map((u): StageUser => ({ ...u, ...usersById.get(u.user_id) }))
    .map((u) => ({
      ...u,
      label: [u.firstname, u.lastname].filter(Boolean).join(" ") || u.email,
    }))
    .sort((a, b) => (a.label ?? "").localeCompare(b.label ?? ""));
  const rest = people.length - MAX_PEOPLE;

  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {people.slice(0, MAX_PEOPLE).map((user) => (
        <li key={user.user_id} className="flex min-w-0 items-center gap-1.5">
          <PersonAvatar
            firstname={user.firstname}
            lastname={user.lastname}
            avatarUrl={user.avatar_url}
            className="size-4 shrink-0"
            fallback="icon"
            fallbackClassName="bg-muted text-muted-foreground"
          />
          <span className="min-w-0 wrap-anywhere">{user.label || "—"}</span>
        </li>
      ))}
      {rest > 0 && (
        <li className="text-muted-foreground tabular-nums">
          {t("insightsMorePeople", { count: rest })}
        </li>
      )}
    </ul>
  );
}

/** ช่องของปุ่มในตาราง — หัวคอลัมน์บอกปุ่มแล้ว จุดสีบอกว่าเปิดใช้ ข้อความคือคนที่ได้รับแจ้งเตือน */
function ActionCell({
  row,
  actions,
}: {
  readonly row: StageRow;
  readonly actions: readonly ActionKey[];
}) {
  const t = useTranslations("systemAdmin.workflow");
  const active = actions.filter((action) => row.actions[action].active);
  if (active.length === 0) return <Dash />;
  return (
    <div className="space-y-1.5">
      {active.map((action) => (
        <div key={action} className="flex items-start gap-1.5">
          <span className="mt-1 flex">
            <ActionDot action={action} />
          </span>
          {actions.length > 1 && (
            <span className="sr-only">{t(ACTION_LABEL[action])}: </span>
          )}
          <Recipients row={row} action={action} />
        </div>
      ))}
    </div>
  );
}

function Recipients({
  row,
  action,
}: {
  readonly row: StageRow;
  readonly action: ActionKey;
}) {
  const t = useTranslations("systemAdmin.workflow");
  const { recipients } = row.actions[action];
  if (recipients.length === 0)
    return (
      <span className="text-muted-foreground">{t("insightsNotifyNone")}</span>
    );
  return (
    // ตารางในกล่องแคบเรียงบรรทัดละคน — ห่อเองแล้วจุดคั่นจะค้างท้ายบรรทัด
    <ul className="flex min-w-0 flex-wrap gap-x-1.5 gap-y-0.5 @2xl:flex-col @5xl:flex-row">
      {recipients.map(({ key, hasTemplate }, i) => (
        <li key={key} className="inline-flex items-center gap-1">
          {hasTemplate ? (
            t(recipientLabel(action, key))
          ) : (
            // dispatcher ฝั่ง backend ข้ามผู้รับที่ไม่มี template — เปิดไว้แต่ไม่ได้ส่งจริง
            <span
              className="text-warning-ink inline-flex items-center gap-1"
              title={t("templateMissing")}
            >
              <CircleAlert className="size-3 shrink-0" aria-hidden="true" />
              {t(recipientLabel(action, key))}
              <span className="sr-only">({t("templateMissing")})</span>
            </span>
          )}
          {i < recipients.length - 1 && (
            <span
              aria-hidden="true"
              className="text-muted-foreground @2xl:hidden @5xl:inline"
            >
              ·
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
