import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useErrorToast } from "@/hooks/use-error-toast";
import { useCreateBudget } from "./use-budget";

/** ปีตั้งต้น = ปีปัจจุบัน + 1 (งบมักตั้งล่วงหน้า) */
const defaultYear = () => new Date().getFullYear() + 1;

/** สร้างชุดงบเปล่า (draft) แล้วพาไปหน้า detail เพื่อกรอกบรรทัด */
export function BudgetCreateDialog({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("accounting.glBudget");
  const tc = useTranslations("common");
  const navigate = useNavigate();
  const errorToast = useErrorToast();
  const create = useCreateBudget();
  const [year, setYear] = useState(String(defaultYear()));
  const [name, setName] = useState("");
  const [note, setNote] = useState("");

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setYear(String(defaultYear()));
      setName("");
      setNote("");
    }
  }

  const yearNum = Number(year);
  const yearValid = Number.isInteger(yearNum) && yearNum >= 1900 && yearNum <= 9999;
  const canSubmit = yearValid && name.trim().length > 0 && !create.isPending;

  const submit = () => {
    if (!canSubmit) return;
    create.mutate(
      {
        fiscal_year: yearNum,
        name: name.trim(),
        note: note.trim() || null,
      },
      {
        onSuccess: ({ id }) => {
          onOpenChange(false);
          navigate(`/general-ledger/budget/${id}`);
        },
        onError: errorToast,
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !create.isPending && onOpenChange(next)}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("createTitle")}</DialogTitle>
          <DialogDescription>{t("createHint")}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="budget-year">{t("fiscalYear")}</Label>
            <Input
              id="budget-year"
              type="number"
              inputMode="numeric"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              aria-invalid={!yearValid}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="budget-name">{t("name")}</Label>
            <Input
              id="budget-name"
              value={name}
              maxLength={255}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="budget-note">{t("note")}</Label>
            <Textarea
              id="budget-note"
              value={note}
              rows={3}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={create.isPending}
              onClick={() => onOpenChange(false)}
            >
              {tc("cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {create.isPending && <Loader2 className="animate-spin" />}
              {t("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
