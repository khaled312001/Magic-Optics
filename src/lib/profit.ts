import type { OrderType, Prisma } from "@prisma/client";
import { isFrameCategory, isStockTracked } from "@/lib/labels";

/** بيانات الفاتورة المطلوبة لحساب الربح */
export const profitOrderSelect = {
  createdAt: true,
  type: true,
  totalAmount: true,
  discountAmount: true,
  prescription: { select: { frame: true, lensType: true } },
  items: {
    select: {
      description: true,
      quantity: true,
      subtotal: true,
      product: { select: { category: true, costPrice: true } },
    },
  },
} satisfies Prisma.OrderSelect;

export type ProfitOrder = Prisma.OrderGetPayload<{ select: typeof profitOrderSelect }>;
type ProfitItem = ProfitOrder["items"][number];
type ItemKind = "FRAME" | "LENS" | "OTHER";

const round2 = (n: number) => Math.round(n * 100) / 100;
const splitTexts = (text: string | null | undefined) => (text ?? "").split(" + ").map((t) => t.trim()).filter(Boolean);

/**
 * نوع البند: من صنف المخزون لو مربوط بيه. البنود المكتوبة بالإيد تُقارن بخانتي الفريم والعدسات فى الكشف،
 * والباقي فى فاتورة نظارة طبية أو تغيير عدسات يُعتبر عدسات.
 */
function directKind(item: ProfitItem, type: OrderType, rx: ProfitOrder["prescription"]): ItemKind | null {
  if (item.product) {
    if (isFrameCategory(item.product.category)) return "FRAME";
    return isStockTracked(item.product.category) ? "OTHER" : "LENS";
  }
  const text = item.description.trim();
  if (text === "إضافات") return null;
  if (text === "فريم" || text === rx?.frame?.trim() || splitTexts(rx?.frame).includes(text)) return "FRAME";
  if (type === "SUNGLASSES") return "FRAME";
  if (type === "OTHER" && text !== rx?.lensType?.trim() && !splitTexts(rx?.lensType).includes(text)) return "OTHER";
  return "LENS";
}

/**
 * صافي ربح المحل من الفواتير:
 * - العدسات: نسبة المحل فقط من سعرها، والباقي لشركة العدسات.
 * - الشنابر والإكسسوارات: سعر البيع بعد الخصم ناقص سعر التكلفة.
 * الضريبة ليست ربحاً. المصروفات تُخصم خارج هذه الدالة.
 */
export function calcProfit(orders: ProfitOrder[], lensPercent: number) {
  let sales = 0;
  let discount = 0;
  let frameSales = 0;
  let frameCost = 0;
  let lensSales = 0;
  let otherSales = 0;
  let otherCost = 0;
  let uncostedCount = 0;
  let uncostedAmount = 0;

  for (const order of orders) {
    sales += Number(order.totalAmount);
    discount += Number(order.discountAmount);

    const kinds = order.items.map((it) => directKind(it, order.type, order.prescription));
    // "إضافات" = فرق المبلغ المكتوب: هو سعر العدسات لو مفيش بند عدسات فى الفاتورة
    const restKind: ItemKind = kinds.includes("LENS") ? "OTHER" : "LENS";

    order.items.forEach((it, i) => {
      const amount = Number(it.subtotal);
      const cost = Number(it.product?.costPrice ?? 0) * it.quantity;
      const kind = kinds[i] ?? restKind;
      if (kind === "LENS") {
        lensSales += amount;
      } else if (kind === "FRAME") {
        frameSales += amount;
        frameCost += cost;
        if (cost === 0 && amount > 0) {
          uncostedCount += it.quantity;
          uncostedAmount += amount;
        }
      } else {
        otherSales += amount;
        otherCost += cost;
      }
    });
  }

  const frameProfit = round2(frameSales - discount - frameCost);
  const lensProfit = round2((lensSales * lensPercent) / 100);
  const otherProfit = round2(otherSales - otherCost);
  const profit = round2(frameProfit + lensProfit + otherProfit);
  const revenue = round2(sales);

  return {
    /** قيمة الفواتير بعد الخصم وشاملة الضريبة */
    revenue,
    /** كل ما ليس ربحاً: نصيب شركة العدسات + تكلفة الشنابر والإكسسوارات + الضريبة */
    cost: round2(revenue - profit),
    /** ربح المحل قبل مصروفات الخزنة */
    profit,
    lensPercent,
    frameProfit,
    lensProfit,
    otherProfit,
    /** شنابر من غير سعر تكلفة مسجل - محسوبة كلها ربح */
    uncostedCount,
    uncostedAmount: round2(uncostedAmount),
  };
}

export type ProfitSummary = ReturnType<typeof calcProfit>;
