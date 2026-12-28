export const roleLabels = {
  ADMIN: "مدير",
  EMPLOYEE: "موظف",
} as const;

export const productCategoryLabels = {
  FRAME_MEDICAL: "إطارات طبية",
  FRAME_SUNGLASSES: "إطارات شمسية",
  LENS: "عدسات",
  LENS_CONTRACT: "عدسات التعاقد",
  ACCESSORY: "إكسسوارات",
} as const;

/** العدسات تُطلب من الشركة حسب كل كشف، فلا كمية لها بالمحل: لا تدخل فى المخزون ولا الجرد ولا تُخصم عند البيع */
export const NON_STOCK_CATEGORIES = ["LENS", "LENS_CONTRACT"] as const;

export function isStockTracked(category: string | null | undefined) {
  return !(NON_STOCK_CATEGORIES as readonly string[]).includes(category ?? "");
}

export function isFrameCategory(category: string | null | undefined) {
  return category === "FRAME_MEDICAL" || category === "FRAME_SUNGLASSES";
}

/** كود الشنبر لصنف فى فاتورة - باقى الأصناف بدون كود */
export function frameCodeOf(product: { code: string | null; category: string } | null | undefined) {
  return product && isFrameCategory(product.category) ? product.code : null;
}

export const productCategoryShortLabels = {
  FRAME_MEDICAL: "إطار طبي",
  FRAME_SUNGLASSES: "إطار شمسي",
  LENS: "عدسة",
  LENS_CONTRACT: "عدسة تعاقد",
  ACCESSORY: "إكسسوار",
} as const;

/** الكلمة اللى يكتبها المدير لتأكيد مسح المبيعات القديمة */
export const CLEAR_CONFIRM_WORD = "مسح";

export const paymentMethodLabels = {
  CASH: "نقدي",
  INSTAPAY: "إنستاباي",
  VISA: "فيزا",
  VODAFONE_CASH: "فودافون كاش",
} as const;

export const orderTypeLabels = {
  MEDICAL: "نظارة طبية",
  SUNGLASSES: "نظارة شمسية",
  LENS_CHANGE: "تغيير عدسات",
  OTHER: "أخرى",
} as const;

export const orderStatusLabels = {
  PENDING: "قيد التجهيز",
  READY: "جاهزة للاستلام",
  DELIVERED: "تم التسليم",
  CANCELLED: "ملغية",
} as const;

export const orderStatusColors = {
  PENDING: "amber",
  READY: "blue",
  DELIVERED: "green",
  CANCELLED: "red",
} as const;

export const cashCategoryLabels = {
  SUNGLASSES_SALE: "مبيعات شمس",
  MEDICAL_SALE: "مبيعات نظر",
  LENS_CHANGE: "تغيير عدسات",
  OTHER_SALE: "مبيعات أخرى",
  SUNGLASSES_PURCHASE: "مشتريات شمس",
  MEDICAL_PURCHASE: "مشتريات نظارات",
  LENS_PURCHASE: "مشتريات عدسات",
  OTHER_PURCHASE: "مشتريات أخرى",
  BANK_DEPOSIT: "إيداع بنك",
  EXPENSE: "مصروفات",
  WITHDRAWAL: "سحب / مرتبات",
  OTHER: "أخرى",
  DAY_CLOSING: "إقفال اليوم (تسليم)",
  MONTH_CLOSING: "إقفال الشهر (تسليم)",
} as const;

/** يحدد نوع الحركة المنطقي لكل بند، لتصفية قائمة "البند" حسب وارد/منصرف فى نموذج الخزنة */
export const cashCategoryDirection = {
  SUNGLASSES_SALE: "IN",
  MEDICAL_SALE: "IN",
  LENS_CHANGE: "IN",
  OTHER_SALE: "IN",
  SUNGLASSES_PURCHASE: "OUT",
  MEDICAL_PURCHASE: "OUT",
  LENS_PURCHASE: "OUT",
  OTHER_PURCHASE: "OUT",
  BANK_DEPOSIT: "OUT",
  EXPENSE: "OUT",
  WITHDRAWAL: "OUT",
  OTHER: "BOTH",
  // تُسجَّل تلقائياً عند الإقفال فقط - لا تظهر فى نموذج الحركة اليدوية
  DAY_CLOSING: "SYSTEM",
  MONTH_CLOSING: "SYSTEM",
} as const;

export const stockMovementTypeLabels = {
  IN: "إضافة للمخزون",
  OUT: "خصم من المخزون",
  ADJUSTMENT: "تسوية جرد",
} as const;
