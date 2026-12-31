import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { paymentsApi } from '../api';
import { getErrorMessage } from '../api/client';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { formatNpr } from '../utils/format';
import { usePageTitle } from '../hooks/usePageTitle';

export default function PaymentCallbackPage() {
  usePageTitle('Payment Verification');
  const [searchParams] = useSearchParams();
  const [state, setState] = useState({ status: 'verifying', message: '', payment: null });

  useEffect(() => {
    const gateway = searchParams.get('gateway') || 'esewa';
    const failed = searchParams.get('failed');
    const esewaData = searchParams.get('data');
    const pidx = searchParams.get('pidx');

    if (failed === '1') {
      setState({
        status: 'failed',
        message: 'Payment was cancelled or failed on the gateway sandbox.',
        payment: null,
      });
      return;
    }

    if (gateway === 'esewa' && esewaData) {
      paymentsApi
        .verifyEsewa(esewaData)
        .then((res) => {
          setState({
            status: 'success',
            message: res.data.data?.alreadyVerified
              ? 'This payment was already verified earlier.'
              : 'Payment verified server-side! Seller funds are now held in simulated escrow.',
            payment: res.data.data?.payment,
          });
        })
        .catch((err) => {
          setState({ status: 'failed', message: getErrorMessage(err), payment: null });
        });
      return;
    }

    if (gateway === 'khalti' && pidx) {
      paymentsApi
        .verifyKhalti({ pidx })
        .then((res) => {
          setState({
            status: 'success',
            message: 'Khalti payment verified server-side!',
            payment: res.data.data?.payment,
          });
        })
        .catch((err) => {
          setState({ status: 'failed', message: getErrorMessage(err), payment: null });
        });
      return;
    }

    setState({
      status: 'failed',
      message: 'Missing payment verification token from callback URL.',
      payment: null,
    });
  }, [searchParams]);

  if (state.status === 'verifying') {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <LoadingSpinner label="Verifying payment securely with the gateway server..." />
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-16">
      <div className="card bg-base-100 border border-base-300 p-8 text-center space-y-4">
        {state.status === 'success' ? (
          <CheckCircle2 className="w-14 h-14 text-success mx-auto" />
        ) : (
          <XCircle className="w-14 h-14 text-error mx-auto" />
        )}
        <h1 className="text-2xl font-bold">
          {state.status === 'success' ? 'Payment Verified' : 'Payment Not Verified'}
        </h1>
        <p className="text-sm text-base-content/75">{state.message}</p>

        {state.payment && (
          <div className="bg-base-200 rounded-lg p-3 text-xs text-left space-y-1">
            <div><strong>UUID:</strong> <span className="font-mono">{state.payment.transactionUuid}</span></div>
            <div><strong>Amount:</strong> {formatNpr(state.payment.amount)}</div>
            <div><strong>Gateway:</strong> <span className="uppercase">{state.payment.gateway}</span></div>
            <div><strong>Status:</strong> {state.payment.status}</div>
          </div>
        )}

        <div className="flex justify-center gap-2 pt-2">
          <Link to="/orders" className="btn btn-primary btn-sm">View My Orders</Link>
          <Link to="/catalog" className="btn btn-outline btn-sm">Back to Catalog</Link>
        </div>
      </div>
    </div>
  );
}
