import { useState } from 'react';
import { CheckCircle2, CreditCard, ShieldCheck, X, AlertCircle, Printer } from 'lucide-react';
import { api } from '../services/api';

interface RazorpayCheckoutModalProps {
  bookingId: number;
  bookingCode: string;
  listingTitle: string;
  amountInr: number;
  guestName: string;
  guestEmail: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function RazorpayCheckoutModal({
  bookingId,
  bookingCode,
  listingTitle,
  amountInr,
  guestName,
  guestEmail,
  onClose,
  onSuccess,
}: RazorpayCheckoutModalProps) {
  const [step, setStep] = useState<'ready' | 'processing' | 'success' | 'failed'>('ready');
  const [method, setMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [upiId, setUpiId] = useState('ananya@okhdfcbank');
  const [orderInfo, setOrderInfo] = useState<{ orderId: string; keyId: string } | null>(null);
  const [receiptData, setReceiptData] = useState<{ paymentId: string; receiptNumber: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const createAndPay = async (simulateFailure = false) => {
    setStep('processing');
    setErrorMsg('');
    try {
      let currentOrder = orderInfo;
      if (!currentOrder) {
        const orderRes = await api.post('/payments/create-order', { bookingId });
        currentOrder = { orderId: orderRes.data.orderId, keyId: orderRes.data.keyId };
        setOrderInfo(currentOrder);
      }

      if (simulateFailure) {
        const failRes = await api.post('/payments/simulate-failure', {
          bookingId,
          razorpayOrderId: currentOrder.orderId,
          reason: 'Test payment declined by issuing bank simulator.',
        });
        setErrorMsg(failRes.data?.error || 'Payment authorization failed.');
        setStep('failed');
        return;
      }

      const verifyRes = await api.post('/payments/verify', {
        bookingId,
        razorpayOrderId: currentOrder.orderId,
        method,
        simulateClientTest: true,
      });

      setReceiptData({
        paymentId: verifyRes.data.paymentId,
        receiptNumber: verifyRes.data.receiptNumber,
      });
      setStep('success');
      onSuccess();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Unable to process test payment.';
      setErrorMsg(msg);
      setStep('failed');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-stone-200 max-w-md w-full overflow-hidden shadow-xl">
        {/* Razorpay Header */}
        <div className="bg-[#0F241D] text-white px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-emerald-300 font-medium">Razorpay Test Mode Gateway</p>
            <h3 className="text-base font-semibold mt-0.5 truncate max-w-[280px]">{listingTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="p-1.5 rounded-lg text-stone-300 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-stone-200 pb-4">
            <div>
              <p className="text-xs text-stone-500">Booking Reference</p>
              <p className="text-sm font-mono font-medium text-stone-900">{bookingCode}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-stone-500">Payable Amount</p>
              <p className="text-xl font-bold text-[#134E3A] tabular-nums">₹{amountInr.toLocaleString('en-IN')}</p>
            </div>
          </div>

          {step === 'ready' && (
            <>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-stone-700">Select Payment Method (Test Mode)</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['upi', 'card', 'netbanking'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMethod(m)}
                      className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                        method === m
                          ? 'border-[#134E3A] bg-[#F1F7F4] text-[#134E3A]'
                          : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      {m === 'upi' ? 'UPI / QR' : m === 'card' ? 'Card' : 'Netbanking'}
                    </button>
                  ))}
                </div>
              </div>

              {method === 'upi' && (
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Test UPI VPA</label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#134E3A]"
                  />
                </div>
              )}

              {method === 'card' && (
                <div className="text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-lg p-3 space-y-1 font-mono">
                  <p>Test Card: 4111 1111 1111 1111</p>
                  <p>Expiry: 12/29 · CVV: 123</p>
                </div>
              )}

              {method === 'netbanking' && (
                <div className="text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-lg p-3">
                  Bank: State Bank of India / HDFC Test Sandbox
                </div>
              )}

              <div className="text-xs text-stone-500 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#134E3A] shrink-0" />
                <span>Verified server-side via HMAC-SHA256 signature validation.</span>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => createAndPay(false)}
                  className="w-full py-3 px-4 bg-[#134E3A] text-white text-sm font-semibold rounded-lg hover:bg-[#0F3D2E] transition-colors flex items-center justify-center gap-2"
                >
                  <CreditCard className="w-4 h-4" />
                  Pay ₹{amountInr.toLocaleString('en-IN')} (Test Success)
                </button>
                <button
                  type="button"
                  onClick={() => createAndPay(true)}
                  className="w-full py-2.5 px-4 border border-stone-300 text-stone-700 text-xs font-semibold rounded-lg hover:bg-stone-50 transition-colors"
                >
                  Simulate Payment Failure
                </button>
              </div>
            </>
          )}

          {step === 'processing' && (
            <div className="py-10 text-center space-y-3">
              <div className="w-9 h-9 border-3 border-[#134E3A] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm font-medium text-stone-800">Authorizing with Razorpay Test Sandbox…</p>
            </div>
          )}

          {step === 'failed' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-900 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">Payment Declined</p>
                  <p className="text-xs mt-1">{errorMsg}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep('ready')}
                className="w-full py-2.5 px-4 bg-[#134E3A] text-white text-sm font-semibold rounded-lg hover:bg-[#0F3D2E]"
              >
                Retry Payment
              </button>
            </div>
          )}

          {step === 'success' && receiptData && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#134E3A] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">Booking Confirmed & Payment Captured</p>
                  <p className="text-xs mt-1">Confirmation sent to {guestEmail} for {guestName}.</p>
                </div>
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-lg p-3.5 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-stone-500">Receipt No.</span>
                  <span className="font-mono font-medium text-stone-900">{receiptData.receiptNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Transaction ID</span>
                  <span className="font-mono font-medium text-stone-900">{receiptData.paymentId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Paid via</span>
                  <span className="font-medium text-stone-900 uppercase">{method}</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 py-2.5 px-3 border border-stone-300 rounded-lg text-xs font-semibold text-stone-800 hover:bg-stone-50 flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  Print Receipt
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 px-3 bg-[#134E3A] text-white rounded-lg text-xs font-semibold hover:bg-[#0F3D2E]"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
