import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { ChevronRight, ShieldCheck, Trash2 } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ClearSalesConfirm, ClearSalesFilter } from "@/components/settings/clear-sales-panel";
import { currentMonthKey, getClearPreview, listClearableMonths, parseBeforeMonth } from "@/server/clear-sales-utils";
import { formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export default async function ClearSalesPage({ searchParams }: { searchParams: Promise<{ before?: string; open?: string }> }) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") redirect("/dashboard");

  const params = await searchParams;
  const before = parseBeforeMonth(params.before) ?? currentMonthKey();
  const includeOpen = params.open === "1";
  const [preview, months] = await Promise.all([getClearPreview(before, includeOpen), listClearableMonths()]);
  const nothing = preview.orders === 0 && preview.cashDays === 0 && preview.monthlyReports === 0;

  return (
    <div>
      <Link href="/settings" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ChevronRight className="size-4" />
        الإعدادات
      </Link>
      <PageHeader icon={Trash2} title="مسح مبيعات الشهور الماضية" description="ابدأ من جديد من أول الشهر أو السنة - الشهر الحالي لا يُمسح" />

      <div className="max-w-2xl space-y-4">
        <Card>
          <CardContent className="space-y-5">
            <ClearSalesFilter
              months={months.map((key) => ({ key, label: monthLabel(key) }))}
              before={before}
              includeOpen={includeOpen}
              openCount={preview.keptOpen}
            />

            {nothing ? (
              <p className="rounded-lg bg-emerald-50 px-3 py-3 text-sm font-semibold text-emerald-800">
                لا توجد مبيعات قديمة قبل أول {monthLabel(before)}
              </p>
            ) : (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <p className="mb-1.5 font-semibold">هيتمسح:</p>
                <ul className="list-inside list-disc space-y-1">
                  <li>
                    {preview.orders} فاتورة بدفعاتها، بقيمة {formatCurrency(preview.total)}
                    {preview.months.length > 0 && (
                      <span className="block pr-5 text-xs">
                        {preview.months.map((m) => `${monthLabel(m.key)}: ${m.count} (${formatCurrency(m.total)})`).join(" · ")}
                      </span>
                    )}
                  </li>
                  <li>
                    {preview.cashDays} يوم خزنة قديم بكل حركاته ({preview.cashEntries} حركة: تحصيل ومصروفات وإقفالات)
                  </li>
                  <li>{preview.monthlyReports} تقرير شهري محفوظ</li>
                </ul>
              </div>
            )}

            <div className="rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground">
              <p className="mb-1.5 flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="size-4 text-emerald-600" />
                هيفضل زي ما هو:
              </p>
              <ul className="list-inside list-disc space-y-1 text-muted">
                <li>العملاء وكشوفات النظر والمخزون وكمياته</li>
                <li>كل فواتير وخزنة {monthLabel(before)} وما بعده، ورصيد الدرج الحالي</li>
                {preview.keptOpen > 0 && (
                  <li>
                    {preview.keptOpen} فاتورة قديمة عليها متبقي أو لسه ما اتسلمتش (متبقي {formatCurrency(preview.keptOpenRemaining)})
                  </li>
                )}
                {preview.keptPaidLater > 0 && (
                  <li>
                    {preview.keptPaidLater} فاتورة قديمة اتدفع عليها فلوس من أول {monthLabel(before)}، عشان خزنة الشهر ده ما تتأثرش
                  </li>
                )}
              </ul>
            </div>
          </CardContent>
        </Card>

        {!nothing && (
          <Card>
            <CardHeader>
              <CardTitle>تأكيد المسح</CardTitle>
            </CardHeader>
            <CardContent>
              <ClearSalesConfirm key={`${before}-${includeOpen}`} before={before} includeOpen={includeOpen} orders={preview.orders} />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
