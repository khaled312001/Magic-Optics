"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileDown, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { clearPastSales } from "@/server/clearSales";
import { CLEAR_CONFIRM_WORD } from "@/lib/labels";

/** اختيار الشهر: يغيّر رابط الصفحة فتتحدث المعاينة */
export function ClearSalesFilter({
  months,
  before,
  includeOpen,
  openCount,
}: {
  months: { key: string; label: string }[];
  before: string;
  includeOpen: boolean;
  /** عدد الفواتير القديمة اللى عليها متبقي أو لسه ما اتسلمتش */
  openCount: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const go = (month: string, open: boolean) =>
    startTransition(() => router.replace(`/settings/clear-sales?before=${month}${open ? "&open=1" : ""}`));

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="before">امسح كل المبيعات اللى قبل</Label>
        <Select id="before" value={before} disabled={isPending} onChange={(e) => go(e.target.value, includeOpen)} className="w-full sm:w-72">
          {months.map((m) => (
            <option key={m.key} value={m.key}>
              أول {m.label}
            </option>
          ))}
        </Select>
      </div>
      {(openCount > 0 || includeOpen) && (
        <label className="flex items-start gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            className="mt-1 size-4"
            checked={includeOpen}
            disabled={isPending}
            onChange={(e) => go(before, e.target.checked)}
          />
          امسح كمان الفواتير القديمة اللى عليها متبقي أو لسه ما اتسلمتش
        </label>
      )}
    </div>
  );
}

export function ClearSalesConfirm({ before, includeOpen, orders }: { before: string; includeOpen: boolean; orders: number }) {
  const [backedUp, setBackedUp] = useState(false);
  const [word, setWord] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const { show } = useToast();

  const onClear = () => {
    startTransition(async () => {
      const result = await clearPastSales({ beforeMonth: before, includeOpen, expectedOrders: orders, confirmWord: word });
      if (result.ok) {
        show(`تم مسح ${result.data.orders} فاتورة قديمة`);
        setWord("");
        setBackedUp(false);
      } else {
        show(result.error, "error");
      }
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-semibold text-foreground">1. نزّل نسخة احتياطية الأول</p>
        <a
          href={`/api/export/sales-backup?before=${before}`}
          onClick={() => setBackedUp(true)}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-background"
        >
          {backedUp ? <CheckCircle2 className="size-4 text-emerald-600" /> : <FileDown className="size-4" />}
          نسخة Excel من كل المبيعات القديمة
        </a>
        <p className="mt-1.5 text-xs text-muted">اتأكد إن الملف نزل وبيفتح قبل ما تكمّل، لأن المسح مالوش رجوع.</p>
      </div>

      <div>
        <Label htmlFor="confirmWord">2. اكتب كلمة &quot;{CLEAR_CONFIRM_WORD}&quot; للتأكيد</Label>
        <Input
          id="confirmWord"
          value={word}
          onChange={(e) => setWord(e.target.value)}
          disabled={!backedUp || isPending}
          autoComplete="off"
          className="w-full sm:w-72"
        />
      </div>

      <Button
        type="button"
        variant="danger"
        onClick={onClear}
        loading={isPending}
        disabled={!backedUp || word.trim() !== CLEAR_CONFIRM_WORD}
      >
        <Trash2 className="size-4" />
        {orders > 0 ? `مسح ${orders} فاتورة نهائياً` : "مسح السجلات القديمة نهائياً"}
      </Button>
    </div>
  );
}
