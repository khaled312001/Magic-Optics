"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth-helpers";
import { ActionResult, handleActionError, okResult } from "@/server/action-result";
import { clearSalesBefore, parseBeforeMonth } from "@/server/clear-sales-utils";
import { CLEAR_CONFIRM_WORD } from "@/lib/labels";

/** زر "مسح مبيعات الشهور الماضية" - للمدير فقط، وبعد كتابة كلمة التأكيد */
export async function clearPastSales(input: {
  beforeMonth: string;
  includeOpen: boolean;
  expectedOrders: number;
  confirmWord: string;
}): Promise<ActionResult<{ orders: number }>> {
  try {
    const user = await requireAdmin();
    const beforeMonth = parseBeforeMonth(input.beforeMonth);
    if (!beforeMonth) return { ok: false, error: "اختر شهراً صحيحاً - الشهر الحالي لا يُمسح" };
    if (String(input.confirmWord).trim() !== CLEAR_CONFIRM_WORD) {
      return { ok: false, error: `اكتب كلمة "${CLEAR_CONFIRM_WORD}" للتأكيد` };
    }

    const result = await clearSalesBefore(beforeMonth, input.includeOpen === true, Number(input.expectedOrders), Number(user.id));
    if (result.changed) {
      return { ok: false, error: "الفواتير اتغيرت من ساعة ما فتحت الصفحة - حدّث الصفحة وراجع الأرقام تاني. لم يُمسح شيء" };
    }

    revalidatePath("/", "layout");
    return okResult({ orders: result.orders });
  } catch (err) {
    return handleActionError(err);
  }
}
