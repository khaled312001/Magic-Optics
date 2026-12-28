import { getServerSession } from "next-auth";
import * as XLSX from "xlsx";
import { authOptions } from "@/lib/auth";
import { excelResponse } from "@/lib/excel";
import { cairoDateStr } from "@/lib/cairo-time";
import { cashCategoryLabels, orderStatusLabels, orderTypeLabels, paymentMethodLabels } from "@/lib/labels";
import { formatDateTime } from "@/lib/utils";
import { getSalesBackup, parseBeforeMonth } from "@/server/clear-sales-utils";

export const maxDuration = 60;

type Cell = string | number | null | undefined;

/** نسخة احتياطية كاملة (Excel) من المبيعات القديمة قبل مسحها */
export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return new Response("Unauthorized", { status: 401 });
  if (session.user?.role !== "ADMIN") return new Response("Forbidden", { status: 403 });

  const beforeMonth = parseBeforeMonth(new URL(request.url).searchParams.get("before"));
  if (!beforeMonth) return new Response("Bad request", { status: 400 });

  const { orders, cashDays, monthlyReports } = await getSalesBackup(beforeMonth);

  const wb = XLSX.utils.book_new();
  const addSheet = (name: string, headers: string[], rows: Cell[][]) => {
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows.map((r) => r.map((c) => c ?? ""))]);
    ws["!cols"] = headers.map(() => ({ wch: 18 }));
    ws["!views"] = [{ rightToLeft: true }];
    XLSX.utils.book_append_sheet(wb, ws, name);
  };

  addSheet(
    "الفواتير",
    ["م", "رقم الإيصال", "التاريخ", "العميل", "الهاتف", "كود العميل", "كود الكشف", "النوع", "الحالة", "الإجمالي", "الخصم", "نسبة الخصم", "الضريبة", "المدفوع", "المتبقي", "موعد التسليم", "ملاحظات", "الموظف"],
    orders.map((o) => [
      o.id,
      o.receiptNumber,
      formatDateTime(o.createdAt),
      o.customer?.name,
      o.customer?.phone,
      o.customerId,
      o.prescriptionId,
      orderTypeLabels[o.type],
      orderStatusLabels[o.status],
      Number(o.totalAmount),
      Number(o.discountAmount),
      o.discountPercent === null ? "" : Number(o.discountPercent),
      Number(o.taxAmount),
      Number(o.paidAmount),
      Number(o.totalAmount) - Number(o.paidAmount),
      o.deliveryDate ? o.deliveryDate.toISOString().slice(0, 10) : "",
      o.notes,
      o.createdBy?.name,
    ])
  );
  addSheet(
    "الأصناف",
    ["م الفاتورة", "رقم الإيصال", "الصنف", "كود المخزون", "رقم الصنف", "الكمية", "السعر", "الإجمالي", "سعر التكلفة"],
    orders.flatMap((o) =>
      o.items.map((it) => [
        o.id,
        o.receiptNumber,
        it.description,
        it.product?.code,
        it.productId,
        it.quantity,
        Number(it.unitPrice),
        Number(it.subtotal),
        it.product ? Number(it.product.costPrice) : "",
      ])
    )
  );
  addSheet(
    "المدفوعات",
    ["م الفاتورة", "رقم الإيصال", "التاريخ", "المبلغ", "طريقة الدفع", "ملاحظات", "الموظف"],
    orders.flatMap((o) =>
      o.payments.map((p) => [
        o.id,
        o.receiptNumber,
        formatDateTime(p.createdAt),
        Number(p.amount),
        paymentMethodLabels[p.method],
        p.note,
        p.createdBy?.name,
      ])
    )
  );
  addSheet(
    "حركات الخزنة",
    ["يوم الخزنة", "وقت الحركة", "البند", "النوع", "المبلغ", "طريقة الدفع", "ملاحظات", "الموظف", "حالة اليوم", "قفله"],
    cashDays.flatMap((d) =>
      d.entries.map((e) => [
        d.date.toISOString().slice(0, 10),
        formatDateTime(e.createdAt),
        cashCategoryLabels[e.category],
        e.type === "IN" ? "وارد" : "منصرف",
        Number(e.amount),
        paymentMethodLabels[e.method],
        e.note,
        e.createdBy?.name,
        d.closed ? "مقفول" : "مفتوح",
        d.closedBy?.name ?? (d.closed ? "تلقائي" : ""),
      ])
    )
  );
  addSheet(
    "التقارير الشهرية",
    ["السنة", "الشهر", "المبيعات", "التكلفة", "المصروفات", "صافي الربح", "المحصّل", "المتبقي", "عدد القطع", "قيمة المخزون بالتكلفة", "قيمة المخزون بالبيع"],
    monthlyReports.map((r) => [
      r.year,
      r.month,
      Number(r.revenue),
      Number(r.cost),
      Number(r.expenses),
      Number(r.netProfit),
      Number(r.collected),
      Number(r.outstanding),
      r.stockQuantity,
      Number(r.stockCostValue),
      Number(r.stockSellValue),
    ])
  );

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return excelResponse(buffer, `نسخة-مبيعات-قبل-${beforeMonth}-بتاريخ-${cairoDateStr()}.xlsx`);
}
