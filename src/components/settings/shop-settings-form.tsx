"use client";

import { Input, Label, Select, FieldError } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useActionForm } from "@/components/ui/use-action-form";
import { updateShopSettings } from "@/server/settings";
import type { ShopSettings } from "@prisma/client";

type SerializedShopSettings = Omit<ShopSettings, "examFee" | "discountPercent" | "taxPercent" | "lensProfitPercent"> & {
  examFee: number;
  discountPercent: number;
  taxPercent: number;
  lensProfitPercent: number;
};

export function ShopSettingsForm({ settings }: { settings: SerializedShopSettings }) {
  const { onSubmit, isPending, fieldErrors } = useActionForm(updateShopSettings, {
    successMessage: "تم حفظ بيانات المحل",
    refresh: true,
  });

  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-4">
      <div>
        <Label htmlFor="name">اسم المحل *</Label>
        <Input id="name" name="name" defaultValue={settings.name} required />
        <FieldError>{fieldErrors.name}</FieldError>
      </div>
      <div>
        <Label htmlFor="address">العنوان</Label>
        <Input id="address" name="address" defaultValue={settings.address} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="phone">الهاتف الأساسي</Label>
          <Input id="phone" name="phone" dir="ltr" className="text-right" defaultValue={settings.phone} />
        </div>
        <div>
          <Label htmlFor="phone2">هاتف آخر</Label>
          <Input id="phone2" name="phone2" dir="ltr" className="text-right" defaultValue={settings.phone2 ?? ""} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="commercialRegister">رقم السجل التجاري</Label>
          <Input
            id="commercialRegister"
            name="commercialRegister"
            dir="ltr"
            className="text-right"
            defaultValue={settings.commercialRegister ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="taxNumber">رقم البطاقة الضريبية</Label>
          <Input id="taxNumber" name="taxNumber" dir="ltr" className="text-right" defaultValue={settings.taxNumber ?? ""} />
        </div>
        <p className="col-span-2 -mt-1 text-xs text-muted">يظهران فى رأس الفاتورة المطبوعة</p>
      </div>
      <div>
        <Label htmlFor="examFee">سعر العدسات</Label>
        <Input
          id="examFee"
          name="examFee"
          type="number"
          min={0}
          step="0.01"
          className="w-48"
          defaultValue={settings.examFee.toString()}
        />
        <p className="mt-1 text-xs text-muted">يُقترح تلقائياً عند إضافة فاتورة نظارة طبية</p>
      </div>
      <div>
        <Label htmlFor="discountPercent">نسبة خصم الشنابر %</Label>
        <Input
          id="discountPercent"
          name="discountPercent"
          type="number"
          min={0}
          max={100}
          step="1"
          className="w-48"
          defaultValue={settings.discountPercent.toString()}
        />
        <p className="mt-1 text-xs text-muted">تُطبع أسفل كل فاتورة - خصم على الشنابر فقط، لا يشمل العدسات</p>
      </div>
      <div>
        <Label htmlFor="taxPercent">ضريبة القيمة المضافة %</Label>
        <Input
          id="taxPercent"
          name="taxPercent"
          type="number"
          min={0}
          max={100}
          step="1"
          className="w-48"
          defaultValue={settings.taxPercent.toString()}
        />
        <p className="mt-1 text-xs text-muted">تُضاف على مبلغ الفاتورة وتظهر فى الفاتورة المطبوعة - اكتب 0 لإلغاء الضريبة</p>
      </div>
      <div>
        <Label htmlFor="lensProfitPercent">نسبة المحل من العدسات %</Label>
        <Input
          id="lensProfitPercent"
          name="lensProfitPercent"
          type="number"
          min={0}
          max={100}
          step="0.01"
          className="w-48"
          defaultValue={settings.lensProfitPercent.toString()}
        />
        <p className="mt-1 text-xs text-muted">
          لحساب صافي الربح فى التقارير فقط: النسبة دي من سعر العدسات ربح المحل، والباقي لشركة العدسات. لا تظهر فى الفاتورة
        </p>
      </div>
      <div>
        <Label htmlFor="autoClose">الإقفال التلقائي للخزنة</Label>
        <Select id="autoClose" name="autoClose" defaultValue={settings.autoClose} className="w-72">
          <option value="NONE">يدوي فقط (من صفحة الخزنة)</option>
          <option value="DAILY">يومي (12 بالليل) + إقفال الشهر آخر يوم</option>
          <option value="MONTHLY">شهري فقط (آخر يوم فى الشهر)</option>
        </Select>
        <p className="mt-1 text-xs text-muted">
          عند الإقفال يُسجَّل رصيد الخزنة كتسليم نقدية فيبدأ اليوم التالي من صفر. إقفال الشهر يحفظ التقرير الشهري ولقطة المخزون.
        </p>
      </div>
      <Button type="submit" loading={isPending}>
        حفظ التغييرات
      </Button>
    </form>
  );
}
