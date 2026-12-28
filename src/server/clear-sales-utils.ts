import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addDays, cairoDateStr, cairoDayStart, dbDate } from "@/lib/cairo-time";

type Tx = Prisma.TransactionClient;

/** حركة الرصيد المرحّل اللى بيسيبها المسح - مش من السجلات القديمة اللى تتمسح تاني */
const CARRY_NOTE = "رصيد مُرحّل من الشهور الممسوحة";

/** الشهر الحالي بتوقيت القاهرة (YYYY-MM) - أقصى حد للمسح، فالشهر الشغال لا يُمسح أبداً */
export function currentMonthKey() {
  return cairoDateStr().slice(0, 7);
}

/** يتأكد من صيغة الشهر وأنه ليس بعد الشهر الحالي، وإلا يرجع null */
export function parseBeforeMonth(value: string | null | undefined) {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return null;
  return value <= currentMonthKey() ? value : null;
}

function cutoffOf(beforeMonth: string) {
  const dateStr = `${beforeMonth}-01`;
  const [year, month] = beforeMonth.split("-").map(Number);
  return {
    dateStr,
    /** لحظة بداية الشهر بتوقيت القاهرة - للفواتير والدفعات */
    at: cairoDayStart(dateStr),
    /** نفس اليوم فى عمود DATE - لأيام الخزنة */
    day: dbDate(dateStr),
    oldReports: { OR: [{ year: { lt: year } }, { year, month: { lt: month } }] } satisfies Prisma.MonthlyReportWhereInput,
  };
}

/** يحدد الفواتير القديمة اللى هتتمسح واللى هتفضل، من غير ما يغيّر حاجة */
async function splitOldOrders(db: Tx, beforeMonth: string, includeOpen: boolean) {
  const cutoff = cutoffOf(beforeMonth);
  const orders = await db.order.findMany({
    where: { createdAt: { lt: cutoff.at } },
    select: {
      id: true,
      status: true,
      createdAt: true,
      totalAmount: true,
      paidAmount: true,
      payments: { where: { createdAt: { gte: cutoff.at } }, select: { id: true }, take: 1 },
    },
  });

  const remove: typeof orders = [];
  // عليها دفعة من بعد التاريخ: مسحها كان هيشيل الدفعة من خزنة الشهر الشغال
  const paidLater: typeof orders = [];
  // عليها متبقي أو لسه ما اتسلمتش
  const open: typeof orders = [];
  for (const o of orders) {
    const isOpen = o.status !== "CANCELLED" && (o.status !== "DELIVERED" || Number(o.totalAmount) - Number(o.paidAmount) > 0.01);
    if (o.payments.length > 0) paidLater.push(o);
    else if (isOpen && !includeOpen) open.push(o);
    else remove.push(o);
  }
  return { cutoff, remove, paidLater, open };
}

/** رصيد الدرج النقدي من كل الأيام قبل التاريخ */
async function drawerBalanceBefore(db: Tx, day: Date) {
  const sums = await db.cashEntry.groupBy({
    by: ["type"],
    where: { day: { date: { lt: day } }, method: "CASH" },
    _sum: { amount: true },
  });
  const get = (type: "IN" | "OUT") => Number(sums.find((s) => s.type === type)?._sum.amount ?? 0);
  return Math.round((get("IN") - get("OUT")) * 100) / 100;
}

/** معاينة المسح: أعداد ومبالغ فقط */
export async function getClearPreview(beforeMonth: string, includeOpen: boolean) {
  const { cutoff, remove, paidLater, open } = await splitOldOrders(prisma, beforeMonth, includeOpen);
  const [cashDays, cashEntries, monthlyReports] = await Promise.all([
    prisma.cashRegisterDay.count({
      where: { date: { lt: cutoff.day }, NOT: { entries: { some: {}, every: { note: CARRY_NOTE } } } },
    }),
    prisma.cashEntry.count({
      where: { day: { date: { lt: cutoff.day } }, OR: [{ note: null }, { note: { not: CARRY_NOTE } }] },
    }),
    prisma.monthlyReport.count({ where: cutoff.oldReports }),
  ]);

  const active = remove.filter((o) => o.status !== "CANCELLED");
  const months = new Map<string, { key: string; count: number; total: number }>();
  for (const o of remove) {
    const key = cairoDateStr(o.createdAt).slice(0, 7);
    const m = months.get(key) ?? { key, count: 0, total: 0 };
    m.count++;
    if (o.status !== "CANCELLED") m.total += Number(o.totalAmount);
    months.set(key, m);
  }

  return {
    orders: remove.length,
    total: active.reduce((s, o) => s + Number(o.totalAmount), 0),
    months: Array.from(months.values()).sort((a, b) => a.key.localeCompare(b.key)),
    keptPaidLater: paidLater.length,
    keptOpen: open.length,
    keptOpenRemaining: open.reduce((s, o) => s + Math.max(0, Number(o.totalAmount) - Number(o.paidAmount)), 0),
    cashDays,
    cashEntries,
    monthlyReports,
  };
}

/** الشهور اللى ينفع نمسح اللى قبلها: من الشهر التالي لأول فاتورة وحتى الشهر الحالي (الأحدث أولاً) */
export async function listClearableMonths() {
  const first = await prisma.order.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } });
  const current = currentMonthKey();
  const options = [current];
  if (!first) return options;
  const firstMonth = cairoDateStr(first.createdAt).slice(0, 7);
  let key = addDays(`${current}-01`, -1).slice(0, 7);
  while (key > firstMonth && options.length < 60) {
    options.push(key);
    key = addDays(`${key}-01`, -1).slice(0, 7);
  }
  return options;
}

/**
 * يمسح مبيعات ما قبل الشهر المحدد: الفواتير وبنودها ودفعاتها، وأيام الخزنة القديمة، والتقارير الشهرية المحفوظة.
 * العملاء والكشوفات والمخزون لا تتأثر، ورصيد الدرج يفضل زي ما هو (لو فيه رصيد يتنقل كحركة واحدة).
 * كله فى معاملة واحدة: يا إما يتم كاملاً يا إما لا يتغير شيء.
 */
export async function clearSalesBefore(beforeMonth: string, includeOpen: boolean, expectedOrders: number, userId: number) {
  return prisma.$transaction(
    async (tx) => {
      const { cutoff, remove } = await splitOldOrders(tx, beforeMonth, includeOpen);
      if (remove.length !== expectedOrders) return { changed: true as const };

      const balance = await drawerBalanceBefore(tx, cutoff.day);

      const ids = remove.map((o) => o.id);
      for (let i = 0; i < ids.length; i += 500) {
        await tx.order.deleteMany({ where: { id: { in: ids.slice(i, i + 500) } } }); // بنودها ودفعاتها تُحذف معها
      }
      await tx.cashRegisterDay.deleteMany({ where: { date: { lt: cutoff.day } } }); // حركاتها تُحذف معها
      await tx.monthlyReport.deleteMany({ where: cutoff.oldReports });

      if (balance !== 0) {
        await tx.cashRegisterDay.create({
          data: {
            date: dbDate(addDays(cutoff.dateStr, -1)),
            entries: {
              create: {
                category: "OTHER",
                type: balance > 0 ? "IN" : "OUT",
                amount: Math.abs(balance),
                note: CARRY_NOTE,
                createdById: userId,
              },
            },
          },
        });
      }
      return { changed: false as const, orders: ids.length };
    },
    { maxWait: 10_000, timeout: 50_000 }
  );
}

/** كل بيانات المبيعات قبل الشهر المحدد كاملةً - للنسخة الاحتياطية قبل المسح */
export async function getSalesBackup(beforeMonth: string) {
  const cutoff = cutoffOf(beforeMonth);
  const [orders, cashDays, monthlyReports] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { lt: cutoff.at } },
      include: { customer: true, createdBy: true, items: { include: { product: true } }, payments: { include: { createdBy: true } } },
      orderBy: { id: "asc" },
    }),
    prisma.cashRegisterDay.findMany({
      where: { date: { lt: cutoff.day } },
      include: { closedBy: true, entries: { include: { createdBy: true }, orderBy: { id: "asc" } } },
      orderBy: { date: "asc" },
    }),
    prisma.monthlyReport.findMany({ where: cutoff.oldReports, orderBy: [{ year: "asc" }, { month: "asc" }] }),
  ]);
  return { orders, cashDays, monthlyReports };
}
