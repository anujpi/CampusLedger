import { useRef, useState } from "react";
import { toast } from "sonner";
import { PaymentDialog, type PayMode } from "@/components/PaymentDialog";
import { Receipt, type ReceiptData } from "@/components/Receipt";
import { api } from "@/lib/api";

export interface Due {
  eventMemberId: number;
  title: string;
  amount: number;
}

/** Payment dialog for one registration, then its receipt. */
export function EventPayment({ due, onPaid, onClose }: { due: Due; onPaid: () => void; onClose: () => void }) {
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const paid = useRef(false);

  const pay = async (paymentMode: PayMode) => {
    try {
      const data = await api<ReceiptData>("/api/student/pay/event", {
        method: "POST",
        body: { eventMemberId: due.eventMemberId, paymentMode },
      });
      paid.current = true;
      setReceipt(data);
      toast.success("Payment recorded");
    } finally {
      // also after a failure: "already paid" means the list is out of date
      onPaid();
    }
  };

  if (receipt) {
    return (
      <Receipt
        data={receipt}
        celebrate
        onClose={() => {
          onClose();
          // the Pay button that opened this is gone now
          setTimeout(() => document.getElementById("main")?.focus());
        }}
      />
    );
  }
  // the dialog closes itself after paying: that must not take the receipt with it
  return <PaymentDialog open title={due.title} amount={due.amount} onPay={pay} onClose={() => !paid.current && onClose()} />;
}
